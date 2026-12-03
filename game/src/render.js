// DOM rendering for Letterfall Chain. Every function reads the game state and
// writes it into the page; none of them changes the state. main.js calls
// renderAll after every move and every tick.
import { TRAY_SIZE, currentWordBase, currentWordString, chainMultiplier } from './state.js';
import { letterValue } from './letters.js';

/** All the page's live elements, by id. */
export function getElements() {
  const byId = (id) => document.getElementById(id);
  return {
    score: byId('score'),
    chainMult: byId('chainMult'),
    timer: byId('timer'),
    trayCount: byId('trayCount'),
    nextLetter: byId('nextLetter'),
    trayFill: byId('trayFill'),
    chainLetter: byId('chainLetter'),
    chainHint: byId('chainHint'),
    tray: byId('tray'),
    currentWord: byId('currentWord'),
    wordPoints: byId('wordPoints'),
    feedback: byId('feedback'),
    found: byId('found'),
    foundCount: byId('foundCount'),
    howto: byId('howto'),
    startBtn: byId('startBtn'),
    resumeBtn: byId('resumeBtn'),
    endScreen: byId('endScreen'),
    endReason: byId('endReason'),
    endScore: byId('endScore'),
    endWords: byId('endWords'),
    endChain: byId('endChain'),
    endBest: byId('endBest'),
    endFound: byId('endFound'),
  };
}

/** Tile ids already drawn, so a newly rained-in letter can pop in once. */
const seenTiles = new Set();

/** Draw the 12 tray slots. Clicks are handled by delegation in main.js. */
function renderTray(state, els) {
  const filled = state.tray.filter((t) => t !== null).length;
  els.trayCount.textContent = `${filled}/${TRAY_SIZE}`;
  const pct = Math.round((filled / TRAY_SIZE) * 100);
  els.trayFill.style.width = `${pct}%`;
  els.trayFill.className = pct >= 83 ? 'full' : pct >= 58 ? 'mid' : '';
  els.timer.classList.toggle('warn', state.timeLeft <= 10);
  // The telegraph: the letter that will rain in next, so the player can plan.
  if (els.nextLetter) els.nextLetter.textContent = state.nextLetter ?? '—';

  for (let slot = 0; slot < TRAY_SIZE; slot += 1) {
    const tile = state.tray[slot];
    let el = els.tray.children[slot];
    if (!el) {
      el = document.createElement('div');
      el.dataset.slot = String(slot);
      els.tray.appendChild(el);
    }
    if (tile === null) {
      el.className = 'tile empty';
      el.textContent = '';
      continue;
    }
    const fresh = !seenTiles.has(tile.id);
    seenTiles.add(tile.id);
    el.className = `tile${tile.used ? ' used' : ''}${fresh ? ' fresh' : ''}`;
    el.innerHTML = '';
    const letter = document.createElement('span');
    letter.className = 'letter';
    letter.textContent = tile.letter;
    const value = document.createElement('span');
    value.className = 'value';
    value.textContent = String(letterValue(tile.letter));
    el.appendChild(letter);
    el.appendChild(value);
  }
}

/** Draw the word being built and what it would score (only when it is a word). */
function renderWord(state, els, dictionary) {
  const word = currentWordString(state);
  els.currentWord.innerHTML = '';
  if (word === '') {
    const ph = document.createElement('span');
    ph.className = 'placeholder';
    ph.textContent = 'Click letters in the tray, or type them';
    els.currentWord.appendChild(ph);
    els.wordPoints.textContent = '';
    return;
  }
  for (const letter of word) {
    const span = document.createElement('span');
    span.className = 'wl';
    span.textContent = letter;
    els.currentWord.appendChild(span);
  }
  // The preview is honest: it only promises points for a word that would score.
  const lower = word.toLowerCase();
  els.wordPoints.style.color = '';
  if (word.length < 3) {
    els.wordPoints.textContent = `Needs ${3 - word.length} more letter${3 - word.length === 1 ? '' : 's'} (words need 3+)`;
  } else if (state.chainLetter && lower[0] !== state.chainLetter) {
    els.wordPoints.textContent = `Must start with ${state.chainLetter.toUpperCase()} — that is the chain rule.`;
    els.wordPoints.style.color = '#ff8a7e';
  } else if (!dictionary.has(lower)) {
    els.wordPoints.textContent = `"${word}" is not in the word list — keep building or backspace.`;
    els.wordPoints.style.color = '#ff8a7e';
  } else {
    const base = currentWordBase(state);
    const mult = chainMultiplier(state);
    els.wordPoints.textContent = `Worth ${base} × ${mult} = ${base * mult} points`;
  }
}

/** Draw the chain banner: the letter the next word must start with. The hint is
 * always true about where the letter came from: the last word played, or a
 * swap (which never claims a word ended in that letter). */
function renderChain(state, els) {
  if (state.chainLetter === null) {
    els.chainLetter.textContent = 'any letter';
    els.chainHint.textContent = 'First word: any letter goes.';
  } else {
    const upper = state.chainLetter.toUpperCase();
    els.chainLetter.textContent = upper;
    els.chainHint.textContent = state.chainSwapped
      ? `Chain swapped — next word must start with ${upper}.`
      : `Your last word ended in ${upper}, so the next one starts with it.`;
  }
}

/** Draw the words found so far. */
function renderFound(state, els) {
  els.foundCount.textContent = String(state.wordsFound.length);
  els.found.innerHTML = '';
  if (state.wordsFound.length === 0) {
    const none = document.createElement('span');
    none.className = 'none';
    none.textContent = 'No words yet — play your first word to start the chain.';
    els.found.appendChild(none);
    return;
  }
  for (const found of state.wordsFound) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = `${found.word.toUpperCase()} `;
    const points = document.createElement('b');
    points.textContent = `+${found.points}`;
    chip.appendChild(points);
    els.found.appendChild(chip);
  }
}

/** Draw every live part of the screen from the state. */
export function renderAll(state, els, dictionary) {
  els.score.textContent = String(state.score);
  els.chainMult.textContent = `×${Math.min(state.chainCount + 1, 5)}`;
  els.timer.textContent = String(Math.ceil(state.timeLeft));
  renderChain(state, els);
  renderTray(state, els);
  renderWord(state, els, dictionary);
  renderFound(state, els);
}

/** Show a feedback message: 'good' (green), 'bad' (red) or 'info' (grey). */
export function showFeedback(els, message, kind = 'info') {
  els.feedback.textContent = message;
  els.feedback.className = kind;
}

/** Fill in the end screen from the finished state. */
export function renderEnd(state, els) {
  els.endReason.textContent = state.overReason || 'Round over.';
  els.endScore.textContent = String(state.score);
  els.endWords.textContent = String(state.wordsFound.length);
  els.endChain.textContent = String(state.longestChain);
  els.endBest.textContent = state.bestWord ? `${state.bestWord.word.toUpperCase()} (+${state.bestWord.points})` : '—';
  els.endFound.innerHTML = '';
  if (state.wordsFound.length === 0) {
    const none = document.createElement('span');
    none.className = 'none';
    none.textContent = 'No words played this round.';
    els.endFound.appendChild(none);
    return;
  }
  for (const found of state.wordsFound) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = `${found.word.toUpperCase()} `;
    const points = document.createElement('b');
    points.textContent = `+${found.points}`;
    chip.appendChild(points);
    els.endFound.appendChild(chip);
  }
}
