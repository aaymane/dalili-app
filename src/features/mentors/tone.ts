import { palette } from '@/theme/tokens';

const TONES = [palette.electricLight, '#0E8C86', palette.mentor, '#D9622B', '#3F5BD8'];
/** Sans photo, chacun garde toujours la même couleur : on reconnaît quelqu'un avant de lire son nom. */
export const avatarTone = (name: string) => TONES[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % TONES.length];
