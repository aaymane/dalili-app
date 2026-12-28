import { router } from 'expo-router';
import { Bookmark, CheckCircle2 } from 'lucide-react-native';
import { View } from 'react-native';

import { IconTile } from '@/components/ui/IconTile';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { readMinutes } from '@/data/content';
import { useLocalDb } from '@/data/local-db';
import { useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';

import { categoryLabel, categoryOf } from '../categories';
import { CATEGORY_ICON } from '../category-icons';

/** Un guide dans une liste : de quoi il parle, combien de temps il prend, s'il est lu, et le signet pour le garder. */
export function GuideRow({ g }: { g: { slug: string; title: string; category: string; readTime: string } }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const saved = useLocalDb((s) => s.savedGuides.includes(g.slug));
  const read = useLocalDb((s) => s.readGuides.includes(g.slug));
  const toggle = useLocalDb((s) => s.toggleSavedGuide);
  const cat = categoryOf(g.category);
  const look = CATEGORY_ICON[cat];
  return (
    <PressableScale scaleTo={0.985} onPress={() => router.push({ pathname: '/(app)/guide/[id]', params: { id: g.slug } })} style={styles.row} accessibilityRole="button">
      <IconTile icon={look.icon} tone={look.tone} size={44} radius={14} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="bodyStrong" numberOfLines={3}>
          {g.title}
        </Text>
        <View style={styles.meta}>
          <Text variant="caption" color={c.muted}>
            {categoryLabel(cat)} · {t('guide.minutes', { n: readMinutes(g.readTime) })}
          </Text>
          {read ? (
            <>
              <CheckCircle2 size={12} color={c.success} />
              <Text variant="caption" color={c.success}>
                {t('guide.read')}
              </Text>
            </>
          ) : null}
        </View>
      </View>
      <PressableScale onPress={() => toggle(g.slug)} haptic="select" style={styles.save} accessibilityLabel={saved ? t('guide.unsaveA11y') : t('guide.saveA11y')}>
        <Bookmark size={20} color={saved ? c.electric : c.muted} fill={saved ? c.electric : 'transparent'} />
      </PressableScale>
    </PressableScale>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingStart: 14, paddingEnd: 4, minHeight: 72 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  save: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
}));
