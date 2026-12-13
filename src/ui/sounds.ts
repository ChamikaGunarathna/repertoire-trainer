/*
 * Pieces are recordings of wood (Kenney, CC0; see public/sounds/License.txt). The other sounds are
 * synthesised, so they need no files.
 */
import { SOUND_VOLUME } from '../config';
import type { SoundCue } from '../core/types';

const takes = (name: string): readonly string[] =>
  [0, 1, 2, 3, 4].map((take) => `${import.meta.env.BASE_URL}sounds/${name}-${take}.ogg`);

/** Several takes of each, because on a real board no two moves sound quite alike. */
export const RECORDINGS = { light: takes('wood-light'), medium: takes('wood-medium') };

/** A piece touching wood. `at` is in seconds. */
interface Touch {
  readonly at: number;
  readonly weight: keyof typeof RECORDINGS;
}

/** `at` and `length` are in seconds. */
interface Tone {
  readonly wave: OscillatorType;
  readonly at: number;
  readonly pitch: number;
  readonly length: number;
  readonly gain: number;
}

/** A cue is pieces touching wood, musical tones, or both. */
interface Recipe {
  readonly wood?: readonly Touch[];
  readonly tones?: readonly Tone[];
}

const tone = (
  wave: OscillatorType,
  at: number,
  pitch: number,
  length: number,
  gain: number,
): Tone => ({ wave, at, pitch, length, gain });

const putDown = (at: number): Touch => ({ at, weight: 'light' });

const CUES: Readonly<Record<SoundCue, Recipe>> = {
  move: { wood: [putDown(0)] },
  // One piece knocks the other off the board.
  capture: { wood: [putDown(0), { at: 0.07, weight: 'medium' }] },
  castle: { wood: [putDown(0), putDown(0.16)] },
  check: { wood: [putDown(0)], tones: [tone('sine', 0.04, 880, 0.25, 0.3)] },
  wrong: { tones: [tone('square', 0, 165, 0.12, 0.3), tone('square', 0.13, 117, 0.2, 0.3)] },
  done: {
    tones: [
      tone('sine', 0, 523, 0.18, 0.4),
      tone('sine', 0.1, 659, 0.18, 0.4),
      tone('sine', 0.2, 784, 0.35, 0.4),
    ],
  },
};

// A second cue for the same change, such as the chime after the last move, waits its turn.
const CUE_GAP = 0.2;

export interface SoundPlayer {
  play(cues: readonly SoundCue[]): void;
}

export function createSoundPlayer(): SoundPlayer {
  let context: AudioContext | undefined;
  // Loaded up front, so that the first move is heard without a delay.
  const loaded = new Map(
    [...RECORDINGS.light, ...RECORDINGS.medium].map((url) => {
      const audio = new Audio(url);
      audio.preload = 'auto';
      return [url, audio];
    }),
  );

  const wake = (): AudioContext | undefined => {
    try {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume();
    } catch {
      return undefined; // no audio device: stay silent
    }
    return context;
  };
  // Browsers only allow sound once the page has been used, so wake up on the first click or key.
  for (const type of ['pointerdown', 'keydown']) {
    window.addEventListener(type, wake, { capture: true, once: true });
  }

  const touchWood = ({ weight }: Touch): void => {
    const urls = RECORDINGS[weight];
    const url = urls[Math.floor(Math.random() * urls.length)];
    // A copy, so that a sound still playing is not cut off by the next one.
    const audio = url === undefined ? undefined : loaded.get(url)?.cloneNode();
    if (!(audio instanceof HTMLAudioElement)) return;
    audio.volume = SOUND_VOLUME;
    // Refused when the page has not been used yet, or there is no audio device.
    audio.play().catch(() => undefined);
  };

  return {
    play(cues) {
      cues.forEach((cue, index) => {
        const after = index * CUE_GAP;
        const { wood = [], tones = [] } = CUES[cue];
        for (const touch of wood) {
          window.setTimeout(() => touchWood(touch), (after + touch.at) * 1000);
        }
        const audio = tones.length ? wake() : undefined;
        if (!audio) return;
        for (const item of tones) playTone(audio, item, audio.currentTime + after + item.at);
      });
    },
  };
}

function playTone(context: BaseAudioContext, item: Tone, start: number): void {
  const envelope = context.createGain();
  envelope.gain.setValueAtTime(item.gain * SOUND_VOLUME, start);
  envelope.gain.exponentialRampToValueAtTime(0.001, start + item.length);
  envelope.connect(context.destination);

  const oscillator = context.createOscillator();
  oscillator.type = item.wave;
  oscillator.frequency.value = item.pitch;
  oscillator.connect(envelope);
  oscillator.start(start);
  oscillator.stop(start + item.length);
}
