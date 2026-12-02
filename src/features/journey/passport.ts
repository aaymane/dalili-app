import { useMemo } from 'react';

import { effectiveArrival, useProfile } from '@/features/profile/store';
import type { Profile } from '@/features/profile/types';
import { formatDayMonth, monthShort } from '@/lib/date';
import { stampInks } from '@/theme/tokens';

import { useJourney, useJourneyStore } from './store';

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
 * Les tampons du passeport, au dos de la carte du Profil : un par étape faite, avec son sigle (« VISA »,
 * « CAF »), la date à laquelle elle a été cochée et la ville où l'étudiant était. Les plus anciens d'abord :
 * le dernier tampon se pose par-dessus les autres. Sans date connue (étape déduite de l'onboarding,
 * cochée avant cette version), le tampon garde seulement la ville.
 */
export function usePassport(): PassportStamp[] {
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
            ink: stampInks[h % stampInks.length],
            round: h % 4 === 0,
            rotate: ((h >> 3) % 21) - 10,
            jitter: [((h >> 6) % 9) - 4, ((h >> 10) % 7) - 3] as [number, number],
          },
        };
      });
    // Sans date d'abord (dans l'ordre du parcours), puis du plus ancien au plus récent.
    stamps.sort((a, b) => (a.at === b.at ? 0 : a.at === null ? -1 : b.at === null ? 1 : a.at - b.at));
    return stamps.map((s) => s.stamp);
  }, [j.all, doneAt, profile]);
}
