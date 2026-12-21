import { BookOpen, Lock, SendHorizontal, Sparkles, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { interpolate, ReduceMotion, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { PressableScale } from '@/components/ui/PressableScale';
import { haptics } from '@/lib/haptics';
import { EASE_SHEET, pop, rise } from '@/theme/motion';
import { motion } from '@/theme/tokens';

import { useLabContext } from '../store';
import { askItems, topicLabel, type AskItem, type AskTopic } from './ask';
import { LText } from './LText';

export type AskTheme = {
  scrim: string;
  sheet: string;
  ink: string;
  sub: string;
  line: string;
  accent: string;
  onAccent: string;
  chip: string;
  bubble: string;
  bubbleInk: string;
  answer: string;
  title: string;
  body: string;
  bodySemi: string;
  radius: number;
  /** Élément de tête propre à la direction (goutte, tampon, comptoir…). */
  badge?: React.ReactNode;
};

type Props = { topic: AskTopic; onClose: () => void; theme: AskTheme };

/**
 * La feuille Dalili IA du labo : ouverte depuis un élément précis de l'accueil, elle sait de quoi on parle et
 * propose des questions liées. Montée sur la courbe des feuilles iOS, fermeture au glisser (le doigt garde sa vitesse).
 * Montée quand le sujet existe ; la fermeture anime puis appelle `onClose`.
 */
export function AskSheet({ topic, onClose, theme }: Props) {
  const { s, t, rtl } = useLabContext();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [picked, setPicked] = useState<AskItem | null>(null);
  const items = askItems(topic, s, t);
  const H = Math.min(height * 0.74, 640);

  const open = useSharedValue(0);
  const drag = useSharedValue(0);
  useEffect(() => {
    open.set(withTiming(1, { duration: 440, easing: EASE_SHEET, reduceMotion: ReduceMotion.System }));
  }, [open]);

  const close = () => {
    open.set(withTiming(0, { duration: 260, easing: EASE_SHEET, reduceMotion: ReduceMotion.System }, (done) => {
      if (done) scheduleOnRN(onClose);
    }));
  };

  const pan = Gesture.Pan()
    .activeOffsetY(8)
    .onChange((e) => drag.set(Math.max(0, drag.get() + e.changeY)))
    .onEnd((e) => {
      if (drag.get() > H * 0.3 || e.velocityY > 900) {
        open.set(withTiming(0, { duration: 220, easing: EASE_SHEET }, (done) => {
          if (done) scheduleOnRN(onClose);
        }));
      } else {
        drag.set(withSpring(0, { ...motion.springFirm, velocity: e.velocityY }));
      }
    });

  const scrim = useAnimatedStyle(() => ({ opacity: open.get() * (1 - Math.min(drag.get() / H, 1) * 0.6) }));
  const sheet = useAnimatedStyle(() => ({ transform: [{ translateY: interpolate(open.get(), [0, 1], [H + 40, 0]) + drag.get() }] }));

  const pick = (item: AskItem) => {
    haptics.select();
    setPicked(item);
  };

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }, scrim]}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityRole="button" accessibilityLabel={t('close')} />
      </Animated.View>
      <Animated.View
        accessibilityViewIsModal
        style={[styles.sheet, { height: H + insets.bottom, paddingBottom: insets.bottom + 12, backgroundColor: theme.sheet, borderTopLeftRadius: theme.radius, borderTopRightRadius: theme.radius }, sheet]}>
        <GestureDetector gesture={pan}>
          <View style={styles.head}>
            <View style={[styles.grab, { backgroundColor: theme.line }]} />
            <View style={styles.row}>
              {theme.badge ?? (
                <View style={[styles.badge, { backgroundColor: theme.accent }]}>
                  <Sparkles size={16} color={theme.onAccent} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <LText font={theme.title} size={20} lh={25} color={theme.ink}>
                  {t('ask')}
                </LText>
                <LText font={theme.body} size={13} lh={18} color={theme.sub} numberOfLines={1}>
                  {t('askAbout', { topic: topicLabel(topic, s) })}
                </LText>
              </View>
              <PressableScale onPress={close} style={[styles.close, { backgroundColor: theme.chip }]} accessibilityLabel={t('close')} hitSlop={8}>
                <X size={18} color={theme.ink} />
              </PressableScale>
            </View>
          </View>
        </GestureDetector>

        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16, gap: 10 }}>
          {picked ? (
            <>
              <Animated.View entering={rise(0)} style={[styles.bubble, { backgroundColor: theme.bubble }]}>
                <LText font={theme.bodySemi} size={15} lh={21} color={theme.bubbleInk}>
                  {picked.q}
                </LText>
              </Animated.View>
              <Animated.View entering={pop(220)} style={[styles.answer, { backgroundColor: theme.answer, borderColor: theme.line }]}>
                <Answer item={picked} theme={theme} />
              </Animated.View>
            </>
          ) : null}
          {items
            .filter((i) => i.id !== picked?.id)
            .map((item, i) => (
              <Animated.View key={item.id} entering={rise(80 + i * 50)}>
                <PressableScale onPress={() => pick(item)} haptic={false} style={[styles.suggest, { borderColor: theme.line, backgroundColor: theme.chip }]}>
                  <LText font={theme.bodySemi} size={15} lh={21} color={theme.ink} style={{ flex: 1 }}>
                    {item.q}
                  </LText>
                </PressableScale>
              </Animated.View>
            ))}
        </ScrollView>

        <View style={[styles.input, { borderColor: theme.line, backgroundColor: theme.chip }]}>
          <LText font={theme.body} size={15} color={theme.sub} style={{ flex: 1 }}>
            {t('askPlaceholder')}
          </LText>
          <View style={[styles.send, { backgroundColor: theme.line }]} accessibilityLabel={t('aiOffShort')}>
            <SendHorizontal size={16} color={theme.sub} style={rtl ? { transform: [{ scaleX: -1 }] } : undefined} />
          </View>
        </View>
        <View style={styles.off}>
          <Lock size={11} color={theme.sub} />
          <LText font={theme.body} size={11.5} color={theme.sub}>
            {t('aiOffShort')}
          </LText>
        </View>
      </Animated.View>
    </View>
  );
}

function Answer({ item, theme }: { item: AskItem; theme: AskTheme }) {
  const { t } = useLabContext();
  const a = item.answer;
  if (a.kind === 'term') {
    return (
      <View style={{ gap: 8 }}>
        <LText font={theme.title} size={17} lh={22} color={theme.ink}>
          {a.term.term}
          {a.term.full ? ` · ${a.term.full}` : ''}
        </LText>
        <LText font={theme.body} size={15} lh={22} color={theme.ink}>
          {a.term.simple}
        </LText>
        {a.term.example ? (
          <LText font={theme.body} size={14} lh={20} color={theme.sub}>
            {a.term.example}
          </LText>
        ) : null}
        <Source label={t('fromGlossary')} theme={theme} />
      </View>
    );
  }
  if (a.kind === 'step') {
    return (
      <View style={{ gap: 8 }}>
        <LText font={theme.title} size={17} lh={22} color={theme.ink}>
          {a.step.step.title}
        </LText>
        <LText font={theme.body} size={15} lh={22} color={theme.ink}>
          {a.step.step.oneLiner}
        </LText>
        <LText font={theme.bodySemi} size={14} lh={20} color={theme.sub}>
          {a.step.step.why}
        </LText>
        <Source label={t('fromJourney')} theme={theme} />
      </View>
    );
  }
  return (
    <View style={{ gap: 8, flexDirection: 'row', alignItems: 'flex-start' }}>
      <Lock size={16} color={theme.sub} style={{ marginTop: 3 }} />
      <LText font={theme.body} size={14.5} lh={21} color={theme.sub} style={{ flex: 1 }}>
        {t('aiOff')}
      </LText>
    </View>
  );
}

function Source({ label, theme }: { label: string; theme: AskTheme }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <BookOpen size={13} color={theme.accent} />
      <LText font={theme.bodySemi} size={12} color={theme.accent}>
        {label}
      </LText>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, overflow: 'hidden' },
  head: { paddingTop: 8, paddingHorizontal: 20, paddingBottom: 14 },
  grab: { alignSelf: 'center', width: 38, height: 5, borderRadius: 3, marginBottom: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  close: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  bubble: { alignSelf: 'flex-end', maxWidth: '86%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18, borderBottomEndRadius: 6 },
  answer: { padding: 16, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth },
  suggest: { minHeight: 48, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center' },
  input: { marginHorizontal: 20, minHeight: 50, borderRadius: 25, borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', paddingLeft: 18, paddingRight: 6 },
  send: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  off: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'center', marginTop: 8 },
});
