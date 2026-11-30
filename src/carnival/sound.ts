/**
 * The carnival's sound kit: a few short effects synthesised with Web Audio, so
 * there are no audio files to load. Any game can call `playSound('hit')`.
 *
 * Sound stays silent until the visitor's first click or key press, because
 * browsers only let a page start audio after one. The mute setting is
 * remembered across visits.
 */

/** One oscillator note: a pitch sweep from `from` to `to` hertz. */
interface Tone {
  wave: OscillatorType;
  from: number;
  to: number;
  /** Seconds after the effect starts. */
  at: number;
  /** Seconds. */
  length: number;
  volume: number;
}

export const SOUND_EFFECTS = {
  hit: [{ wave: 'square', from: 660, to: 990, at: 0, length: 0.08, volume: 0.2 }],
  miss: [{ wave: 'sawtooth', from: 220, to: 110, at: 0, length: 0.2, volume: 0.15 }],
  win: [
    { wave: 'triangle', from: 523, to: 523, at: 0, length: 0.12, volume: 0.25 },
    { wave: 'triangle', from: 659, to: 659, at: 0.12, length: 0.12, volume: 0.25 },
    { wave: 'triangle', from: 784, to: 784, at: 0.24, length: 0.12, volume: 0.25 },
    { wave: 'triangle', from: 1047, to: 1047, at: 0.36, length: 0.3, volume: 0.25 },
  ],
  tick: [{ wave: 'sine', from: 1200, to: 1200, at: 0, length: 0.03, volume: 0.1 }],
} satisfies Record<string, Tone[]>;

export type SoundName = keyof typeof SOUND_EFFECTS;

type SoundStorage = Pick<Storage, 'getItem' | 'setItem'>;

const STORAGE_KEY = 'tessl-carnival:muted';

/**
 * The sound kit's state, with storage and the audio context passed in so the
 * logic is testable without a browser. `createContext` returns undefined when
 * Web Audio isn't available, and every effect is then silent.
 */
export function createSoundKit(
  storage: SoundStorage,
  createContext: () => AudioContext | undefined,
) {
  let muted = readMuted();
  let unlocked = false;
  let context: AudioContext | undefined;

  function readMuted(): boolean {
    try {
      return storage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  }

  function setMuted(value: boolean) {
    muted = value;
    try {
      storage.setItem(STORAGE_KEY, String(value));
    } catch {
      // Storage can refuse a write. The setting still holds for this page load.
    }
  }

  /** Call from a click or key press: browsers only start audio after one. */
  function unlock() {
    unlocked = true;
    if (!context) {
      try {
        context = createContext();
      } catch {
        context = undefined;
      }
    }
    if (context?.state === 'suspended') void context.resume().catch(() => {});
  }

  /** Plays an effect, or does nothing when muted, locked or without Web Audio. Returns whether it played. */
  function play(name: SoundName): boolean {
    if (muted || !unlocked || !context) return false;
    try {
      const start = context.currentTime;
      for (const tone of SOUND_EFFECTS[name] as Tone[]) {
        const begin = start + tone.at;
        const end = begin + tone.length;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.type = tone.wave;
        oscillator.frequency.setValueAtTime(tone.from, begin);
        oscillator.frequency.linearRampToValueAtTime(tone.to, end);
        gain.gain.setValueAtTime(tone.volume, begin);
        gain.gain.exponentialRampToValueAtTime(0.001, end);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(begin);
        oscillator.stop(end);
      }
      return true;
    } catch {
      return false;
    }
  }

  return {
    play,
    unlock,
    setMuted,
    toggleMuted: () => setMuted(!muted),
    isMuted: () => muted,
    isUnlocked: () => unlocked,
  };
}

function browserStorage(): SoundStorage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

function browserContext(): AudioContext | undefined {
  if (typeof window === 'undefined' || typeof window.AudioContext !== 'function') return undefined;
  return new window.AudioContext();
}

const memory = new Map<string, string>();
const kit = createSoundKit(
  browserStorage() ?? {
    // Private windows and test runs: keep the setting for this page load only.
    getItem: (key) => memory.get(key) ?? null,
    setItem: (key, value) => void memory.set(key, value),
  },
  browserContext,
);

if (typeof window !== 'undefined') {
  const unlock = () => {
    kit.unlock();
    window.removeEventListener('pointerdown', unlock, true);
    window.removeEventListener('keydown', unlock, true);
  };
  window.addEventListener('pointerdown', unlock, true);
  window.addEventListener('keydown', unlock, true);
}

export const playSound = kit.play;
export const isMuted = kit.isMuted;
export const setMuted = kit.setMuted;
export const toggleMuted = kit.toggleMuted;
