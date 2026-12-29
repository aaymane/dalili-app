import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';

import { useScrollY } from '@/components/motion/scroll';
import { IconTile } from '@/components/ui/IconTile';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { readMinutes } from '@/data/content';
import { useT } from '@/i18n';
import { typo } from '@/lib/typo';
import { studentNight } from '@/theme/tokens';

import { categoryOf } from '../categories';
import { CATEGORY_ICON } from '../category-icons';
import { coverOf } from '../covers';

/** Le petit portrait d'un guide dans une liste. Un guide trop récent pour avoir son image garde l'icône de sa catégorie. */
export function GuideThumb({ slug, category }: { slug: string; category: string }) {
  const cover = coverOf(slug);
  const look = CATEGORY_ICON[categoryOf(category)];
  if (!cover) return <IconTile icon={look.icon} tone={look.tone} size={64} radius={18} />;
  return <Image source={cover} style={styles.thumb} contentFit="cover" contentPosition="top" transition={160} accessible={false} />;
}

/** Une affiche : l'image du guide, son titre écrit par l'app (lisible, et traduisible un jour). */
export function GuidePoster({ g }: { g: { slug: string; title: string; readTime: string } }) {
  const t = useT();
  const cover = coverOf(g.slug);
  return (
    <PressableScale scaleTo={0.97} onPress={() => router.push({ pathname: '/(app)/guide/[id]', params: { id: g.slug } })} style={styles.poster} accessibilityRole="button" accessibilityLabel={`${g.title}, ${t('guide.minutes', { n: readMinutes(g.readTime) })}`}>
      {cover ? <Image source={cover} style={styles.posterImage} contentFit="cover" contentPosition="top" transition={200} accessible={false} /> : null}
      <LinearGradient colors={['rgba(4,10,38,0)', 'rgba(6,18,66,0.86)', '#081A5C']} locations={[0.28, 0.62, 0.86]} style={StyleSheet.absoluteFill} />
      <View style={styles.posterText}>
        <Text variant="bodyStrong" color="#fff" numberOfLines={4}>
          {typo(g.title)}
        </Text>
        <Text variant="caption" color="rgba(255,255,255,0.84)">
          {t('guide.minutes', { n: readMinutes(g.readTime) })}
        </Text>
      </View>
    </PressableScale>
  );
}

/** En tête du guide ouvert : la même image, en grand, qui se fond dans la nuit et recule quand tu lis. */
export function GuideHeroImage({ slug }: { slug: string }) {
  const cover = coverOf(slug);
  const { width } = useWindowDimensions();
  const y = useScrollY();
  const h = Math.min(width, 520) * 1.12;
  const back = useAnimatedStyle(() => {
    const s = y?.get() ?? 0;
    return { opacity: 1 - Math.min(0.75, Math.max(0, s / 420)), transform: [{ translateY: -Math.max(0, s) * 0.28 }, { scale: 1 + Math.max(0, -s) / 500 }] };
  });
  if (!cover) return null;
  return (
    <Animated.View style={[{ position: 'absolute', top: 0, left: 0, right: 0, height: h + 160, backgroundColor: studentNight[1] }, back]} pointerEvents="none">
      <Image source={cover} style={{ height: h }} contentFit="cover" contentPosition="top" transition={220} accessible={false} />
      <LinearGradient colors={['rgba(3,7,22,0.42)', 'rgba(3,7,22,0)', 'rgba(6,16,58,0.72)', studentNight[1]]} locations={[0, 0.24, 0.66, 0.94]} style={{ position: 'absolute', top: 0, left: 0, right: 0, height: h }} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  thumb: { width: 64, height: 76, borderRadius: 18, backgroundColor: studentNight[1] },
  poster: { width: 176, height: 248, borderRadius: 26, overflow: 'hidden', backgroundColor: studentNight[1] },
  posterImage: { position: 'absolute', top: 0, left: 0, right: 0, height: 197 },
  posterText: { flex: 1, justifyContent: 'flex-end', padding: 14, gap: 6 },
});
