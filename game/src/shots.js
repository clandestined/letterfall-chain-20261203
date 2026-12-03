// Screenshot scenes behind ?shot=start|play|chain|end. Each scene stages a
// curated example flow — STORM → MIST → TRAIN → NIGHT → TIGER — so the four
// screenshots read as one round moving forward: the play shot shows two words
// and the third in progress, the chain shot shows four words at ×5 with the
// fifth in progress, and the end shot shows all five with the highest score.
// The staging only sets the tray's letters (like choosing a seed); every word
// is then played through the real rules — submitWord validates it, scores it,
// and moves the chain — so the scores, multipliers and feedback are all real.
// The same seed always gives the same frames.
import { TRAY_SIZE, addTile, createGame, findWord, resetGame, submitWord, swapChainLetter, tick } from './state.js';

/** The curated example flow: each word starts with the last letter of the one before. */
const FLOW = ['storm', 'mist', 'train', 'night', 'tiger'];
/** Words played before the play scene's frame (the third is in progress). */
const PLAY_WORDS = 2;
/** Words played before the chain scene's frame (the fifth is in progress). */
const CHAIN_WORDS = 4;
/** Seconds of rain between one played word and the next. */
const RAIN_BETWEEN_WORDS = 4;
/** Longest a staged scene may simulate, in 0.5s steps (a safety cap). */
const MAX_STEPS = 400;

/**
 * Make sure the tray holds the letters of `word` as unused tiles: missing
 * letters rain into empty slots, or replace an unused tile the word does not
 * need when the tray is full. Returns false when it cannot be staged.
 */
function ensureLetters(state, word) {
  const need = {};
  for (const ch of word) need[ch] = (need[ch] ?? 0) + 1;
  const have = {};
  for (const tile of state.tray) {
    if (tile && !tile.used) have[tile.letter.toLowerCase()] = (have[tile.letter.toLowerCase()] ?? 0) + 1;
  }
  for (const letter of Object.keys(need)) {
    let missing = need[letter] - (have[letter] ?? 0);
    while (missing > 0) {
      let slot = state.tray.findIndex((t) => t === null);
      if (slot === -1) {
        // No empty slot: replace an unused tile holding a letter this word
        // does not need (or one it has spare), never one it still needs.
        const replaceable = [];
        for (let i = 0; i < TRAY_SIZE; i += 1) {
          const t = state.tray[i];
          if (!t || t.used) continue;
          const low = t.letter.toLowerCase();
          if ((have[low] ?? 0) > (need[low] ?? 0)) replaceable.push(i);
        }
        if (replaceable.length === 0) return false;
        slot = replaceable[Math.floor(state.random() * replaceable.length)];
        const old = state.tray[slot].letter.toLowerCase();
        have[old] -= 1;
      }
      state.tray[slot] = { letter: letter.toUpperCase(), id: state.nextTileId, used: false };
      state.nextTileId += 1;
      have[letter] = (have[letter] ?? 0) + 1;
      missing -= 1;
    }
  }
  return true;
}

/** Pick the tray tiles of `word` in order, so the word is in progress. */
function stageWordInProgress(state, word) {
  if (!ensureLetters(state, word)) return false;
  const used = new Set();
  const slots = [];
  for (const letter of word) {
    const slot = state.tray.findIndex(
      (t, i) => t && !t.used && !used.has(i) && t.letter.toLowerCase() === letter,
    );
    if (slot === -1) return false;
    used.add(slot);
    slots.push(slot);
  }
  for (const slot of slots) addTile(state, slot);
  // Leave the tray one slot of breathing room: a full tray reads as "round
  // over", and the frame is a round still in progress.
  if (!state.tray.some((t) => t === null)) {
    for (let i = 0; i < TRAY_SIZE; i += 1) {
      const t = state.tray[i];
      if (t && !t.used) {
        state.tray[i] = null;
        break;
      }
    }
  }
  return true;
}

/** Play one scripted word through the real rules. Falls back to the
 * autopilot when the scripted word cannot be staged. */
function playScriptedWord(state, dictionary, word) {
  if (stageWordInProgress(state, word)) {
    return submitWord(state, dictionary);
  }
  return playOneWord(state, dictionary);
}

/**
 * Play one word with the autopilot: find the best word the tray can form, pick
 * its tiles, and submit it. Rains letters in first when the tray holds no word,
 * and swaps the chain letter when it stays stuck, as a player would.
 * Returns the submit result, or null when no word could be played.
 */
function playOneWord(state, dictionary) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const found = findWord(state, dictionary);
    if (found) {
      for (const slot of found.slots) addTile(state, slot);
      return submitWord(state, dictionary);
    }
    // No word fits the chain letter: swap to a letter that is in the tray.
    if (attempt === 5) swapChainLetter(state, dictionary);
    tick(state, 2.5);
    if (state.over) return null;
  }
  return null;
}

/**
 * Set `state` to the named scene (start, play, chain or end; any other name is
 * start) and return the screen to show and the feedback line to leave on it.
 */
export function stageShot(name, state, dictionary) {
  resetGame(state, dictionary);
  if (name !== 'play' && name !== 'end' && name !== 'chain') {
    // Start scene: the first flow word in progress, so the frame is the game
    // itself — the how-to strip sits under the board instead of a modal.
    stageWordInProgress(state, FLOW[0]);
    return { screen: 'howto', feedback: '', kind: 'info' };
  }
  const wordsToPlay = name === 'end' ? FLOW.length : name === 'chain' ? CHAIN_WORDS : PLAY_WORDS;
  let lastMessage = '';
  for (let i = 0; i < wordsToPlay; i += 1) {
    const result = playScriptedWord(state, dictionary, FLOW[i]);
    if (!result || state.over) break;
    lastMessage = result.message;
    tick(state, RAIN_BETWEEN_WORDS);
    if (state.over) break;
  }
  if (name === 'play' || name === 'chain') {
    // Stage the next flow word in progress, so the frame shows a real word
    // being built at the multiplier the HUD already shows.
    const next = FLOW[wordsToPlay];
    stageWordInProgress(state, next);
    if (state.chainSwapped) {
      return { screen: 'play', feedback: `Chain swapped to ${state.chainLetter.toUpperCase()} — the word in progress starts with it.`, kind: 'info' };
    }
    return { screen: 'play', feedback: lastMessage, kind: 'good' };
  }
  // End scene: stop playing and let the rain fill the tray, as a player who
  // stalls does, until the round ends on its own.
  let steps = 0;
  while (!state.over && steps < MAX_STEPS) {
    tick(state, 0.5);
    steps += 1;
  }
  // A fresh profile's first round is a new personal best when it scores.
  if (state.score > state.best) {
    state.best = state.score;
    state.newBest = true;
  }
  return { screen: 'end', feedback: '', kind: 'info' };
}

/** A fresh game for a staged scene, from the seed in the page's URL. */
export function gameForShot(seed, dictionary = null) {
  return createGame(seed, null, dictionary);
}
