import { useMemo } from 'react';

import { effectiveArrival, useProfile } from '@/features/profile/store';
import type { Profile } from '@/features/profile/types';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth, monthShort } from '@/lib/date';
import { passportPaper } from '@/theme/tokens';

import { useJourney, useJourneyStore, type JourneyItem } from './store';

/** « 2 DÉC » : le jour du tampon, en capitales comme à la douane. */
const stampDay = (d: Date) => `${d.getDate()} ${monthShort(d)}`;

/** Où l'étudiant était ce jour-là : sa ville de départ avant l'arrivée, sa ville en France après. */
function cityOn(profile: Profile, at: Date) {
  const city = at < effectiveArrival(profile) ? profile.originCity : profile.destinationCity;
  return city ? city.toLocaleUpperCase() : null;
}

/** La ligne du bas d'un tampon : « CVEC · 2 DÉC · ALGER » (le sigle de l'étape seulement si on le donne). */
export function stampLine(profile: Profile, at: Date, tag?: string) {
  return [tag, stampDay(at), cityOn(profile, at)].filter(Boolean).join(' · ');
}

/** Un nombre stable par étape : chaque tampon garde son encre, sa forme et son angle d'un affichage à l'autre. */
function hash(key: string) {
  return [...key].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) >>> 0, 7);
}

export type PassportStamp = {
  key: string;
  label: string;
  line: string;
  a11y: string;
  ink: string;
  round: boolean;
  rotate: number;
  /** Petit décalage dans sa case, pour que la page ne ressemble pas à une grille. */
  jitter: [number, number];
};

/**
 * Les tampons du passeport, sur l'écran Profil : un par étape faite, avec son sigle (« VISA »,
 * « CAF »), la date à laquelle elle a été cochée et la ville où l'étudiant était. Les plus anciens d'abord :
 * le dernier tampon se pose par-dessus les autres. Sans date connue (étape déduite de l'onboarding,
 * cochée avant cette version), le tampon garde seulement la ville. Le jour J venu, le tampon d'entrée en France
 * (« ARRIVÉE · 14 DÉC · LYON », celui du tableau des arrivées) prend sa place à sa date.
 */
export function usePassport(): PassportStamp[] {
  const t = useT();
  const j = useJourney();
  const doneAt = useJourneyStore((s) => s.doneAt);
  const profile = useProfile((s) => s.profile);
  return useMemo(() => {
    const arrival = effectiveArrival(profile);
    const stamps = j.all
      .filter((it) => it.done)
      .map((it) => {
        const key = it.kind === 'official' ? it.step.id : it.custom.id;
        const label = (it.kind === 'official' ? (it.step.tags[0] ?? it.step.title) : it.custom.title).toLocaleUpperCase();
        const iso = doneAt[key];
        const at = iso ? new Date(iso) : null;
        const before = it.kind === 'official' ? it.step.phase === 'before' : it.date < arrival;
        const city = (before ? profile.originCity : profile.destinationCity)?.toLocaleUpperCase() ?? '';
        const h = hash(key);
        return {
          at: at?.getTime() ?? null,
          stamp: {
            key,
            label,
            line: at ? stampLine(profile, at) : city,
            a11y: at ? `${label}, ${formatDayMonth(at)}` : label,
            ink: passportPaper.inks[h % passportPaper.inks.length],
            round: h % 4 === 0,
            rotate: ((h >> 3) % 21) - 10,
            jitter: [((h >> 6) % 9) - 4, ((h >> 10) % 7) - 3] as [number, number],
          },
        };
      });
    if (profile.arrivalDate && daysFromToday(profile.arrivalDate) <= 0) {
      const label = t('arrival.stamp').toLocaleUpperCase();
      stamps.push({
        at: arrival.getTime(),
        stamp: { key: 'arrival', label, line: stampLine(profile, arrival), a11y: `${label}, ${formatDayMonth(arrival)}`, ink: passportPaper.inks[0], round: true, rotate: -6, jitter: [0, 0] },
      });
    }
    // Sans date d'abord (dans l'ordre du parcours), puis du plus ancien au plus récent.
    stamps.sort((a, b) => (a.at === b.at ? 0 : a.at === null ? -1 : b.at === null ? 1 : a.at - b.at));
    return stamps.map((s) => s.stamp);
  }, [j.all, doneAt, profile, t]);
}

export type PassportSlot = {
  key: string;
  /** L'étape à ouvrir quand on touche la case ; absente pour une tâche perso ou le tampon d'arrivée. */
  stepId?: string;
  label: string;
  stamp: PassportStamp | null;
  /** Le prochain tampon à gagner. */
  next: boolean;
};

/** Toutes les cases du passeport : chaque étape a la sienne dès le premier jour, tamponnée ou en pointillés. */
export function usePassportSlots(): PassportSlot[] {
  const { all, current } = useJourney();
  const stamps = usePassport();
  const next = current?.step.id ?? null;
  return useMemo(() => slotsOf(all, stamps, next), [all, stamps, next]);
}

export function slotsOf(all: JourneyItem[], stamps: PassportStamp[], currentId: string | null): PassportSlot[] {
  const by = new Map(stamps.map((s) => [s.key, s]));
  const steps = all.flatMap((it) =>
    it.kind === 'official' ? [{ key: it.step.id, stepId: it.step.id, label: (it.step.tags[0] ?? it.step.title).toLocaleUpperCase(), stamp: by.get(it.step.id) ?? null, next: it.step.id === currentId }] : [],
  );
  // Tes tâches perso faites et l'arrivée viennent après : elles n'ont pas de case réservée.
  const known = new Set(steps.map((s) => s.key));
  return [...steps, ...stamps.filter((s) => !known.has(s.key)).map((s) => ({ key: s.key, label: s.label, stamp: s, next: false }))];
}
