import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Check } from '@/components/icons';
import { useWindowDimensions, View } from 'react-native';

import { useDawn } from '@/components/material/dawn';
import { SpatialCard } from '@/components/material/SpatialCard';
import { ArrowRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { readMinutes } from '@/data/content';
import { useLocalDb } from '@/data/local-db';
import { useT } from '@/i18n';
import { typo } from '@/lib/typo';
import { makeStyles } from '@/theme/scheme';
import { aurora } from '@/theme/tokens';

import { coverOf } from '../covers';
import { isStarted, minutesLeft } from '../reading';

type GuideCard = { slug: string; title: string; readTime: string };

/**
 * La lecture du moment : le guide de l'étape du jour, ou celui que tu as commencé. Le filet du bas est la vraie part
 * lue ; les autres guides de l'étape attendent dessous, en une ligne chacun.
 */
export function NowReading({ step, guides }: { step: string; guides: GuideCard[] }) {
  const t = useT();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const dawn = useDawn((s) => s.dawn);
  const read = useLocalDb((s) => s.readGuides);
  const at = useLocalDb((s) => s.readingAt);
  // Celui que tu as commencé, sinon le premier pas encore lu, sinon le premier (à relire).
  const main = guides.find((g) => isStarted(at[g.slug])) ?? guides.find((g) => !read.includes(g.slug)) ?? guides[0];
  if (!main) return null;
  const part = at[main.slug];
  const cover = coverOf(main.slug);
  const started = isStarted(part);
  const minutes = readMinutes(main.readTime);
  const rest = guides.filter((g) => g.slug !== main.slug);
  const open = (id: string) => router.push({ pathname: '/(app)/guide/[id]', params: { id } });
  return (
    <SpatialCard dawn={dawn} contentStyle={styles.card}>
      <PressableScale scaleTo={0.985} haptic="press" onPress={() => open(main.slug)} style={styles.main} accessibilityRole="button" accessibilityLabel={`${t('explorer.forStep')} : ${step}. ${main.title}`}>
        <Text variant="small" color="rgba(255,255,255,0.84)" numberOfLines={1}>
          {t('explorer.forStep')} · {step}
        </Text>
        <View style={styles.title}>
          <Text variant="title" color="#fff" numberOfLines={7} style={{ flex: 1 }}>
            {typo(main.title)}
          </Text>
          {cover ? <Image source={cover} style={[styles.cover, width < 390 && { width: 84, height: 100 }]} contentFit="cover" contentPosition="top" transition={200} accessible={false} /> : null}
        </View>
        <View style={styles.foot}>
          <Text variant="small" color="rgba(255,255,255,0.84)" style={{ flex: 1 }}>
            {started ? t('explorer.minutesLeft', { n: minutesLeft(minutes, part) }) : t('guide.minutes', { n: minutes })}
          </Text>
          <View style={styles.cta}>
            <Text variant="smallStrong" color="#0B2BB8">
              {started ? t('explorer.resume') : t('explorer.read')}
            </Text>
            <ArrowRight size={16} color="#0B2BB8" />
          </View>
        </View>
        {started ? (
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${Math.round(part * 100)}%` }]} />
          </View>
        ) : null}
      </PressableScale>
      {rest.map((g) => (
        <PressableScale key={g.slug} scaleTo={0.985} onPress={() => open(g.slug)} style={styles.rest} accessibilityRole="button" accessibilityLabel={read.includes(g.slug) ? `${g.title}, ${t('guide.read')}` : g.title}>
          <Text variant="smallStrong" color="#fff" numberOfLines={2} style={{ flex: 1 }}>
            {typo(g.title)}
          </Text>
          {read.includes(g.slug) ? <Check size={16} color={aurora.dawnSoft} strokeWidth={3} /> : <ArrowRight size={15} color="rgba(255,255,255,0.8)" />}
        </PressableScale>
      ))}
    </SpatialCard>
  );
}

const useStyles = makeStyles(() => ({
  card: { paddingBottom: 6 },
  main: { padding: 20, gap: 12 },
  title: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  cover: { width: 104, height: 124, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.12)' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 44, paddingHorizontal: 18, borderRadius: 22, backgroundColor: '#fff' },
  track: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  fill: { height: 3, borderRadius: 2, backgroundColor: aurora.dawn },
  rest: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingVertical: 10, marginHorizontal: 20, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.16)' },
}));
