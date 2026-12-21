import { makeMutable, useAnimatedReaction, withTiming, type SharedValue } from 'react-native-reanimated';

import { EASE_OUT } from '@/theme/motion';

/** 0 = barre d'onglets au repos, 1 = tassée (on lit : elle se fait plus petite). Partagé entre les écrans et la barre. */
export const barCompact = makeMutable(0);

/** Relie un défilement à la barre : vers le bas elle se tasse, au moindre retour vers le haut elle revient. */
export function useBarFollowsScroll(scrollY: SharedValue<number>, enabled: boolean) {
  useAnimatedReaction(
    () => scrollY.get(),
    (y, prev) => {
      if (!enabled || prev === null) return;
      const d = y - prev;
      if (Math.abs(d) < 2 || Math.abs(d) > 200) return;
      const to = d > 0 && y > 48 ? 1 : 0;
      if (to === 1 && barCompact.get() === 0) barCompact.set(withTiming(1, { duration: 260, easing: EASE_OUT }));
      if (to === 0 && barCompact.get() === 1) barCompact.set(withTiming(0, { duration: 260, easing: EASE_OUT }));
    },
  );
}

/** Dev uniquement : position de défilement demandée par la route /dev-defile. */
export const devScroll = makeMutable(-1);
