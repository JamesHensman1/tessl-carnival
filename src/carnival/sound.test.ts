import { describe, expect, it } from 'vitest';
import { createSoundKit, playSound, SOUND_EFFECTS } from './sound';

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

/** Just enough of an AudioContext to count the notes an effect starts. */
function fakeContext() {
  const started: OscillatorType[] = [];
  const param = {
    setValueAtTime() {},
    linearRampToValueAtTime() {},
    exponentialRampToValueAtTime() {},
  };
  const node = { connect: () => node };
  const context = {
    state: 'running',
    currentTime: 0,
    destination: {},
    createGain: () => ({ ...node, gain: param }),
    createOscillator: () => {
      const oscillator = {
        ...node,
        type: 'sine' as OscillatorType,
        frequency: param,
        start: () => void started.push(oscillator.type),
        stop() {},
      };
      return oscillator;
    },
  };
  return { context: context as unknown as AudioContext, started };
}

describe('sound kit', () => {
  it('plays every effect once unlocked', () => {
    const { context, started } = fakeContext();
    const kit = createSoundKit(memoryStorage(), () => context);
    kit.unlock();
    for (const name of ['hit', 'miss', 'win', 'tick'] as const) {
      expect(kit.play(name)).toBe(true);
    }
    expect(started).toHaveLength(Object.values(SOUND_EFFECTS).flat().length);
  });

  it('stays silent until the first click or key press', () => {
    const { context, started } = fakeContext();
    const kit = createSoundKit(memoryStorage(), () => context);
    expect(kit.isUnlocked()).toBe(false);
    expect(kit.play('hit')).toBe(false);
    kit.unlock();
    expect(kit.play('hit')).toBe(true);
    expect(started).toHaveLength(1);
  });

  it('does nothing when muted', () => {
    const { context, started } = fakeContext();
    const kit = createSoundKit(memoryStorage(), () => context);
    kit.unlock();
    kit.setMuted(true);
    expect(kit.play('win')).toBe(false);
    expect(started).toHaveLength(0);
  });

  it('toggles mute on and off', () => {
    const kit = createSoundKit(memoryStorage(), () => undefined);
    expect(kit.isMuted()).toBe(false);
    kit.toggleMuted();
    expect(kit.isMuted()).toBe(true);
    kit.toggleMuted();
    expect(kit.isMuted()).toBe(false);
  });

  it('remembers the mute setting across visits', () => {
    const storage = memoryStorage();
    createSoundKit(storage, () => undefined).setMuted(true);
    expect(createSoundKit(storage, () => undefined).isMuted()).toBe(true);
  });

  it('keeps the mute setting when storage refuses a write', () => {
    const kit = createSoundKit(
      {
        getItem: () => null,
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
      },
      () => undefined,
    );
    expect(() => kit.setMuted(true)).not.toThrow();
    expect(kit.isMuted()).toBe(true);
  });

  it('does nothing without Web Audio', () => {
    const kit = createSoundKit(memoryStorage(), () => undefined);
    kit.unlock();
    expect(kit.play('hit')).toBe(false);
  });

  it('does nothing when the audio context fails', () => {
    const kit = createSoundKit(memoryStorage(), () => {
      throw new Error('NotSupportedError');
    });
    expect(() => kit.unlock()).not.toThrow();
    expect(kit.play('hit')).toBe(false);
  });

  it('is safe to call outside a browser', () => {
    expect(playSound('hit')).toBe(false);
  });
});
