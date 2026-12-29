import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { Check } from '@/components/icons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { EASE_OUT, pop } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

import type { Step } from '../steps';

/** Le trait entre deux gestes : il se remplit quand le geste du dessus est coché, et se vide si on le décoche. */
function Rail({ filled }: { filled: boolean }) {
  const styles = useStyles();
  const reduce = useReducedMotion();
  const k = useSharedValue(filled ? 1 : 0);
  useEffect(() => {
    k.set(reduce ? (filled ? 1 : 0) : withTiming(filled ? 1 : 0, { duration: 320, easing: EASE_OUT }));
  }, [filled, reduce, k]);
  const fill = useAnimatedStyle(() => ({ transform: [{ scaleY: k.get() }] }));
  return (
    <View style={styles.rail}>
      <Animated.View style={[StyleSheet.absoluteFill, styles.fill, fill]} />
    </View>
  );
}

/**
 * « Comment faire » : les gestes de la démarche, à cocher un par un. On s'arrête, on revient demain, on reprend au
 * bon endroit. Une étape validée les montre tous cochés.
 */
export function HowTo({ items, ticks, done, onTick }: { items: Step['howTo']; ticks: number[]; done: boolean; onTick: (i: number) => void }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const isOn = (i: number) => done || ticks.includes(i);
  const count = items.filter((_, i) => isOn(i)).length;
  const next = items.findIndex((_, i) => !isOn(i));
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.head}>
        <Text variant="h3" accessibilityRole="header" style={{ flex: 1 }}>
          {t('step.how')}
        </Text>
        <Text variant="smallStrong" color={next < 0 ? c.success : c.electric}>
          {t('step.howCount', { done: count, total: items.length })}
        </Text>
      </View>
      {done ? null : (
        <Text variant="small" color={next < 0 ? c.success : c.muted} accessibilityLiveRegion="polite">
          {t(next < 0 ? 'step.howAll' : 'step.howHint')}
        </Text>
      )}
      <View style={styles.list}>
        {items.map((h, i) => {
          const on = isOn(i);
          const last = i === items.length - 1;
          const body = (
            <>
              <View style={styles.side}>
                <View style={[styles.dot, on ? { backgroundColor: c.electric, borderColor: c.electric } : i === next ? { borderColor: c.electric, backgroundColor: c.electricSoft } : null]}>
                  {on ? (
                    <Animated.View entering={pop()}>
                      <Check size={16} color={c.onAccent} strokeWidth={3} />
                    </Animated.View>
                  ) : (
                    <Text variant="smallStrong" color={i === next ? c.electric : c.muted}>
                      {i + 1}
                    </Text>
                  )}
                </View>
                {last ? null : <Rail filled={on} />}
              </View>
              <View style={[styles.words, last && { paddingBottom: 2 }]}>
                <Text variant="bodyStrong" color={on ? c.subtle : c.navy}>
                  {h.title}
                </Text>
                <Text variant="small" color={on ? c.muted : c.subtle}>
                  {h.detail}
                </Text>
              </View>
            </>
          );
          // Une étape validée se relit : ses gestes ne se touchent plus, mais gardent leur pleine lisibilité.
          if (done)
            return (
              <View key={h.title} style={styles.row} accessible accessibilityLabel={`${h.title}. ${h.detail}`}>
                {body}
              </View>
            );
          return (
            <PressableScale
              key={h.title}
              scaleTo={0.985}
              haptic={on ? 'tap' : 'select'}
              onPress={() => onTick(i)}
              style={styles.row}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${h.title}. ${h.detail}`}>
              {body}
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ c }) => ({
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 12 },
  list: { marginTop: 4, padding: 16, borderRadius: radius.xl, backgroundColor: c.fill },
  row: { flexDirection: 'row', gap: 14, minHeight: 44 },
  side: { alignItems: 'center', width: 30 },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' },
  rail: { flex: 1, width: 2, minHeight: 12, marginVertical: 4, borderRadius: 1, backgroundColor: c.lineStrong, overflow: 'hidden' },
  fill: { backgroundColor: c.electric, transformOrigin: 'top' },
  words: { flex: 1, gap: 2, paddingTop: 3, paddingBottom: 20 },
}));
