// DOM rendering for Letterfall Chain. Every function reads the game state and
// writes it into the page; none of them changes the state. main.js calls
// renderAll after every move and every tick.
import { TRAY_SIZE, currentWordBase, currentWordString, chainMultiplier, fallInterval } from './state.js';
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
    rainStage: byId('rainStage'),
    fallDrop: byId('fallDrop'),
    fallLetter: byId('fallDrop') ? byId('fallDrop').querySelector('.fall-letter') : null,
    fallValue: byId('fallDrop') ? byId('fallDrop').querySelector('.fall-value') : null,
    shield: byId('shield'),
    shieldLabel: byId('shieldLabel'),
    wordWrap: byId('wordWrap'),
    currentWord: byId('currentWord'),
    wordPoints: byId('wordPoints'),
    feedback: byId('feedback'),
    swapBtn: byId('swapBtn'),
    muteBtn: byId('muteBtn'),
    bestScore: byId('bestScore'),
    fallFill: byId('fallFill'),
    howtoStrip: byId('howtoStrip'),
    found: byId('found'),
    foundCount: byId('foundCount'),
    howto: byId('howto'),
    startBtn: byId('startBtn'),
    resumeBtn: byId('resumeBtn'),
    endScreen: byId('endScreen'),
    endReason: byId('endReason'),
    endShield: byId('endShield'),
    endScore: byId('endScore'),
    endWords: byId('endWords'),
    endChain: byId('endChain'),
    endBest: byId('endBest'),
    endBestScore: byId('endBestScore'),
    endNewBest: byId('endNewBest'),
    endFound: byId('endFound'),
  };
}

/** Tile ids already drawn, so a newly rained-in letter can pop in once. */
const seenTiles = new Set();

/** Draw the rain stage: the next letter falling as a visible raindrop, with
 * its light trail, above the tray. The drop's height is the countdown to the
 * next fall, so the rain is unmistakable. */
function renderRain(state, els) {
  if (!els.fallDrop || !els.rainStage) return;
  const letter = state.nextLetter ?? '—';
  if (els.fallLetter) els.fallLetter.textContent = letter;
  if (els.fallValue) els.fallValue.textContent = letter === '—' ? '' : String(letterValue(letter));
  const interval = fallInterval(state);
  const progress = Math.max(0, Math.min(1, 1 - state.fallIn / interval));
  const stageH = els.rainStage.clientHeight || 78;
  const travel = Math.max(0, stageH - 52);
  els.fallDrop.style.top = `${2 + progress * travel}px`;
  els.fallDrop.classList.toggle('urgent', progress > 0.8);
}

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
  // The countdown to the next drop: the bar shrinks as the next letter nears.
  if (els.fallFill) {
    const interval = fallInterval(state);
    const pct = Math.max(0, Math.min(100, Math.round((state.fallIn / interval) * 100)));
    els.fallFill.style.width = `${pct}%`;
  }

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
    // The chain letter glows amber, so the eye finds the next word's start.
    const isChain = state.chainLetter !== null && tile.letter.toLowerCase() === state.chainLetter;
    el.className = `tile${tile.used ? ' used' : ''}${fresh ? ' fresh' : ''}${isChain ? ' chain' : ''}`;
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

/** Draw the word being built and what it would score (only when it is a word).
 * The word is a row of glowing dark tiles, and the badge names the letter the
 * word will set as the next chain letter. */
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
  for (let i = 0; i < word.length; i += 1) {
    const span = document.createElement('span');
    span.className = 'wl';
    span.dataset.index = String(i);
    span.textContent = word[i];
    els.currentWord.appendChild(span);
  }
  // The badge: the last letter of this word is the next word's first letter.
  const badge = document.createElement('span');
  badge.className = 'next-badge';
  badge.textContent = `→ next: ${word[word.length - 1]}`;
  els.currentWord.appendChild(badge);
  // The preview is honest: it only promises points for a word that would score.
  const lower = word.toLowerCase();
  els.wordPoints.style.color = '';
  if (word.length < 3) {
    els.wordPoints.textContent = `Needs ${3 - word.length} more letter${3 - word.length === 1 ? '' : 's'} (words need 3+)`;
  } else if (state.playedWords.has(lower)) {
    els.wordPoints.textContent = `"${word}" is already played this round — find a new word.`;
    els.wordPoints.style.color = '#ff8a7e';
  } else if (state.chainLetter && lower[0] !== state.chainLetter) {
    els.wordPoints.textContent = `Must start with ${state.chainLetter.toUpperCase()} — that is the chain rule.`;
    els.wordPoints.style.color = '#ff8a7e';
  } else if (!dictionary.has(lower)) {
    els.wordPoints.textContent = `"${word}" is not in the word list — keep building or backspace.`;
    els.wordPoints.style.color = '#ff8a7e';
  } else {
    const base = currentWordBase(state);
    const mult = chainMultiplier(state);
    // The preview leads with the word and its points, so the payoff reads at
    // a glance: "SHIELD → 125", not a bare arithmetic line.
    els.wordPoints.textContent = `${word} → ${base * mult} points`;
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

/** One word chip: the word in capitals, its last letter in amber (that letter
 * is the link to the next word), and its points. */
function appendWordChip(container, word, points) {
  const chip = document.createElement('span');
  chip.className = 'chip';
  const upper = word.toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    const letter = document.createElement('span');
    if (i === upper.length - 1) letter.className = 'link-letter';
    letter.textContent = upper[i];
    chip.appendChild(letter);
  }
  chip.appendChild(document.createTextNode(' '));
  const pts = document.createElement('b');
  pts.textContent = `+${points}`;
  chip.appendChild(pts);
  container.appendChild(chip);
}

/** A word list joined by chain arrows, so the chain twist is visible. Each
 * arrow travels with the word after it, so an arrow never dangles alone at a
 * line end when the list wraps. */
function renderWordList(container, wordsFound) {
  container.innerHTML = '';
  wordsFound.forEach((found, i) => {
    const item = document.createElement('span');
    item.className = 'chain-item';
    if (i > 0) {
      const arrow = document.createElement('span');
      arrow.className = 'chain-arrow';
      arrow.textContent = '→';
      item.appendChild(arrow);
    }
    appendWordChip(item, found.word, found.points);
    container.appendChild(item);
  });
}

/** Draw the words found so far. */
function renderFound(state, els) {
  els.foundCount.textContent = String(state.wordsFound.length);
  if (state.wordsFound.length === 0) {
    els.found.innerHTML = '';
    const none = document.createElement('span');
    none.className = 'none';
    none.textContent = 'No words yet — play your first word to start the chain.';
    els.found.appendChild(none);
    return;
  }
  renderWordList(els.found, state.wordsFound);
}

/** Draw every live part of the screen from the state. */
export function renderAll(state, els, dictionary) {
  els.score.textContent = String(state.score);
  els.chainMult.textContent = `×${chainMultiplier(state)}`;
  els.timer.textContent = String(Math.ceil(state.timeLeft));
  if (els.bestScore) els.bestScore.textContent = String(state.best);
  if (els.shield) {
    els.shield.textContent = state.shield ? 'ON' : '—';
    els.shield.classList.toggle('on', state.shield);
    // The label says what the shield actually does, so the player sees the
    // save coming: it absorbs one tray-full. Only when one is held — the
    // HUD stays compact the rest of the round.
    if (els.shieldLabel) {
      els.shieldLabel.textContent = state.shield ? 'Shield · saves 1 overflow' : 'Shield';
    }
  }
  // The storm look is live, not just for screenshots: it engages when the
  // tray is nearly full (11/12), the same danger the chain frame shows, and
  // subsides as soon as the player clears room. Staged shots control it
  // themselves, so leave it alone there.
  if (!document.body.classList.contains('shot')) {
    const filledNow = state.tray.filter((t) => t !== null).length;
    document.body.classList.toggle('storm', filledNow >= 11 && !state.over);
  }
  // Swap is only meaningful once a chain exists; before the first word it
  // would do nothing, so keep it disabled instead of a dead button.
  if (els.swapBtn) els.swapBtn.disabled = state.chainLetter === null || state.over;
  renderChain(state, els);
  renderRain(state, els);
  renderTray(state, els);
  renderWord(state, els, dictionary);
  renderFound(state, els);
}

/** Show a static score popup over the word box (staged chain screenshot:
 * the last word's points, floating where the live game would float them). */
export function showScorePop(els, text) {
  if (!text || !els.wordWrap) return;
  const old = els.wordWrap.querySelector('.score-pop');
  if (old) old.remove();
  const el = document.createElement('span');
  el.className = 'score-pop';
  el.textContent = text;
  els.wordWrap.appendChild(el);
}

/** Show a feedback message: 'good' (green), 'bad' (red) or 'info' (grey). */
export function showFeedback(els, message, kind = 'info') {
  els.feedback.textContent = message;
  els.feedback.className = kind;
}

/** Fill in the end screen from the finished state. */
export function renderEnd(state, els) {
  els.endReason.textContent = state.overReason || 'Round over.';
  // The recap names the save for real: the shatter counter counts every
  // time the shield absorbed a tray-full this round, so the line only
  // appears when the shield actually saved the player.
  if (els.endShield) {
    const saves = state.shieldShatters ?? 0;
    els.endShield.hidden = saves === 0;
    els.endShield.textContent = saves === 1
      ? 'Shield saved you once.'
      : saves === 2
        ? 'Shield saved you twice.'
        : `Shield saved you ${saves} times.`;
  }
  els.endScore.textContent = String(state.score);
  els.endWords.textContent = String(state.wordsFound.length);
  els.endChain.textContent = String(state.longestChain);
  els.endBest.textContent = state.bestWord ? `${state.bestWord.word.toUpperCase()} (+${state.bestWord.points})` : '—';
  if (els.endBestScore) els.endBestScore.textContent = String(Math.max(state.best, state.score));
  if (els.endNewBest) els.endNewBest.hidden = !state.newBest;
  if (state.wordsFound.length === 0) {
    els.endFound.innerHTML = '';
    const none = document.createElement('span');
    none.className = 'none';
    none.textContent = 'No words played this round.';
    els.endFound.appendChild(none);
    return;
  }
  renderWordList(els.endFound, state.wordsFound);
}
