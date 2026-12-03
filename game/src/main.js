// Letterfall Chain — bootstrap, input and the game loop. Wires the DOM to the
// state (state.js), draws it (render.js), and stages the screenshot scenes
// (shots.js) when the page is opened with ?shot=start|play|end.
import WORDS from './words.json' with { type: 'json' };
import {
  addLetterKey,
  addTile,
  clearWord,
  createGame,
  removeLast,
  removeTileFromWord,
  resetGame,
  submitWord,
  swapChainLetter,
  tick,
} from './state.js';
import { getElements, renderAll, renderEnd, showFeedback } from './render.js';
import { gameForShot, stageShot } from './shots.js';

/** The word list as a set, for O(1) checks. All words are lowercase. */
const DICTIONARY = new Set(WORDS);

/** Milliseconds between clock ticks (letter rain and the round timer). */
const TICK_MS = 100;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') ?? 1) || 1;

const els = getElements();
let state = shot ? gameForShot(seed) : createGame(seed);
let timerId = null;

/** Stop the live clocks (used for staged screenshots and the end screen). */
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
    tick(state, TICK_MS / 1000);
    renderAll(state, els, DICTIONARY);
    if (state.over) {
      stopClocks();
      renderEnd(state, els);
      els.endScreen.hidden = false;
    }
  }, TICK_MS);
}

/** Begin a fresh round from the how-to screen or the end screen. */
function startRound() {
  resetGame(state);
  els.howto.hidden = true;
  els.endScreen.hidden = true;
  showFeedback(els, 'Round started — letters are raining in. Play your first word!', 'info');
  renderAll(state, els, DICTIONARY);
  startClocks();
}

/** Submit the word being built and show what happened. */
function submit() {
  if (state.over) return;
  const result = submitWord(state, DICTIONARY);
  showFeedback(els, result.message, result.ok ? 'good' : 'bad');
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
  const letter = swapChainLetter(state);
  if (letter) {
    showFeedback(els, `Chain swapped to ${letter.toUpperCase()} — multiplier reset to ×1.`, 'info');
  } else {
    showFeedback(els, 'Nothing to swap to — the tray is empty.', 'bad');
  }
  renderAll(state, els, DICTIONARY);
});
on('howtoBtn', 'click', () => {
  els.howto.hidden = false;
});
on('newBtn', 'click', startRound);
on('startBtn', 'click', startRound);
on('againBtn', 'click', startRound);

// Click a tray tile: an unused tile joins the word; a used one leaves it.
els.tray.addEventListener('click', (event) => {
  const tile = event.target.closest('.tile');
  if (!tile || tile.classList.contains('empty') || state.over) return;
  const slot = Number(tile.dataset.slot);
  const used = tile.classList.contains('used');
  if (used) removeTileFromWord(state, slot);
  else addTile(state, slot);
  renderAll(state, els, DICTIONARY);
});

// Keyboard: type a letter to add it, Backspace to take one back,
// Enter to submit, Escape to clear the word.
window.addEventListener('keydown', (event) => {
  if (!els.howto.hidden || !els.endScreen.hidden || state.over) return;
  const key = event.key;
  if (/^[a-zA-Z]$/.test(key)) {
    if (addLetterKey(state, key.toLowerCase())) {
      renderAll(state, els, DICTIONARY);
      event.preventDefault();
    }
  } else if (key === 'Backspace') {
    if (removeLast(state)) renderAll(state, els, DICTIONARY);
    event.preventDefault();
  } else if (key === 'Enter') {
    submit();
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
  const staged = stageShot(shot, state, DICTIONARY);
  renderAll(state, els, DICTIONARY);
  if (staged.feedback) showFeedback(els, staged.feedback, staged.kind);
  if (staged.screen === 'howto') {
    els.howto.hidden = false;
  } else if (staged.screen === 'end') {
    renderEnd(state, els);
    els.endScreen.hidden = false;
  }
} else {
  // Normal play: the how-to screen first; the round starts from its button.
  renderAll(state, els, DICTIONARY);
  els.howto.hidden = false;
}
