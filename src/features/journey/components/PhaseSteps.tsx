import { Check, ChevronDown } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated, { FadeIn, ReduceMotion, useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { EASE_OUT } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { motion } from '@/theme/tokens';

import type { JourneyItem } from '../store';
import { StepRow } from './StepRow';

export const keyOf = (it: JourneyItem) => (it.kind === 'official' ? it.step.id : it.custom.id);

/**
 * Les étapes d'une phase, ce qui reste à faire d'abord : avant, les étapes faites (en gris) occupaient l'écran et
 * l'étape en retard passait sous la ligne de flottaison. Les étapes faites se replient en une ligne « 9 étapes
 * faites », qu'on ouvre d'un toucher. Une étape cochée pendant qu'on regarde reste à sa place jusqu'au prochain
 * affichage : on voit la coche se poser, et la ligne ne s'enfuit pas sous le doigt.
 */
export function PhaseSteps({ items }: { items: JourneyItem[] }) {
  const [pinned] = useState(() => new Set(items.filter((i) => !i.done).map(keyOf)));
  const [open, setOpen] = useState(false);
  const top = items.filter((i) => !i.done || pinned.has(keyOf(i)));
  const folded = items.filter((i) => i.done && !pinned.has(keyOf(i)));

  return (
    <ListGroup>
      {top.map((it) => (
        <StepRow key={keyOf(it)} item={it} />
      ))}
      {folded.length ? <DoneFold key="fold" count={folded.length} open={open} onToggle={() => setOpen((o) => !o)} /> : null}
      {open
        ? folded.map((it) => (
            <Animated.View key={keyOf(it)} entering={FadeIn.duration(motion.base).reduceMotion(ReduceMotion.System)}>
              <StepRow item={it} />
            </Animated.View>
          ))
        : null}
    </ListGroup>
  );
}

/** La ligne repliée : une petite pile de coches (les étapes derrière toi), le nombre, et « Voir » / « Masquer ». */
function DoneFold({ count, open, onToggle }: { count: number; open: boolean; onToggle: () => void }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const label = t('journey.doneFold', { count });
  const chevron = useAnimatedStyle(() => ({
    transform: [{ rotate: withTiming(open ? '180deg' : '0deg', { duration: motion.base, easing: EASE_OUT, reduceMotion: ReduceMotion.System }) }],
  }));

  return (
    <PressableScale
      scaleTo={0.985}
      haptic="select"
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityState={{ expanded: open }}
      accessibilityLabel={`${label}, ${open ? t('journey.doneHide') : t('journey.doneShow')}`}
      style={styles.row}>
      <View style={styles.stack}>
        {Array.from({ length: Math.min(count, 3) }, (_, i) => (
          <View key={i} style={[styles.coin, i > 0 && styles.overlap, { zIndex: 3 - i }]}>
            <Check size={11} color={c.white} strokeWidth={3.4} />
          </View>
        ))}
      </View>
      <Text variant="smallStrong" color={c.muted} style={{ flex: 1 }}>
        {label}
      </Text>
      <Text variant="caption" color={c.electric}>
        {open ? t('journey.doneHide') : t('journey.doneShow')}
      </Text>
      <Animated.View style={chevron}>
        <ChevronDown size={16} color={c.electric} />
      </Animated.View>
    </PressableScale>
  );
}

const useStyles = makeStyles(({ c }) => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, paddingHorizontal: 14, minHeight: 56 },
  stack: { flexDirection: 'row', minWidth: 26 },
  coin: { width: 22, height: 22, borderRadius: 11, backgroundColor: c.success, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: c.card },
  overlap: { marginStart: -9 },
}));
