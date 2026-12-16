import { deviceStorage } from './storage';

let context: AudioContext | null = null;

/** Browsers only allow audio after a gesture, so unlock on the first one. */
export function unlockAudio(): void {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    context = null;
  }
}

export const isMuted = (): boolean => deviceStorage.get('bullseye.muted') === '1';
export const setMuted = (muted: boolean): void =>
  deviceStorage.set('bullseye.muted', muted ? '1' : null);

function tone(frequency: number, start: number, length: number, volume: number) {
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const at = context.currentTime + start;
  oscillator.type = 'triangle';
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + length + 0.05);
}

export function playCelebration(won: boolean): void {
  if (isMuted()) return;
  if (won) {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.13, 0.25, 0.18));
    [523, 659, 784, 1047].forEach((f) => tone(f, 0.6, 1.1, 0.1));
  } else {
    [587, 494, 440].forEach((f, i) => tone(f, i * 0.18, 0.35, 0.12));
  }
}

export function playTurnChime(): void {
  if (!isMuted()) tone(880, 0, 0.18, 0.08);
}
