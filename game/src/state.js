// Game state and rules for Letterfall Chain. Pure logic, no DOM: the state is a
// plain object, and every function below takes it and changes it. The render
// module reads the same state to draw the screen, and shots.js drives it with an
// autopilot to stage the screenshot scenes.
import { drawLetter, letterValue } from './letters.js';

/** Letters the tray holds. */
export const TRAY_SIZE = 12;
/** Seconds between one falling letter and the next, when the tray is calm. */
export const FALL_INTERVAL = 2.5;
/** Seconds a round lasts at most. */
export const ROUND_SECONDS = 90;
/** Shortest word the game accepts. */
export const MIN_WORD = 3;
/** Highest chain multiplier (consecutive good words). */
export const MAX_CHAIN_MULT = 5;
/** Length bonus points per letter past the third. */
export const LENGTH_BONUS = 5;

/** Small deterministic random generator (mulberry32), so a seed replays the same round. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function random() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh game. `seed` drives the falling letters (and the autopilot); pass a
 * `random` function to keep an existing stream going instead of reseeding.
 * Pass `dictionary` (a Set of lowercase words) and the opening tray is
 * re-rolled until it can form a word, so a round never opens unplayable. */
export function createGame(seed = 1, random = null, dictionary = null) {
  const rng = random ?? mulberry32(seed);
  const state = {
    tray: Array(TRAY_SIZE).fill(null),
    current: [],
    score: 0,
    chainCount: 0,
    chainLetter: null,
    playedWords: new Set(),
    longestChain: 0,
    wordsFound: [],
    bestWord: null,
    timeLeft: ROUND_SECONDS,
    fallIn: FALL_INTERVAL,
    over: false,
    overReason: '',
    random: rng,
    nextLetter: null,
    nextTileId: 1,
    best: 0,
    newBest: false,
    /** A Chain Shield, earned by a 6+ letter word or one using J/Q/X/Z. */
    shield: false,
    /** Set when the shield shatters (absorbed a tray-full); the UI reads it. */
    shieldShattered: false,
    /** How many tiles the last shatter actually cleared; the UI reads it. */
    shieldCleared: 0,
    /** How many times the shield has saved the round in total; the end
     * screen's recap reads it, so the player sees the save really happened. */
    shieldShatters: 0,
  };
  // The telegraph: the next letter is drawn up front, so the screen can show
  // what is about to fall. Open with a few letters already in the tray so the
  // first move is possible.
  state.nextLetter = drawLetter(state.random);
  for (let attempt = 0; attempt < 25; attempt += 1) {
    for (let i = 0; i < 5; i += 1) dropLetter(state, true);
    if (!dictionary || hasFormableWord(state, dictionary)) break;
    state.tray = Array(TRAY_SIZE).fill(null);
  }
  return state;
}

/** The word the player is building, as a string. */
export function currentWordString(state) {
  return state.current.map((c) => c.letter).join('');
}

/** Points the current word would score if submitted now (before the multiplier). */
export function currentWordBase(state) {
  const word = currentWordString(state);
  if (word.length < MIN_WORD) return 0;
  let sum = 0;
  for (const letter of word) sum += letterValue(letter);
  return sum + LENGTH_BONUS * (word.length - MIN_WORD);
}

/** Chain multiplier for the next good word (1 + consecutive good words, capped). */
export function chainMultiplier(state) {
  return Math.min(state.chainCount + 1, MAX_CHAIN_MULT);
}

/** Seconds between falling letters: the rain quickens as the tray fills, as
 * the player scores words, and in the second half of the round — so the tray,
 * not the timer, ends more rounds once the player gets going. */
export function fallInterval(state) {
  const filled = state.tray.filter((t) => t !== null).length;
  let interval = FALL_INTERVAL;
  if (filled >= 10) interval = 1.5;
  else if (filled >= 7) interval = 2.0;
  interval -= Math.min(0.8, state.wordsFound.length * 0.08);
  const elapsed = ROUND_SECONDS - state.timeLeft;
  if (elapsed >= 60) interval -= 0.5;
  else if (elapsed >= 45) interval -= 0.25;
  return Math.max(0.9, interval);
}

/**
 * Rain one letter into a random empty slot. The letter that falls is the one
 * the telegraph showed; a new one is drawn right after, so the screen always
 * knows what comes next. `quiet` skips the tray-full ending (used only while
 * opening a fresh game). Returns the slot, or -1 when full.
 */
export function dropLetter(state, quiet = false) {
  const empties = [];
  for (let i = 0; i < TRAY_SIZE; i += 1) if (state.tray[i] === null) empties.push(i);
  if (empties.length === 0) {
    if (!quiet) {
      if (state.shield) {
        // The Chain Shield absorbs the tray-full: it shatters and clears the
        // four lowest-value unused tiles, so the round goes on. Release the
        // word being built first — a picked tile is free again, so the shield
        // always has tiles to clear, even when all 12 are picked (otherwise
        // it would clear 0 while the UI says 4).
        state.shield = false;
        state.shieldShattered = true;
        state.shieldShatters += 1;
        clearWord(state);
        state.shieldCleared = clearLowestTiles(state, 4);
        return -1;
      }
      state.over = true;
      state.overReason = 'The tray filled up — no room for the next letter.';
    }
    return -1;
  }
  const slot = empties[Math.floor(state.random() * empties.length)];
  const letter = state.nextLetter ?? drawLetter(state.random);
  state.tray[slot] = { letter, id: state.nextTileId, used: false };
  state.nextTileId += 1;
  state.nextLetter = drawLetter(state.random);
  return slot;
}

/** Clear the `n` lowest-value unused tiles (the Chain Shield shattering).
 * Returns how many were actually cleared, so the UI can say the true number. */
function clearLowestTiles(state, n) {
  const unused = [];
  for (let i = 0; i < TRAY_SIZE; i += 1) {
    const tile = state.tray[i];
    if (tile && !tile.used) unused.push({ slot: i, value: letterValue(tile.letter), id: tile.id });
  }
  unused.sort((a, b) => a.value - b.value || a.id - b.id);
  const removed = unused.slice(0, n);
  for (const t of removed) state.tray[t.slot] = null;
  return removed.length;
}

/** Add the tile at `slot` to the word being built. */
export function addTile(state, slot) {
  const tile = state.tray[slot];
  if (!tile || tile.used || state.over) return false;
  tile.used = true;
  state.current.push({ letter: tile.letter, slot });
  return true;
}

/** Add the first unused tile holding `letter` (keyboard play). Case-insensitive:
 * the tray holds capitals, so a lowercase key still finds its tile. */
export function addLetterKey(state, letter) {
  const upper = letter.toUpperCase();
  for (let slot = 0; slot < TRAY_SIZE; slot += 1) {
    const tile = state.tray[slot];
    if (tile && !tile.used && tile.letter === upper) return addTile(state, slot);
  }
  return false;
}

/** Take the last letter of the word back into the tray. */
export function removeLast(state) {
  const last = state.current.pop();
  if (!last) return false;
  const tile = state.tray[last.slot];
  if (tile) tile.used = false;
  return true;
}

/** Take one picked tile out of the word (clicking a used tile). */
export function removeTileFromWord(state, slot) {
  const at = state.current.findIndex((c) => c.slot === slot);
  if (at === -1) return false;
  state.current.splice(at, 1);
  const tile = state.tray[slot];
  if (tile) tile.used = false;
  return true;
}

/** Take the letter at position `index` of the word being built back into the
 * tray (clicking a letter in the word display). */
export function removeWordLetterAt(state, index) {
  const picked = state.current[index];
  if (!picked) return false;
  state.current.splice(index, 1);
  const tile = state.tray[picked.slot];
  if (tile) tile.used = false;
  return true;
}

/** Empty the word being built, returning every tile to the tray. */
export function clearWord(state) {
  for (const c of state.current) {
    const tile = state.tray[c.slot];
    if (tile) tile.used = false;
  }
  state.current = [];
}

/** True when the dictionary holds at least one word starting with `letter`. */
function hasStarterWord(dictionary, letter) {
  for (const word of dictionary) if (word[0] === letter) return true;
  return false;
}

/**
 * Play the word being built. Returns { ok, message, points } and, on a good word,
 * clears its tiles, scores it, and sets the chain letter to its last letter.
 * A bad word leaves the tiles picked so the player can fix it.
 */
export function submitWord(state, dictionary) {
  // The tray holds capitals; the word list is lowercase. Compare lowercase.
  const word = currentWordString(state).toLowerCase();
  if (word.length < MIN_WORD) {
    return { ok: false, message: `Too short — words need ${MIN_WORD} or more letters.`, points: 0 };
  }
  if (state.playedWords.has(word)) {
    return { ok: false, message: `"${word}" is already played this round — find a new word.`, points: 0 };
  }
  if (state.chainLetter && word[0] !== state.chainLetter) {
    // Chain-safe: when no word in the list starts with the chain letter, any
    // word is allowed, so a rare ending can never strand the round.
    if (hasStarterWord(dictionary, state.chainLetter)) {
      return { ok: false, message: `Must start with ${state.chainLetter} — that is the chain rule.`, points: 0 };
    }
  }
  if (!dictionary.has(word)) {
    return { ok: false, message: `"${word}" is not in the word list — try another word.`, points: 0 };
  }
  const mult = chainMultiplier(state);
  const points = currentWordBase(state) * mult;
  // Clear the played tiles out of the tray.
  for (const c of state.current) state.tray[c.slot] = null;
  state.current = [];
  state.score += points;
  state.chainCount += 1;
  state.longestChain = Math.max(state.longestChain, state.chainCount);
  state.chainLetter = word[word.length - 1];
  state.chainSwapped = false;
  state.playedWords.add(word);
  state.wordsFound.push({ word, points });
  if (!state.bestWord || points > state.bestWord.points) state.bestWord = { word, points };
  // Chain Shield: a long word (6+ letters) or one using a rare letter
  // (J, Q, X, Z) earns a shield. It absorbs one tray-full.
  let shieldNote = '';
  if (!state.shield && (word.length >= 6 || /[jqxz]/.test(word))) {
    state.shield = true;
    shieldNote = ' Chain Shield earned — it will absorb one tray-full!';
  }
  // The chain must stay playable: if no unused tile holds the new chain
  // letter, rain one in (into an empty slot) so the next word is possible.
  ensureChainLetter(state);
  // The note names the multiplier the NEXT word will use, so it agrees with
  // the HUD (which shows chainCount + 1), never the one just spent.
  const nextMult = chainMultiplier(state);
  return {
    ok: true,
    message: `+${points} for "${word.toUpperCase()}". Chain ×${nextMult}! Next word must start with ${state.chainLetter.toUpperCase()}.${shieldNote}`,
    points,
  };
}

/**
 * Make sure an unused tile holds the chain letter, so the next word is always
 * possible. If none does and a slot is free, rain the chain letter in.
 */
export function ensureChainLetter(state) {
  if (state.chainLetter === null) return;
  for (const tile of state.tray) {
    if (tile && !tile.used && tile.letter.toLowerCase() === state.chainLetter) return;
  }
  const empties = [];
  for (let i = 0; i < TRAY_SIZE; i += 1) if (state.tray[i] === null) empties.push(i);
  if (empties.length === 0) return;
  const slot = empties[Math.floor(state.random() * empties.length)];
  state.tray[slot] = { letter: state.chainLetter.toUpperCase(), id: state.nextTileId, used: false };
  state.nextTileId += 1;
}

/**
 * Swap the chain letter for a letter that is in the tray, so a stuck player can
 * keep playing. Costs the chain: the multiplier resets to ×1 and the word being
 * built is cleared. Prefers a letter the tray can actually form an unplayed
 * word with — a swap onto a letter with no word in the tray wastes the chain.
 * Falls back to a letter the dictionary can start a word with, then to any
 * letter in the tray. Returns the new chain letter, or null when there is
 * nothing to swap to. Never swaps to the same letter, never touches the
 * multiplier when it does nothing, and is not active before the first word
 * (no chain yet).
 */
export function swapChainLetter(state, dictionary) {
  if (state.chainLetter === null) return null;
  // Count the WHOLE tray for candidates, picked tiles included: the swap
  // clears the word being built right after choosing, so a picked tile is
  // free again — counting only unused tiles would drop a letter (e.g. the
  // only C, picked in CAT) that the tray can still form a word with.
  const present = [];
  for (const tile of state.tray) {
    if (tile && !present.includes(tile.letter.toLowerCase())) present.push(tile.letter.toLowerCase());
  }
  // The current letter is not a swap: swapping to it would burn the chain
  // for nothing. When it is the only letter, there is nothing to swap to.
  const others = present.filter((l) => l !== state.chainLetter);
  if (others.length === 0) return null;
  // Count the unplayed words the tray can form from each candidate letter, so
  // the swap lands on a letter that keeps the round going. Ignore the old
  // chain letter here: we are choosing its replacement, not checking against it.
  const counts = trayLetterCountsAll(state);
  const formable = {};
  for (const word of dictionary) {
    if (state.playedWords.has(word)) continue;
    if (!others.includes(word[0])) continue;
    if (!canFormWord(state, counts, word, true)) continue;
    formable[word[0]] = (formable[word[0]] ?? 0) + 1;
  }
  const withWords = others.filter((l) => formable[l] > 0);
  let pool;
  if (withWords.length > 0) {
    const best = Math.max(...withWords.map((l) => formable[l]));
    pool = withWords.filter((l) => formable[l] === best);
  } else {
    const usable = dictionary ? others.filter((l) => hasStarterWord(dictionary, l)) : others;
    pool = usable.length > 0 ? usable : others;
  }
  clearWord(state);
  state.chainLetter = pool[Math.floor(state.random() * pool.length)];
  state.chainCount = 0;
  state.chainSwapped = true;
  return state.chainLetter;
}

/** Advance the clocks by `dt` seconds: rain letters in, count the round down. */
export function tick(state, dt) {
  if (state.over) return;
  state.timeLeft -= dt;
  if (state.timeLeft <= 0) {
    state.timeLeft = 0;
    state.over = true;
    state.overReason = 'Time ran out — the 90 seconds are up.';
    return;
  }
  state.fallIn -= dt;
  while (state.fallIn <= 0 && !state.over) {
    state.fallIn += fallInterval(state);
    dropLetter(state);
  }
}

/** Reset the state in place for a fresh round, keeping the random stream going
 * so the opening tiles differ every round instead of repeating the first seed. */
export function resetGame(state, dictionary = null) {
  const fresh = createGame(1, state.random, dictionary);
  fresh.nextTileId = state.nextTileId;
  fresh.best = state.best;
  Object.assign(state, fresh);
}

/** Letter counts of the unused tray tiles, for word-formability checks.
 * Exported for shots.js (the autopilot's findWord lives there). */
export function trayLetterCounts(state) {
  const counts = {};
  for (let slot = 0; slot < TRAY_SIZE; slot += 1) {
    const tile = state.tray[slot];
    if (tile && !tile.used) {
      const lower = tile.letter.toLowerCase();
      counts[lower] = (counts[lower] ?? 0) + 1;
    }
  }
  return counts;
}

/** Letter counts of EVERY tile in the tray, picked ones included. The swap
 * uses this: it clears the word right after choosing, so a picked tile is
 * back in play and must count as a candidate. */
function trayLetterCountsAll(state) {
  const counts = {};
  for (let slot = 0; slot < TRAY_SIZE; slot += 1) {
    const tile = state.tray[slot];
    if (tile) {
      const lower = tile.letter.toLowerCase();
      counts[lower] = (counts[lower] ?? 0) + 1;
    }
  }
  return counts;
}

/** True when the tray can form `word` from its unused tiles, honouring the
 * chain letter (a word must start with it when one is set) — unless
 * `ignoreChain`, for the swap check, which asks about a NEW chain letter.
 * Exported for shots.js (the autopilot's findWord lives there). */
export function canFormWord(state, counts, word, ignoreChain = false) {
  if (word.length < MIN_WORD) return false;
  if (!ignoreChain && state.chainLetter && word[0] !== state.chainLetter) return false;
  const need = {};
  for (const letter of word) {
    need[letter] = (need[letter] ?? 0) + 1;
    if (need[letter] > (counts[letter] ?? 0)) return false;
  }
  return true;
}

/** True when the tray can form at least one dictionary word right now. Used
 * to make sure an opening tray is never unplayable. */
export function hasFormableWord(state, dictionary) {
  const counts = trayLetterCounts(state);
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (total < MIN_WORD) return false;
  for (const word of dictionary) {
    if (canFormWord(state, counts, word)) return true;
  }
  return false;
}
