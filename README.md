# Letterfall Chain — Build a Word Game People Want to Play

[![make.fun](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/clandestined/letterfall-chain-20261203/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/clandestined/letterfall-chain-20261203/reward.svg)](https://make.fun)

A word game for the [make.fun](https://make.fun) bounty
**[Build a Word Game People Want to Play](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)**.
Letters rain into a tray; you build words from them — and the last letter of the
word you just played is the first letter your next word must start with. The tray
filling up is the clock: if it fills, the round ends.

## The twist

Most word games ask you to find *a* word. Letterfall Chain asks you to find the
*next* word: every word you play decides what your next word must start with.
You are always planning one word ahead — a good ending letter opens up the next
word, a bad one strands you. And while you think, letters keep raining in, so
every word you play also buys you room in the tray. The two pressures (chain
letter + filling tray) are the whole game.

## How to play

- **Build a word.** Click letter tiles in the tray, or type the letters. Backspace
  takes the last letter back. A word needs at least 3 letters.
- **The chain.** The last letter of the word you just played is the first letter
  your next word must start with.
- **The tray is the clock.** A letter rains in every 2.5 seconds, faster as the tray
  fills (2s past 7 letters, 1.5s past 10), faster still as you score words and in
  the second half of the round. If all 12 slots fill, the round ends. The rain
  stage above the tray shows the next letter falling, so you can plan ahead.
  Playing a word clears its letters. You also have 90 seconds. The HUD shows the
  next letter that is about to fall, so you can plan ahead.
- **Scoring.** Points are the letters' values plus a length bonus, times your chain
  multiplier (consecutive good words raise it: ×1, ×2, ×3 … up to ×5). The values
  are the game's own chain-tuned scale (1/2/3/4/6): chain-friendly letters are
  cheap, J, Q, X and Z are worth the most. Words come from a 22,395-word list
  (`game/data/words.txt`), and a word can only be played once per round.
- **Chain Shield.** A word of 6+ letters, or one using J, Q, X or Z, earns a shield:
  it absorbs one tray-full, shattering and clearing 4 letters instead of ending
  the round.

## Play it

Static files under `game/`, no build step, no network. Serve `game/` and open
`index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). Keyboard and mouse.

## Files

- `game/index.html` — the page.
- `game/style.css` — all styling.
- `game/src/main.js` — bootstrap, input, and the game loop.
- `game/src/state.js` — game state and rules (tray, chain, scoring, timers).
- `game/src/render.js` — DOM rendering.
- `game/src/shots.js` — screenshot scenes (`?shot=start|play|chain|end`).
- `game/src/letters.js` — letter values and the falling-letter bag.
- `game/src/audio.js` — WebAudio blips (no audio files).
- `game/src/fx.js` — floating score popups and the word-box flash.
- `game/data/words.txt` — the word list (22,395 common English words, 3–8 letters),
  loaded as a plain-text asset so it costs no source bytes.
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`).
- `screenshots/` — 4 screenshots: how-to-play, a round in progress, a high chain, the end of a round.
