import { currentLanguage, t } from '@/i18n';
import { formatDayMonth, formatFullDate } from '@/lib/date';

import type { Category } from './categories';
import { expiryOf } from './expiry';
import type { VaultDoc } from './store';

/** « 240 Ko », « 1,8 Mo » (« 1.8 MB » en anglais). */
export function sizeLabel(bytes: number) {
  if (bytes < 1024 * 1024) return t('vault.kb', { n: Math.max(1, Math.round(bytes / 1024)) });
  const mb = (bytes / 1024 / 1024).toFixed(1);
  return t('vault.mb', { n: currentLanguage() === 'en' ? mb : mb.replace('.', ',') });
}

export const categoryName = (c: Category) => t(`vault.categories.${c}`);

/** « PDF · 1,2 Mo · 3 novembre ». */
export const docMeta = (d: VaultDoc) =>
  t('vault.meta', { type: d.type === 'application/pdf' ? t('vault.pdf') : t('vault.photo'), size: sizeLabel(d.size), date: formatDayMonth(d.createdAt) });

/** La ligne « Date d'expiration » de la fiche : « 12 mars 2027 · dans 101 jours », « Expiré le … », ou l'invitation. */
export function expiryLabel(d: VaultDoc) {
  const e = expiryOf(d);
  if (!e || !d.expiresOn) return t('vault.expiryNone');
  const date = formatFullDate(d.expiresOn);
  if (e.status === 'expired') return t('vault.expiredOn', { date });
  if (e.days === 0) return t('vault.expiresToday', { date });
  // Loin devant, un nombre de jours ne dit rien : « dans 8 mois », « dans 2 ans ».
  if (e.days >= 700) return `${date} · ${t('dates.inYears', { count: Math.round(e.days / 365) })}`;
  if (e.days >= 180) return `${date} · ${t('dates.inMonths', { count: Math.round(e.days / 30.4) })}`;
  return t('vault.expiresIn', { date, count: e.days });
}

/** Le badge d'un papier qui demande de l'attention (« Expire dans 20 jours », « Expiré »), sinon rien. */
export function expiryBadge(d: VaultDoc) {
  const e = expiryOf(d);
  if (!e || e.status === 'ok') return null;
  if (e.status === 'expired') return { label: t('vault.expiredBadge'), tone: 'danger' as const };
  return { label: e.days === 0 ? t('vault.todayBadge') : t('vault.soonBadge', { count: e.days }), tone: 'warning' as const };
}
