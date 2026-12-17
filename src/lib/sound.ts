let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, duration: number, type: OscillatorType, gainPeak: number) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime + start);
  gain.gain.setValueAtTime(0.0001, ac.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, ac.currentTime + start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + start + duration);
  osc.connect(gain).connect(ac.destination);
  osc.start(ac.currentTime + start);
  osc.stop(ac.currentTime + start + duration + 0.05);
}

/** Pleasant ascending chime for a valid gate entry. */
export function playValidEntry() {
  tone(784, 0, 0.16, 'sine', 0.16);
  tone(1046.5, 0.11, 0.18, 'sine', 0.15);
  tone(1318.5, 0.22, 0.32, 'triangle', 0.1);
}

/** Warning buzz for inactive records or fee defaulters. */
export function playWarningBuzz() {
  tone(196, 0, 0.22, 'sawtooth', 0.12);
  tone(155, 0.24, 0.3, 'square', 0.09);
}

export function playSoftClick() {
  tone(1200, 0, 0.05, 'sine', 0.05);
}

export function playSuccess() {
  tone(659.25, 0, 0.12, 'sine', 0.12);
  tone(987.77, 0.1, 0.22, 'sine', 0.1);
}

export function playError() {
  tone(320, 0, 0.14, 'square', 0.07);
  tone(240, 0.14, 0.2, 'square', 0.06);
}

export function unlockAudio() {
  audio();
}
