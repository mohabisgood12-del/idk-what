// Lightweight Web Audio API sound effects for interactive arcade & learning feedback

let ctx: AudioContext | null = null;
const MUTE_KEY = 'heritagear_sound_muted';

export function isSoundMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSoundMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined' || isSoundMuted()) return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function playTone(freq: number, durationMs: number, type: OscillatorType = 'sine', gainPeak = 0.06, delayMs = 0) {
  const ac = getCtx();
  if (!ac) return;
  try {
    const now = ac.currentTime + delayMs / 1000;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationMs / 1000);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + durationMs / 1000 + 0.02);
  } catch {
    // Ignore audio context edge errors
  }
}

export const soundFx = {
  click: () => playTone(520, 45, 'sine', 0.03),
  flip: () => playTone(380, 75, 'triangle', 0.04),
  correct: () => {
    playTone(523.25, 110, 'sine', 0.05, 0);
    playTone(659.25, 130, 'sine', 0.05, 85);
    playTone(783.99, 170, 'sine', 0.05, 170);
  },
  wrong: () => {
    playTone(260, 140, 'triangle', 0.05, 0);
    playTone(195, 200, 'triangle', 0.04, 110);
  },
  stamp: () => {
    playTone(440, 100, 'sine', 0.05, 0);
    playTone(554.37, 120, 'sine', 0.05, 70);
    playTone(659.25, 140, 'sine', 0.06, 140);
    playTone(880, 260, 'sine', 0.06, 220);
  },
};
