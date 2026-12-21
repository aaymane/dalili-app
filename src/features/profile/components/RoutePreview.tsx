import { useEffect } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useReducedMotion, withTiming } from 'react-native-reanimated';

import { Globe, placeFor, startOf, useGlobeView } from '@/components/brand/Globe';
import { ArrowRight } from '@/components/ui/DirIcons';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { EASE_IN_OUT } from '@/theme/motion';
import { aurora, radius } from '@/theme/tokens';

const HOME = { lon: 1, lat: 40.5 };

/** Le trajet qui se trace vers la ville choisie : la réponse prend forme tout de suite. */
export function RoutePreview({ country, from, to }: { country?: string | null; from?: string | null; to?: string | null }) {
  const t = useT();
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const w = Math.min(width, 560) - 40;
  const view = useGlobeView({ ...HOME, draw: 0 });
  useEffect(() => {
    view.draw.set(0);
    view.draw.set(reduce ? 1 : withTiming(1, { duration: 900, easing: EASE_IN_OUT }));
  }, [to, reduce, view.draw]);
  return (
    <View style={styles.box}>
      <Globe width={w} height={168} radius={w * 0.95} cy={96} view={view} home={HOME} routes={to ? [{ from: startOf(country, from), to: placeFor(to, 'Paris') }] : []} />
      <View style={styles.names} pointerEvents="none">
        <Text variant="smallStrong" color="#fff">
          {from || t('home.fromHome')}
        </Text>
        <ArrowRight size={14} color={aurora.dawn} />
        <Text variant="smallStrong" color="#fff">
          {to || t('home.toFrance')}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: radius.xl, overflow: 'hidden', backgroundColor: aurora.abyss },
  names: { position: 'absolute', start: 12, bottom: 12, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: 'rgba(4,8,23,0.72)' },
});
