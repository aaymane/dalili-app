import { Check } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeOut,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptics } from '@/lib/haptics';

import { LOCALES, shortDate } from '../copy';
import type { LabStep, Scenario } from '../scenario';
import { LText } from '../shared/LText';
import { useLabContext } from '../store';
import { B, sys } from './theme';

const DISTORT = 4.2;
const LENS = 64;
const TRACK_H = 92;

/**
 * Loupe « fisheye » (Sarkar & Brown) : autour de la lentille, le temps s'étire ; loin d'elle il se tasse, et les deux
 * bouts de la frise ne bougent jamais. `u` et `l` sont des positions de 0 à 1.
 */
function fisheye(u: number, l: number) {
  'worklet';
  const d = u - l;
  const span = d >= 0 ? 1 - l : l;
  if (span <= 0) return u;
  const nd = Math.abs(d) / span;
  const g = ((DISTORT + 1) * nd) / (DISTORT * nd + 1);
  return l + Math.sign(d) * g * span;
}
/** Grossissement local (dérivée du fisheye), pour la taille des points et l'apparition des mois. */
function magnify(u: number, l: number) {
  'worklet';
  const d = u - l;
  const span = d >= 0 ? 1 - l : l;
  if (span <= 0) return 1;
  const nd = Math.abs(d) / span;
  return (DISTORT + 1) / ((DISTORT * nd + 1) * (DISTORT * nd + 1));
}

/**
 * La visualisation du parcours de la direction B : 23 étapes sur une frise de 22 mois, trop serrée pour être lue…
 * sauf sous la lentille. Le doigt la fait glisser (thread de l'interface) ; les points s'écartent et grossissent sous
 * elle, les mois apparaissent, un déclic à chaque étape franchie ; lâchée, elle s'aimante sur l'étape la plus proche.
 * Au-dessus, la fiche de l'étape visée change sans flash (fondu croisé, hauteur fixe).
 */
export function TimeLens({ s, focus, onFocus }: { s: Scenario; focus: number; onFocus: (i: number) => void }) {
  const { t, lang, rtl } = useLabContext();
  const [tw, setTw] = useState(0);
  const width = useSharedValue(1);
  const dir = rtl ? -1 : 1;

  const { base, todayU, months } = useMemo(() => {
    const min = s.all[0].date.getTime();
    const max = s.all[s.all.length - 1].date.getTime();
    const u = (d: Date) => (d.getTime() - min) / (max - min);
    const ms: { u: number; label: string; jan: boolean }[] = [];
    const d = new Date(s.all[0].date.getFullYear(), s.all[0].date.getMonth() + 1, 1);
    while (d.getTime() < max) {
      ms.push({ u: u(d), label: d.toLocaleDateString(LOCALES[lang], { month: 'short' }), jan: d.getMonth() === 0 });
      d.setMonth(d.getMonth() + 1);
    }
    return { base: s.all.map((it) => u(it.date)), todayU: u(s.today), months: ms };
  }, [s.all, s.today, lang]);

  const L = useSharedValue(base[focus] ?? 0.5);
  const nearest = (l: number) => {
    'worklet';
    let best = 0;
    for (let i = 1; i < base.length; i++) if (Math.abs(base[i] - l) < Math.abs(base[best] - l)) best = i;
    return best;
  };

  useAnimatedReaction(
    () => nearest(L.get()),
    (i, prev) => {
      if (prev != null && i !== prev) {
        scheduleOnRN(onFocus, i);
        scheduleOnRN(haptics.select);
      }
    },
  );

  const pan = Gesture.Pan()
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    .onChange((e) => {
      L.set(Math.min(1, Math.max(0, L.get() + (dir * e.changeX) / width.get())));
    })
    .onEnd((e) => {
      const i = nearest(L.get() + (dir * e.velocityX * 0.08) / width.get());
      L.set(withSpring(base[i], { damping: 22, stiffness: 200, velocity: (dir * e.velocityX) / width.get() }));
    });

  const x = (u: number) => {
    'worklet';
    const v = u * width.get();
    return rtl ? width.get() - v : v;
  };
  // `width` est lu ici directement : sinon le style ne se recalcule pas quand la frise reçoit sa largeur.
  const lens = useAnimatedStyle(() => ({ transform: [{ translateX: (width.get() > 1 ? x(L.get()) : 0) - LENS / 2 }] }));
  const today = useAnimatedStyle(() => ({ transform: [{ translateX: (width.get() > 1 ? x(fisheye(todayU, L.get())) : 0) - 1 }] }));

  const item = s.all[focus];
  return (
    <View>
      {/* La fiche de l'étape visée : hauteur fixe, fondu croisé, jamais de saut. */}
      <View style={styles.readout}>
        <Animated.View
          key={item.step.id}
          entering={FadeIn.duration(220).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(120).reduceMotion(ReduceMotion.System)}
          style={StyleSheet.absoluteFill}>
          <Readout item={item} s={s} />
        </Animated.View>
      </View>

      <GestureDetector gesture={pan}>
        <View
          style={styles.track}
          onLayout={(e) => {
            setTw(e.nativeEvent.layout.width);
            width.set(e.nativeEvent.layout.width);
          }}
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={t('lensHint')}
          accessibilityValue={{ text: item.step.title }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            const next = Math.min(s.all.length - 1, Math.max(0, focus + (e.nativeEvent.actionName === 'increment' ? 1 : -1)));
            L.set(withSpring(base[next], { damping: 22, stiffness: 200 }));
          }}>
          <View style={styles.axis} />
          {tw > 0
            ? months.map((m, i) => <Month key={i} u={m.u} label={m.label} strong={m.jan} L={L} x={x} />)
            : null}
          {tw > 0 ? (
            <Animated.View style={[styles.today, today]}>
              <View style={styles.todayDot} />
            </Animated.View>
          ) : null}
          {tw > 0 ? s.all.map((it, i) => <Dot key={it.step.id} u={base[i]} it={it} current={it === s.current} needed={it === s.blockerStep} L={L} x={x} />) : null}
          {tw > 0 ? (
            <Animated.View pointerEvents="none" style={[styles.lens, lens]}>
              <View style={styles.lensGlass} />
              <View style={styles.lensStem} />
            </Animated.View>
          ) : null}
        </View>
      </GestureDetector>
      <View style={styles.legend}>
        <LText font={sys} size={12} color={B.faint}>
          {shortDate(s.all[0].date, lang)}
        </LText>
        <LText font={sys} weight="600" size={12} color={B.aiInk}>
          {t('lensHint')}
        </LText>
        <LText font={sys} size={12} color={B.faint}>
          {shortDate(s.all[s.all.length - 1].date, lang)}
        </LText>
      </View>
    </View>
  );
}

function Readout({ item, s }: { item: LabStep; s: Scenario }) {
  const { t, lang } = useLabContext();
  const needed = item === s.blockerStep;
  const status = item.done
    ? { text: t('done'), color: B.done }
    : needed
      ? { text: `${t('lensTodo', { date: shortDate(item.date, lang) })} · ${t('sNeeded').toLowerCase()}`, color: B.blocked }
      : { text: `${t('lensTodo', { date: shortDate(item.date, lang) })} · ${t('dueIn', { n: item.inDays })}`, color: item === s.current ? B.action : B.sub };
  return (
    <View style={{ gap: 4 }}>
      <LText font={sys} weight="600" size={12} tracking={0.4} color={B.faint} upper>
        {t(item.step.phase)}
      </LText>
      <LText font={sys} weight="700" size={20} lh={24} tracking={-0.3} color={B.ink} numberOfLines={2}>
        {item.step.title}
      </LText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {item.done ? <Check size={14} color={B.done} /> : null}
        <LText font={sys} weight="600" size={13} color={status.color} numberOfLines={1}>
          {status.text}
        </LText>
      </View>
    </View>
  );
}

type XFn = (u: number) => number;

function Dot({ u, it, current, needed, L, x }: { u: number; it: LabStep; current: boolean; needed: boolean; L: SharedValue<number>; x: XFn }) {
  const style = useAnimatedStyle(() => {
    const m = magnify(u, L.get());
    const sc = Math.min(2.1, 0.55 + m * 0.32);
    return { transform: [{ translateX: x(fisheye(u, L.get())) - 6 }, { scale: sc }] };
  });
  return (
    <Animated.View
      style={[
        styles.dot,
        it.done && { backgroundColor: B.done, borderColor: B.done },
        current && { backgroundColor: B.action, borderColor: B.action, shadowColor: B.action, shadowOpacity: 0.5, shadowRadius: 6 },
        needed && { borderColor: B.blocked, borderWidth: 2.5 },
        style,
      ]}
    />
  );
}

function Month({ u, label, strong, L, x }: { u: number; label: string; strong: boolean; L: SharedValue<number>; x: XFn }) {
  const tick = useAnimatedStyle(() => ({ transform: [{ translateX: x(fisheye(u, L.get())) }] }));
  const text = useAnimatedStyle(() => {
    const m = magnify(u, L.get());
    return { opacity: Math.min(1, Math.max(0, (m - 1.7) / 1.2)), transform: [{ translateX: x(fisheye(u, L.get())) - 20 }] };
  });
  return (
    <>
      <Animated.View style={[styles.tick, strong && styles.tickStrong, tick]} />
      <Animated.View style={[styles.month, text]}>
        <LText font={sys} weight="600" size={11} color={B.sub} align="center" numberOfLines={1}>
          {label}
        </LText>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  readout: { height: 92 },
  track: { height: TRACK_H, marginTop: 6, justifyContent: 'center' },
  axis: { position: 'absolute', left: 0, right: 0, top: TRACK_H / 2, height: 1.5, borderRadius: 1, backgroundColor: 'rgba(11,18,51,0.12)' },
  tick: { position: 'absolute', left: 0, top: TRACK_H / 2 + 6, width: 1, height: 6, backgroundColor: 'rgba(11,18,51,0.18)' },
  tickStrong: { height: 10, backgroundColor: 'rgba(11,18,51,0.35)' },
  month: { position: 'absolute', left: 0, top: TRACK_H / 2 + 16, width: 40 },
  today: { position: 'absolute', left: 0, top: 8, bottom: 8, width: 2, borderRadius: 1, backgroundColor: 'rgba(1,77,248,0.35)' },
  todayDot: { position: 'absolute', top: -2, left: -2, width: 6, height: 6, borderRadius: 3, backgroundColor: B.action },
  dot: { position: 'absolute', left: 0, top: TRACK_H / 2 - 6, width: 12, height: 12, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(11,18,51,0.45)', backgroundColor: '#FFFFFF' },
  lens: { position: 'absolute', left: 0, top: TRACK_H / 2 - LENS / 2, width: LENS, height: LENS, alignItems: 'center' },
  lensGlass: {
    width: LENS,
    height: LENS,
    borderRadius: LENS / 2,
    borderWidth: 2,
    borderColor: 'rgba(91,78,240,0.55)',
    backgroundColor: 'rgba(255,255,255,0.18)',
    shadowColor: '#5B4EF0',
    shadowOpacity: 0.25,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
  lensStem: { position: 'absolute', bottom: -10, width: 2, height: 10, backgroundColor: 'rgba(91,78,240,0.55)' },
  legend: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 },
});
