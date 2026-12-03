// Letter values and the falling-letter bag for Letterfall Chain.
// Values are the game's own chain-tuned scale (1/2/3/4/6): letters that open
// and close many words are cheap, because they keep the chain moving, and
// rare letters pay the most. The bag is weighted the same way, so the tray
// usually holds chain-friendly letters and a rare letter is a small gift.

/** Points for one letter. */
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, R: 1, S: 1, T: 1,
  D: 2, G: 2, L: 2, N: 2, U: 2,
  B: 3, C: 3, H: 3, M: 3, P: 3,
  F: 4, K: 4, V: 4, W: 4, Y: 4,
  J: 6, Q: 6, X: 6, Z: 6,
};

/** Points for a letter (1 for anything unknown, so the game never breaks). Case-insensitive: the tray holds capitals, the word list is lowercase. */
export function letterValue(letter) {
  return LETTER_VALUES[letter.toUpperCase()] ?? 1;
}

/**
 * The bag letters are drawn from: vowels and the common word-enders (S, R, T,
 * N, D, L) rain in most, because they keep a chain alive, and the rare
 * letters (J, Q, X, Z) fall only once in a while, as a bonus.
 */
const BAG =
  'EEEEEEEEEEEE' + // E x12
  'AAAAAAAAA' + // A x9
  'IIIIIIIII' + // I x9
  'OOOOOOOO' + // O x8
  'SSSSSS' + // S x6
  'RRRRRR' + // R x6
  'TTTTTT' + // T x6
  'NNNNNN' + // N x6
  'DDDDD' + // D x5
  'LLLLL' + // L x5
  'UUUU' + // U x4
  'GGG' + 'MMM' + 'CCC' + 'PPP' + // G M C P x3
  'BB' + 'HH' + 'FF' + 'WW' + 'YY' + 'KK' + 'VV' + // B H F W Y K V x2
  'J' + 'Q' + 'X' + 'Z'; // J Q X Z x1

/** Draw one letter from the bag with the given random function (0 <= r < 1). */
export function drawLetter(random) {
  return BAG[Math.floor(random() * BAG.length)];
}
