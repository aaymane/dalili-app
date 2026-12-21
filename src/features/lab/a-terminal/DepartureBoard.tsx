import { ChevronDown, Sparkles } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeOut,
  ReduceMotion,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { PressableScale } from '@/components/ui/PressableScale';
import { haptics } from '@/lib/haptics';
import { EASE_OUT, pop, reflow } from '@/theme/motion';

import { shortDate } from '../copy';
import type { LabStep } from '../scenario';
import { shortLabel } from '../scenario';
import type { AskTopic } from '../shared/ask';
import { labFonts } from '../shared/fonts';
import { LText } from '../shared/LText';
import { useLabContext } from '../store';
import { A } from './theme';

const GATE = { before: 'A', arrival: 'B', first_months: 'C' } as const;

type Status = 'now' | 'needed' | 'todo' | 'done';

type Props = { rows: LabStep[]; currentId: string | null; neededId: string | null; boardedId: string | null; onAsk: (t: AskTopic) => void };

/**
 * Le tableau des prochains départs : les étapes à venir comme des vols. Une colonne « statut » en volets qui
 * tombent quand l'état change (déclic `select`) ; les lignes se réordonnent sans saut quand une étape part.
 * Toucher une ligne la déplie : la phrase du site, la fenêtre conseillée, et Dalili sur cette étape.
 */
export function DepartureBoard({ rows, currentId, neededId, boardedId, onAsk }: Props) {
  const { t } = useLabContext();
  const [open, setOpen] = useState<string | null>(null);
  const statusOf = (r: LabStep): Status =>
    r.step.id === boardedId || r.done ? 'done' : r.step.id === currentId ? 'now' : r.step.id === neededId ? 'needed' : 'todo';

  return (
    <View style={styles.board}>
      <View style={styles.head}>
        <LText font={labFonts.signage} size={22} color={A.white} upper tracking={0.6}>
          {t('departures')}
        </LText>
      </View>
      <View style={styles.cols} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.colDate} />
        <View style={{ flex: 1 }} />
        <LText font={labFonts.mono} size={9} tracking={1} color={A.faint} style={styles.colGate} numberOfLines={1} adjustsFontSizeToFit>
          {t('gate').toUpperCase()}
        </LText>
        <View style={styles.colStatus} />
        <View style={{ width: 14 }} />
      </View>
      {rows.map((r) => (
        <Animated.View key={r.step.id} layout={reflow} exiting={FadeOut.duration(220).reduceMotion(ReduceMotion.System)}>
          <Row r={r} status={statusOf(r)} open={open === r.step.id} onToggle={() => setOpen(open === r.step.id ? null : r.step.id)} onAsk={onAsk} />
        </Animated.View>
      ))}
    </View>
  );
}

function Row({ r, status, open, onToggle, onAsk }: { r: LabStep; status: Status; open: boolean; onToggle: () => void; onAsk: (t: AskTopic) => void }) {
  const { t, lang } = useLabContext();
  const label = { now: t('sNow'), needed: t('sNeeded'), todo: t('sTodo'), done: t('sDone') }[status];
  const color = { now: A.amber, needed: A.red, todo: A.sub, done: A.mint }[status];
  return (
    <View style={styles.rowWrap}>
      <PressableScale scaleTo={0.985} haptic="select" onPress={onToggle} style={styles.row} accessibilityState={{ expanded: open }} accessibilityLabel={`${shortLabel(r.step)}, ${shortDate(r.date, lang)}, ${label}`}>
        <LText font={labFonts.mono} size={12} color={A.sub} style={styles.colDate} numberOfLines={1}>
          {shortDate(r.date, lang).toUpperCase()}
        </LText>
        <LText font={labFonts.signageSemi} size={19} color={status === 'done' ? A.faint : A.white} upper style={{ flex: 1 }} numberOfLines={1}>
          {shortLabel(r.step)}
        </LText>
        <LText font={labFonts.monoBold} size={13} color={A.sub} style={styles.colGate}>
          {GATE[r.step.phase]}
        </LText>
        <View style={styles.colStatus}>
          {status === 'now' ? <Beacon /> : null}
          <FlapText text={label} color={color} />
        </View>
        <ChevronDown size={14} color={A.faint} style={open ? { transform: [{ rotate: '180deg' }] } : undefined} />
      </PressableScale>
      {open ? (
        <Animated.View entering={pop()} style={styles.more}>
          <LText size={14} lh={20} color={A.sub}>
            {r.step.oneLiner}
          </LText>
          <LText font={labFonts.mono} size={10.5} color={A.faint} upper tracking={0.8}>
            {r.step.window}
          </LText>
          <PressableScale onPress={() => onAsk({ kind: 'step', step: r })} style={styles.ask} accessibilityLabel={t('ask')}>
            <Sparkles size={14} color={A.amber} />
            <LText font={labFonts.bodySemi} size={13} color={A.white}>
              {t('ask')}
            </LText>
          </PressableScale>
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Le voyant « en cours » : la seule boucle de l'écran. Figé si les animations sont réduites. */
function Beacon() {
  const reduce = useReducedMotion();
  const o = useSharedValue(1);
  useEffect(() => {
    if (reduce) return;
    o.set(withRepeat(withSequence(withTiming(0.25, { duration: 700, easing: Easing.inOut(Easing.sin) }), withTiming(1, { duration: 700, easing: Easing.inOut(Easing.sin) })), -1));
  }, [o, reduce]);
  const s = useAnimatedStyle(() => ({ opacity: o.get() }));
  return <Animated.View style={[styles.beacon, s]} />;
}

/**
 * Un volet de tableau de départs : quand le texte change, l'ancien bascule vers l'arrière (90°) en accélérant, le
 * nouveau retombe à plat en décélérant. Un déclic au moment du changement.
 */
function FlapText({ text, color }: { text: string; color: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState({ text, color });
  const flip = useSharedValue(0);
  useEffect(() => {
    if (text === shown.text) return;
    const swap = () => {
      setShown({ text, color });
      haptics.select();
      flip.set(-1);
      flip.set(withTiming(0, { duration: 200, easing: EASE_OUT }));
    };
    if (reduce) {
      swap();
      return;
    }
    flip.set(withTiming(1, { duration: 130, easing: Easing.in(Easing.quad) }, (done) => {
      if (done) scheduleOnRN(swap);
    }));
  }, [text, color, shown.text, flip, reduce]);
  const s = useAnimatedStyle(() => ({ transform: [{ perspective: 300 }, { rotateX: `${flip.get() * 90}deg` }] }));
  return (
    <Animated.View style={[styles.flap, s]}>
      <LText font={labFonts.monoBold} size={10.5} tracking={0.8} color={shown.color} numberOfLines={1}>
        {shown.text}
      </LText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  board: { marginHorizontal: 20, borderRadius: 22, backgroundColor: A.panel, borderWidth: 1, borderColor: A.line, overflow: 'hidden' },
  head: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 2 },
  cols: { flexDirection: 'row', gap: 10, paddingHorizontal: 16, paddingBottom: 6 },
  rowWrap: { borderTopWidth: 1, borderTopColor: A.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, minHeight: 52 },
  colDate: { width: 58 },
  colGate: { width: 36, textAlign: 'center' },
  colStatus: { width: 108, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 6 },
  flap: { paddingHorizontal: 7, paddingVertical: 4, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.05)' },
  beacon: { width: 6, height: 6, borderRadius: 3, backgroundColor: A.amber },
  more: { paddingHorizontal: 16, paddingBottom: 16, gap: 8 },
  ask: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 12, borderRadius: 20, borderWidth: 1, borderColor: A.lineHi },
});
