// Tiny sound effects for Letterfall Chain. No audio files: every sound is a
// short oscillator blip made in code with the Web Audio API. Sound starts only
// after the player's first click or keypress, because browsers block audio
// before a gesture. Everything is guarded, so a missing AudioContext never
// breaks the game.
let ctx = null;
let enabled = false;
/** True once the player muted the sound. Kept in local storage, so the choice
 * survives a reload (guarded: a sandboxed page may refuse storage). */
const MUTE_KEY = 'letterfall-chain-muted';
function loadMuted() {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}
function saveMuted(value) {
  try {
    window.localStorage.setItem(MUTE_KEY, value ? '1' : '0');
  } catch {
    // Storage is a nicety; the game plays on without it.
  }
}
let muted = loadMuted();

/** The shared AudioContext, created lazily. Null when audio is unavailable. */
function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export const sfx = {
  /** Call on the first user gesture; resumes the context so blips can play. */
  unlock() {
    const c = ensure();
    if (!c) return;
    enabled = true;
    if (c.state === 'suspended') c.resume().catch(() => {});
  },
  /** True when the sound is muted. */
  isMuted() {
    return muted;
  },
  /** Flip the mute and return the new state. */
  toggleMute() {
    muted = !muted;
    saveMuted(muted);
    return muted;
  },
  /** One short tone. Does nothing before unlock, when muted, or when audio is unavailable. */
  blip(freq, dur = 0.08, type = 'sine', gain = 0.05) {
    if (!enabled || muted) return;
    const c = ensure();
    if (!c || c.state !== 'running') return;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      osc.connect(g).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch {
      // Sound is decoration; never let it break the game.
    }
  },
  /** A soft tick when a letter rains in. */
  drop() {
    this.blip(520, 0.05, 'sine', 0.02);
  },
  /** Two rising notes when a word scores. */
  good() {
    this.blip(660, 0.09, 'sine', 0.05);
    window.setTimeout(() => this.blip(880, 0.12, 'sine', 0.05), 70);
  },
  /** A low buzz when a word is rejected. */
  bad() {
    this.blip(160, 0.15, 'square', 0.04);
  },
  /** A small slide when the chain letter is swapped. */
  swap() {
    this.blip(440, 0.08, 'triangle', 0.05);
    window.setTimeout(() => this.blip(330, 0.1, 'triangle', 0.05), 60);
  },
};
