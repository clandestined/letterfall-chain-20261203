// Letter values and the falling-letter bag for Letterfall Chain.
// Values follow the familiar Scrabble shape (rare letters pay more); the bag is
// weighted by English frequency so common letters rain in more often.

/** Points for one letter. */
export const LETTER_VALUES = {
  A: 1, E: 1, I: 1, O: 1, U: 1, L: 1, N: 1, S: 1, T: 1, R: 1,
  D: 2, G: 2,
  B: 3, C: 3, M: 3, P: 3,
  F: 4, H: 4, V: 4, W: 4, Y: 4,
  K: 5,
  J: 8, X: 8,
  Q: 10, Z: 10,
};

/** Points for a letter (1 for anything unknown, so the game never breaks). Case-insensitive: the tray holds capitals, the word list is lowercase. */
export function letterValue(letter) {
  return LETTER_VALUES[letter.toUpperCase()] ?? 1;
}

/**
 * The bag letters are drawn from: each letter appears about as often as it does
 * in English, so the tray usually holds vowels and common consonants, and a rare
 * letter is a small gift when it falls.
 */
const BAG =
  'EEEEEEEEEEEE' + // E x12
  'AAAAAAAAA' + // A x9
  'IIIIIIIII' + // I x9
  'OOOOOOOO' + // O x8
  'NNNNNN' + // N x6
  'RRRRRR' + // R x6
  'TTTTTT' + // T x6
  'LLLL' + // L x4
  'SSSS' + // S x4
  'UUUU' + // U x4
  'DDDD' + // D x4
  'GGG' + // G x3
  'BB' + 'CC' + 'MM' + 'PP' + // B C M P x2
  'FF' + 'HH' + 'VV' + 'WW' + 'YY' + // F H V W Y x2
  'K' + 'J' + 'X' + 'Q' + 'Z'; // K J X Q Z x1

/** Draw one letter from the bag with the given random function (0 <= r < 1). */
export function drawLetter(random) {
  return BAG[Math.floor(random() * BAG.length)];
}
