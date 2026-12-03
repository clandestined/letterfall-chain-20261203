// Screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh game for a fixed number of moves, steered by a simple
// autopilot (find the best word the tray can form, play it, let letters rain in),
// so every frame is what a short game really looks like, and the same seed always
// gives the same frame. No state is faked: the end screen shows the score and
// words the autopilot really earned.
import { TRAY_SIZE, addTile, createGame, findWord, resetGame, submitWord, swapChainLetter, tick } from './state.js';

/** Words the autopilot plays before the play scene's frame. */
const PLAY_WORDS = 5;
/** Words the autopilot plays before the end scene's frame. */
const END_WORDS = 6;
/** Seconds of rain between one played word and the next. */
const RAIN_BETWEEN_WORDS = 4;
/** Longest a staged scene may simulate, in 0.5s steps (a safety cap). */
const MAX_STEPS = 400;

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
    if (attempt === 5) swapChainLetter(state);
    tick(state, 2.5);
    if (state.over) return null;
  }
  return null;
}

/** Build a word in progress: the first 3 letters of the best word the tray can
 * form (a real word, so the points preview reads true). Falls back to the
 * chain-letter tile plus two more tiles when no word fits, as a player
 * mid-word would have. */
function startAWord(state, dictionary) {
  const found = findWord(state, dictionary);
  if (found) {
    const take = Math.min(3, found.slots.length);
    for (let i = 0; i < take; i += 1) addTile(state, found.slots[i]);
    return true;
  }
  let added = 0;
  const chain = state.chainLetter;
  if (chain) {
    for (let slot = 0; slot < TRAY_SIZE; slot += 1) {
      const tile = state.tray[slot];
      if (tile && !tile.used && tile.letter.toLowerCase() === chain) {
        addTile(state, slot);
        added += 1;
        break;
      }
    }
  }
  for (let slot = 0; slot < TRAY_SIZE && added < 3; slot += 1) {
    const tile = state.tray[slot];
    if (tile && !tile.used && addTile(state, slot)) added += 1;
  }
  return added > 0;
}

/**
 * Set `state` to the named scene (start, play or end; any other name is start)
 * and return the screen to show and the feedback line to leave on it.
 */
export function stageShot(name, state, dictionary) {
  resetGame(state);
  if (name !== 'play' && name !== 'end') {
    return { screen: 'howto', feedback: '', kind: 'info' };
  }
  const wordsToPlay = name === 'end' ? END_WORDS : PLAY_WORDS;
  let lastMessage = '';
  for (let i = 0; i < wordsToPlay; i += 1) {
    const result = playOneWord(state, dictionary);
    if (!result || state.over) break;
    lastMessage = result.message;
    tick(state, RAIN_BETWEEN_WORDS);
    if (state.over) break;
  }
  if (name === 'play') {
    startAWord(state, dictionary);
    return { screen: 'play', feedback: lastMessage, kind: 'good' };
  }
  // End scene: stop playing and let the rain fill the tray, as a player who
  // stalls does, until the round ends on its own.
  let steps = 0;
  while (!state.over && steps < MAX_STEPS) {
    tick(state, 0.5);
    steps += 1;
  }
  return { screen: 'end', feedback: '', kind: 'info' };
}

/** A fresh game for a staged scene, from the seed in the page's URL. */
export function gameForShot(seed) {
  return createGame(seed);
}
