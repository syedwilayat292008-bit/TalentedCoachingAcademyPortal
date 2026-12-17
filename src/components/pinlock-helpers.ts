import { unlockAudio } from '../lib/sound';

export const CAMPUS = {
  shift: { label: '02:00 PM – 08:00 PM' },
  campusName: 'Federal Islamic School Campus',
  helpline: '0342 9132294',
};

export function unlockAudioIfPossible(): void {
  unlockAudio();
}
