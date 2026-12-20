let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!ctx) ctx = new Ctor();
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(
  freq: number, 
  start: number, 
  duration: number, 
  type: OscillatorType, 
  gainPeak: number
) {
  const ac = audio();
  if (!ac) return;
  try {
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
  } catch (e) {
    console.debug('Web Audio Tone Error:', e);
  }
}

/** 
 * Pleasant ascending two-tone chime for a valid gate turnstile entry. 
 */
export function playValidEntry() {
  tone(784, 0, 0.16, 'sine', 0.16);     // G5
  tone(1046.5, 0.11, 0.18, 'sine', 0.15); // C6
  tone(1318.5, 0.22, 0.32, 'triangle', 0.12); // E6
}

/** 
 * High-priority harsh alarm buzzer for Suspended or Blocked students at the turnstile. 
 */
export function playSuspendedAlarm() {
  // Harsh repeating low-frequency saw/square bursts
  tone(140, 0.0, 0.25, 'sawtooth', 0.35);
  tone(110, 0.08, 0.28, 'square', 0.30);
  tone(140, 0.32, 0.25, 'sawtooth', 0.35);
  tone(110, 0.40, 0.32, 'square', 0.30);
}

/** 
 * Cautionary alert for Fee Defaulters passing the turnstile (alerts gatekeeper). 
 */
export function playDefaulterWarning() {
  tone(440, 0.0, 0.18, 'triangle', 0.22); // A4
  tone(330, 0.16, 0.26, 'sawtooth', 0.18); // E4
}

/** 
 * Warning buzz for inactive records or general invalid scans. 
 */
export function playWarningBuzz() {
  tone(196, 0, 0.22, 'sawtooth', 0.15);
  tone(155, 0.24, 0.3, 'square', 0.12);
}

/** 
 * Rejection buzzer when gate scan or action is attempted outside shift hours / Sunday. 
 */
export function playShiftLockBuzz() {
  tone(220, 0, 0.2, 'sawtooth', 0.18);
  tone(180, 0.18, 0.25, 'square', 0.15);
}

/** 
 * Crisp POS payment collection & receipt print sound. 
 */
export function playPosChime() {
  tone(523.25, 0, 0.1, 'sine', 0.15);   // C5
  tone(659.25, 0.08, 0.1, 'sine', 0.15); // E5
  tone(783.99, 0.16, 0.12, 'sine', 0.18); // G5
  tone(1046.5, 0.24, 0.3, 'triangle', 0.12); // C6
}

/** 
 * Subtle UI click feedback for keypad and buttons. 
 */
export function playSoftClick() {
  tone(1200, 0, 0.04, 'sine', 0.05);
}

/** 
 * General operation success sound. 
 */
export function playSuccess() {
  tone(659.25, 0, 0.12, 'sine', 0.12);
  tone(987.77, 0.1, 0.22, 'sine', 0.1);
}

/** 
 * General operation error sound. 
 */
export function playError() {
  tone(320, 0, 0.14, 'square', 0.09);
  tone(240, 0.14, 0.2, 'square', 0.08);
}

/** 
 * Initializes or unlocks audio on first user touch / keypress. 
 */
export function unlockAudio() {
  audio();
}