// Screenshot scenes behind ?shot=start|play|chain|end. Each one plays the real
// rules forward from a fresh game for a fixed number of moves, steered by a
// simple autopilot (find the best word the tray can form, play it, let letters
// rain in), so every frame is what a short game really looks like, and the same
// seed always gives the same frame. No state is faked: the end screen shows the
// score and words the autopilot really earned, and every word shown in progress
// is a complete word from the list, so the points preview always reads true.
import { TRAY_SIZE, addTile, createGame, findWord, resetGame, submitWord, swapChainLetter, tick } from './state.js';

/** Words the autopilot plays before the play scene's frame. */
const PLAY_WORDS = 5;
/** Words the autopilot plays before the chain scene's frame. */
const CHAIN_WORDS = 8;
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
    if (attempt === 5) swapChainLetter(state, dictionary);
    tick(state, 2.5);
    if (state.over) return null;
  }
  return null;
}

/** Build the whole best word the tray can form, so the word in progress is a
 * real word and its points preview reads true. Rains letters in (and swaps the
 * chain when stuck) until a word fits; leaves the word area empty when none
 * can be formed, rather than staging letters that spell nothing. */
function startAWord(state, dictionary) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const found = findWord(state, dictionary);
    if (found) {
      for (const slot of found.slots) addTile(state, slot);
      return true;
    }
    if (attempt === 5) swapChainLetter(state, dictionary);
    tick(state, 2.5);
    if (state.over) return false;
  }
  return false;
}

/**
 * Set `state` to the named scene (start, play, chain or end; any other name is
 * start) and return the screen to show and the feedback line to leave on it.
 */
export function stageShot(name, state, dictionary) {
  resetGame(state);
  if (name !== 'play' && name !== 'end' && name !== 'chain') {
    return { screen: 'howto', feedback: '', kind: 'info' };
  }
  const wordsToPlay = name === 'end' ? END_WORDS : name === 'chain' ? CHAIN_WORDS : PLAY_WORDS;
  let lastMessage = '';
  for (let i = 0; i < wordsToPlay; i += 1) {
    const result = playOneWord(state, dictionary);
    if (!result || state.over) break;
    lastMessage = result.message;
    tick(state, RAIN_BETWEEN_WORDS);
    if (state.over) break;
  }
  if (name === 'play' || name === 'chain') {
    startAWord(state, dictionary);
    // Staging the word can swap the chain letter; when it did, the last
    // played word's message is stale, so say what the chain is now instead.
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
  return { screen: 'end', feedback: '', kind: 'info' };
}

/** A fresh game for a staged scene, from the seed in the page's URL. */
export function gameForShot(seed) {
  return createGame(seed);
}
