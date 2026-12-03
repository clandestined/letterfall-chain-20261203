// Letterfall Chain — bootstrap, input and the game loop. Wires the DOM to the
// state (state.js), draws it (render.js), and stages the screenshot scenes
// (shots.js) when the page is opened with ?shot=start|play|chain|end.
// The word list loads from game/data/words.txt (a plain-text asset, so it costs
// no source bytes); when it cannot load (e.g. the page opened from file://),
// a small built-in core list keeps the game playable.
import {
  addLetterKey,
  addTile,
  clearWord,
  createGame,
  removeLast,
  removeTileFromWord,
  removeWordLetterAt,
  resetGame,
  submitWord,
  swapChainLetter,
  tick,
} from './state.js';
import { getElements, renderAll, renderEnd, showFeedback, showScorePop } from './render.js';
import { sfx } from './audio.js';
import { floatPoints, flashWord } from './fx.js';

/** Core words used only when words.txt cannot load (e.g. the page opened from
 * file://). A tiny list — the full dictionary is the words.txt asset. */
const FALLBACK_WORDS = [
  'storm', 'mist', 'train', 'night', 'tiger', 'chain', 'rain', 'word', 'play',
  'game', 'tile', 'tray', 'time', 'star', 'moon', 'wind', 'fire', 'gold',
  'king', 'queen', 'stone', 'river', 'light', 'heart', 'dream',
  'brave', 'quick', 'happy', 'green', 'water', 'music',
];

/** Load the word list: words.txt first, the built-in core list when it fails. */
async function loadDictionary() {
  try {
    const res = await fetch('data/words.txt');
    if (!res.ok) throw new Error('words.txt not found');
    const words = new Set();
    for (const line of (await res.text()).split('\n')) {
      const w = line.trim();
      if (w) words.add(w);
    }
    if (words.size < 1000) throw new Error('word list too small');
    return words;
  } catch {
    return new Set(FALLBACK_WORDS);
  }
}

/** The word list as a set, for O(1) checks. All words are lowercase. */
const DICTIONARY = await loadDictionary();

/** Milliseconds between clock ticks (letter rain and the round timer). */
const TICK_MS = 100;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;
// In shot mode the page is a still frame: no transitions or animations, so the
// tray meter and tiles never get caught mid-flight in a screenshot.
if (shot) document.body.classList.add('shot');
// The screenshot scenes live in shots.js, loaded only when a shot is staged,
// so normal play never pays for the autopilot.
const shots = shot ? await import('./shots.js') : null;

const els = getElements();
let state = shot ? shots.gameForShot(seed, DICTIONARY) : createGame(seed, null, DICTIONARY);
let timerId = null;
/** True once a round has started and not yet ended (for the how-to pause). */
let roundActive = false;

/** Personal best score, kept across rounds in local storage (guarded: a
 * sandboxed or private page may refuse storage, and the game must not care). */
const BEST_KEY = 'letterfall-chain-best';
function loadBest() {
  try {
    return Number(window.localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage is a nicety; the game plays on without it.
  }
}
if (!shot) state.best = loadBest();
// The mute button shows the persisted mute state from the start.
if (els.muteBtn && sfx.isMuted()) els.muteBtn.textContent = 'Unmute';

/** Stop the live clocks (used for staged screenshots, the end screen, and the how-to pause). */
function stopClocks() {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

/** Start the live clocks: rain letters in and count the round down. */
function startClocks() {
  stopClocks();
  timerId = window.setInterval(() => {
    const filledBefore = state.tray.filter((t) => t !== null).length;
    tick(state, TICK_MS / 1000);
    const filledAfter = state.tray.filter((t) => t !== null).length;
    if (filledAfter > filledBefore) sfx.drop();
    renderAll(state, els, DICTIONARY);
    // The Chain Shield just absorbed a tray-full: say so, then clear the flag.
    // The message names the true number cleared (the state counts it).
    if (state.shieldShattered) {
      state.shieldShattered = false;
      sfx.swap();
      const n = state.shieldCleared ?? 0;
      showFeedback(els, n > 0
        ? `Chain Shield shattered — cleared ${n} letter${n === 1 ? '' : 's'}!`
        : 'Chain Shield shattered — but every tile was picked, so nothing cleared.', 'info');
    }
    if (state.over) {
      stopClocks();
      roundActive = false;
      // Personal best: a new high score is saved and flagged for the end screen.
      if (state.score > state.best) {
        state.best = state.score;
        state.newBest = true;
        saveBest(state.best);
      }
      renderEnd(state, els);
      els.endScreen.hidden = false;
    }
  }, TICK_MS);
}

/** Begin a fresh round from the how-to screen or the end screen. */
function startRound() {
  resetGame(state, DICTIONARY);
  state.newBest = false;
  roundActive = true;
  els.howto.hidden = true;
  els.endScreen.hidden = true;
  if (els.howtoStrip) els.howtoStrip.hidden = true;
  showFeedback(els, 'Round started — letters are raining in. Play your first word!', 'info');
  renderAll(state, els, DICTIONARY);
  startClocks();
}

/** Submit the word being built and show what happened. */
function submit() {
  if (state.over) return;
  const result = submitWord(state, DICTIONARY);
  showFeedback(els, result.message, result.ok ? 'good' : 'bad');
  if (result.ok) {
    sfx.good();
    // The floating label names the word it paid for, like the staged chain
    // frame does: "TIGERS +110", not a bare "+110".
    const last = state.wordsFound[state.wordsFound.length - 1];
    floatPoints(`${last.word.toUpperCase()} +${result.points}`, els.currentWord);
    flashWord(els.currentWord);
  } else {
    sfx.bad();
  }
  renderAll(state, els, DICTIONARY);
}

/** Swap the chain letter (button and / share this). */
function doSwap() {
  if (state.over) return;
  const letter = swapChainLetter(state, DICTIONARY);
  if (letter) {
    sfx.swap();
    showFeedback(els, `Chain swapped to ${letter.toUpperCase()} — multiplier reset to ×1.`, 'info');
  } else {
    showFeedback(els, 'No other chain letter in the tray — play a word first.', 'bad');
  }
  renderAll(state, els, DICTIONARY);
}

/** Wire a button by id. */
function on(id, event, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(event, fn);
}

on('submitBtn', 'click', submit);
on('clearBtn', 'click', () => {
  clearWord(state);
  renderAll(state, els, DICTIONARY);
});
on('swapBtn', 'click', () => {
  if (state.over) return;
  doSwap();
});
on('muteBtn', 'click', () => {
  const muted = sfx.toggleMute();
  if (els.muteBtn) els.muteBtn.textContent = muted ? 'Unmute' : 'Mute';
  showFeedback(els, muted ? 'Sound off.' : 'Sound on.', 'info');
});
// How to play mid-round pauses the clocks; Resume picks them back up.
on('howtoBtn', 'click', () => {
  if (roundActive && !state.over) {
    stopClocks();
    els.resumeBtn.hidden = false;
    els.startBtn.hidden = true;
  } else {
    els.resumeBtn.hidden = true;
    els.startBtn.hidden = false;
  }
  els.howto.hidden = false;
});
on('resumeBtn', 'click', () => {
  els.howto.hidden = true;
  startClocks();
});
on('newBtn', 'click', startRound);
on('startBtn', 'click', startRound);
on('againBtn', 'click', startRound);

// Click a tray tile: an unused tile joins the word; a used one leaves it.
els.tray.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (!tile || tile.classList.contains('empty') || state.over) return;
  sfx.unlock();
  const slot = Number(tile.dataset.slot);
  const used = tile.classList.contains('used');
  if (used) removeTileFromWord(state, slot);
  else addTile(state, slot);
  renderAll(state, els, DICTIONARY);
});

// Click a letter in the word being built to release it back into the tray.
els.currentWord.addEventListener('click', (event) => {
  const letter = event.target.closest('.wl');
  if (!letter || state.over) return;
  if (removeWordLetterAt(state, Number(letter.dataset.index))) {
    renderAll(state, els, DICTIONARY);
  }
});

// Keyboard: type a letter to add it, Backspace to take one back,
// Enter to submit, / to swap the chain letter, Escape to clear the word
// (or close the How-to panel when it is open). Tab is deliberately NOT a
// game key: it must keep its browser job of moving focus between controls,
// so keyboard players can Tab to a button and Enter to press it.
window.addEventListener('keydown', (event) => {
  const key = event.key;
  if (key === 'Escape' && !els.howto.hidden) {
    // Escape only resumes an active round. Before the first round starts
    // there is no clock to resume, so the panel stays until Start is pressed:
    // closing it would leave board input live with no clock running.
    if (roundActive && !state.over) {
      els.howto.hidden = true;
      startClocks();
    }
    event.preventDefault();
    return;
  }
  if (!els.howto.hidden || !els.endScreen.hidden || state.over) return;
  sfx.unlock();
  if (/^[a-zA-Z]$/.test(key)) {
    if (addLetterKey(state, key.toUpperCase())) {
      renderAll(state, els, DICTIONARY);
      event.preventDefault();
    }
  } else if (key === 'Backspace') {
    if (removeLast(state)) renderAll(state, els, DICTIONARY);
    event.preventDefault();
  } else if (key === 'Enter') {
    // A focused button gets the Enter itself (its native click): hijacking
    // it would make a keyboard player unable to press the button they just
    // tabbed to — Enter on Mute must mute, not submit the word.
    if (event.target instanceof HTMLButtonElement) return;
    submit();
    event.preventDefault();
  } else if (key === '/') {
    doSwap();
    event.preventDefault();
  } else if (key === 'Escape') {
    clearWord(state);
    renderAll(state, els, DICTIONARY);
    event.preventDefault();
  }
});

// A staged screenshot (?shot=...): play the scene forward, draw it once, and
// leave the clocks stopped so the frame is stable for the screenshot.
if (shot) {
  const staged = shots.stageShot(shot, state, DICTIONARY);
  if (staged.storm) document.body.classList.add('storm');
  renderAll(state, els, DICTIONARY);
  if (staged.scorePop) showScorePop(els, staged.scorePop);
  if (staged.feedback) showFeedback(els, staged.feedback, staged.kind);
  if (staged.screen === 'howto') {
    // The start shot is a gameplay hero frame: the board with the first word
    // in progress and a compact how-to strip under it — not the modal, which
    // would hide two thirds of the game. It also gets a compact banner, so
    // the first frame reads as instructions, not the same yellow block as
    // the play frame.
    document.body.classList.add('start-shot');
    if (els.howtoStrip) els.howtoStrip.hidden = false;
  } else if (staged.screen === 'end') {
    renderEnd(state, els);
    els.endScreen.hidden = false;
  }
} else {
  // Normal play: the how-to screen first; the round starts from its button.
  renderAll(state, els, DICTIONARY);
  els.howto.hidden = false;
}
