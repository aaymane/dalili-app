import { DAY_MS, startOfDay } from '@/lib/date';

import type { VaultDoc } from './store';

/** Sous 3 mois, un papier « expire bientôt » : c'est le moment du premier rappel. */
export const SOON_DAYS = 90;

/** « 2027-03-12 » → le 12 mars 2027 à minuit, heure du téléphone (jamais décalé d'un jour par le fuseau). */
export function fromISODate(iso: string): Date | null {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

export type Expiry = {
  /** Jours restants jusqu'à la date d'expiration (0 = aujourd'hui, négatif = déjà expiré). */
  days: number;
  status: 'expired' | 'soon' | 'ok';
};

/** Où en est un papier : expiré, bientôt (moins de 3 mois) ou tranquille ; rien s'il n'a pas de date. */
export function expiryOf(doc: Pick<VaultDoc, 'expiresOn'>, now = new Date()): Expiry | null {
  const date = doc.expiresOn ? fromISODate(doc.expiresOn) : null;
  if (!date) return null;
  const days = Math.round((startOfDay(date).getTime() - startOfDay(now).getTime()) / DAY_MS);
  return { days, status: days < 0 ? 'expired' : days <= SOON_DAYS ? 'soon' : 'ok' };
}

/** Les papiers qui demandent de l'attention (expirés ou bientôt), le plus urgent d'abord. */
export function needingAttention(docs: VaultDoc[], now = new Date()) {
  return docs
    .map((doc) => ({ doc, expiry: expiryOf(doc, now) }))
    .filter((x): x is { doc: VaultDoc; expiry: Expiry } => !!x.expiry && x.expiry.status !== 'ok')
    .sort((a, b) => a.expiry.days - b.expiry.days);
}
