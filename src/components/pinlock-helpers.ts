import { unlockAudio } from '../lib/sound';

export const CAMPUS = {
  campusName: 'Federal Islamic School Campus',
  subTitle: 'Talented Coaching Academy (TCA)',
  address: 'Federal Islamic School, Near Niazi Adda, Old Haji Camp, Peshawar',
  helpline: '0342 9132294',
  whatsapp: '0342 9132294',
  email: 'admin@tca.edu.pk',
  shift: {
    label: '02:00 PM – 08:00 PM',
    operatingDays: 'Monday to Saturday',
    sunday: 'Closed (Weekly Holiday)',
    startHour: 14,
    endHour: 20
  }
};

/**
 * Validates whether the provided token is exactly 6 numeric digits
 */
export function isValidPin(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

/**
 * Attempts to resume/unlock the Web Audio API context upon user interaction 
 * so that turnstile entry chimes and alarm buzzers can play automatically.
 */
export function unlockAudioIfPossible(): void {
  try {
    unlockAudio();
  } catch (err) {
    console.debug('Audio context initialization deferred until user gesture.');
  }
}