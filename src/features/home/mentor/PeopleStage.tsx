import { router } from 'expo-router';
import { CalendarPlus, Check, MessageCircle, NotebookPen, Video, X } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';

import { celebrate } from '@/components/feedback/Confetti';
import { toast } from '@/components/feedback/Toast';
import { Knob } from '@/components/ui/Knob';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import type { MentorRequest, MyMentor } from '@/features/mentors/api';
import { appointmentState } from '@/features/mentors/appointments';
import { useAnswerRequest } from '@/features/mentors/hooks';
import { keyOf } from '@/features/mentors/notebook/model';
import { avatarTone } from '@/features/mentors/tone';
import { useOpenFromBooking } from '@/features/messages/hooks';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth, formatTime, relativeDays } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { enter, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

const RING = 156;
/** L'anneau se remplit pendant la dernière semaine avant l'appel. */
const WEEK_MS = 7 * 86_400_000;
const SOFT = 'rgba(226,240,255,0.80)';

/** L'heure, relue toutes les 30 secondes : l'anneau avance et la salle s'ouvre sans rien toucher. */
function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const when = (iso: string) => `${Math.abs(daysFromToday(iso)) <= 6 ? relativeDays(iso) : formatDayMonth(iso)}, ${formatTime(iso)}`;

/** Une personne : au centre, pleine et proche ; sur les côtés, elle recule. Suit le doigt. */
function Person({ r, i, x, step, now, accepted }: { r: MentorRequest; i: number; x: SharedValue<number>; step: number; now: number; accepted: boolean }) {
  const t = useT();
  const styles = useStyles();
  const state = appointmentState(r, now);
  const name = r.student ?? t('mentorHome.aStudent');
  const pending = state === 'pending' && !accepted;
  const left = new Date(r.startsAt).getTime() - now;
  const progress = accepted || state === 'live' ? 1 : pending ? 0 : Math.max(0.04, 1 - left / WEEK_MS);
  const style = useAnimatedStyle(() => {
    const d = (x.get() - i * step) / step;
    return {
      opacity: interpolate(Math.abs(d), [0, 1], [1, 0.42], Extrapolation.CLAMP),
      transform: [{ scale: interpolate(Math.abs(d), [0, 1], [1, 0.66], Extrapolation.CLAMP) }],
    };
  });
  // Les textes ne se lisent qu'au centre : deux noms côte à côte se chevaucheraient.
  const words = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs((x.get() - i * step) / step), [0, 0.45], [1, 0], Extrapolation.CLAMP) }));
  return (
    <Animated.View style={[{ width: step, alignItems: 'center', gap: 14 }, style]}>
      <RingPortrait name={name} uri={r.studentAvatarUrl} cacheKey={r.studentAvatarPath} size={RING} color={avatarTone(name)} progress={progress} />
      <Animated.View style={[styles.words, words]}>
        <View style={[styles.badge, pending && styles.badgeNew]}>
          <Text variant="caption" color={pending ? '#0A2340' : '#fff'}>
            {state === 'live' ? t('mentorHome.next.live') : pending ? t('mentorDesk.newRequest') : when(r.startsAt)}
          </Text>
        </View>
        <Text variant="title" color="#fff" align="center" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="body" color={SOFT} align="center" numberOfLines={2}>
          {r.city ? `${r.topic} · ${t('mentorHome.from', { city: r.city })}` : r.topic}
        </Text>
        {pending ? (
          <Text variant="smallStrong" color="#9BEBD3" align="center">
            {t('mentorDesk.wants', { when: when(r.startsAt) })}
          </Text>
        ) : null}
      </Animated.View>
    </Animated.View>
  );
}

/**
 * Les gens d'abord. Celles et ceux qui comptent sur toi, un visage à la fois : la salle ouverte, puis les demandes sans
 * réponse, puis les appels à venir. Sous le pouce, les gestes de CETTE personne. L'anneau se remplit à mesure que
 * l'appel approche.
 */
export function PeopleStage({ mentor, pending, upcoming, slots }: { mentor: MyMentor; pending: MentorRequest[]; upcoming: MentorRequest[]; slots?: number }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const now = useNow();
  const { width } = useWindowDimensions();
  const step = Math.round(Math.min(width * 0.5, 240));
  const edge = (width - step) / 2;
  const x = useSharedValue(0);
  const [index, setIndex] = useState(0);
  const [accepted, setAccepted] = useState<string | null>(null);
  const answer = useAnswerRequest();
  const convo = useOpenFromBooking();
  const avatar = useProfile((s) => s.profile.avatarUri);
  const onScroll = useAnimatedScrollHandler((e) => {
    x.set(e.contentOffset.x);
  });

  const live = upcoming.filter((r) => appointmentState(r, now) === 'live');
  const people = [...live, ...pending, ...upcoming.filter((r) => !live.includes(r))].slice(0, 8);
  const at = Math.min(index, Math.max(0, people.length - 1));
  const r = people[at];

  if (!r) {
    const open = mentor.availableThisWeek;
    return (
      <Animated.View entering={enter(1)} style={{ alignItems: 'center', gap: 14, paddingHorizontal: 32 }}>
        <RingPortrait name={`${mentor.firstName} ${mentor.lastName}`.trim()} uri={avatar} size={RING} color={c.mentor} progress={open ? 1 : 0} />
        <Text variant="title" color="#fff" align="center">
          {t(open ? 'mentorDesk.openTitle' : 'mentorDesk.pausedTitle')}
        </Text>
        <Text variant="body" color={SOFT} align="center">
          {t(open ? 'mentorHome.board.quiet' : 'mentorHome.board.pausedHint')}
        </Text>
        {open && slots === 0 ? (
          <View style={{ marginTop: 6 }}>
            <Knob icon={CalendarPlus} tone="turquoise" onPress={() => router.push('/(app)/creneaux')} accessibilityLabel={t('mentorThread.addSlotsA11y')} label={t('mentorThread.addSlots')} labelColor="#fff" />
          </View>
        ) : null}
      </Animated.View>
    );
  }

  const name = r.student ?? t('mentorHome.thisStudent');
  const state = appointmentState(r, now);
  const send = (ok: boolean) =>
    answer.mutate(
      { id: r.id, status: ok ? 'confirmed' : 'cancelled' },
      {
        onSuccess: () => toast(ok ? t('mentorHome.accepted') : t('mentorHome.declined'), ok ? 'success' : 'info'),
        onError: () => toast(t('common.notSaved'), 'info'),
        onSettled: () => setAccepted(null),
      },
    );
  // Accepté : on voit l'anneau se fermer avant que la personne change de place.
  const accept = () => {
    if (accepted) return;
    setAccepted(r.id);
    haptics.success();
    celebrate();
    setTimeout(() => send(true), 950);
  };
  const write = () =>
    convo.mutate(
      { bookingId: r.id, role: 'mentor' },
      {
        onSuccess: (id) => (id ? router.push({ pathname: '/(app)/messages/[id]', params: { id } }) : toast(t('mentorHome.convoSoon'), 'info')),
        onError: () => toast(t('common.offlineRetry'), 'info'),
      },
    );
  const notes = () => router.push({ pathname: '/(app)/etudiant/[key]', params: { key: keyOf(r) } });

  return (
    <View style={{ gap: 18 }}>
      <Animated.View entering={enter(1)}>
        <Animated.ScrollView
          horizontal
          scrollEnabled={people.length > 1}
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={step}
          disableIntervalMomentum
          onScroll={onScroll}
          scrollEventThrottle={16}
          onMomentumScrollEnd={(e) => {
            const i = Math.round(e.nativeEvent.contentOffset.x / step);
            if (i !== at) haptics.select();
            setIndex(i);
          }}
          style={{ overflow: 'visible' }}
          contentContainerStyle={{ paddingHorizontal: edge, paddingTop: 6 }}>
          {people.map((p, i) => (
            <Person key={p.id} r={p} i={i} x={x} step={step} now={now} accepted={accepted === p.id} />
          ))}
        </Animated.ScrollView>
      </Animated.View>

      <Animated.View key={`${r.id}-${state}`} entering={rise(120)} style={styles.dock}>
        {state === 'pending' ? (
          <>
            <Knob icon={X} tone="coral" size={64} onPress={() => send(false)} disabled={answer.isPending || !!accepted} accessibilityLabel={t('mentorHome.declineA11y', { name })} label={t('mentorHome.decline')} labelColor="#fff" />
            <Text variant="smallStrong" color={SOFT}>
              {people.length > 1 ? t('mentorDesk.position', { n: at + 1, total: people.length }) : ''}
            </Text>
            <Knob icon={Check} tone="turquoise" size={64} onPress={accept} disabled={answer.isPending || !!accepted} accessibilityLabel={t('mentorHome.acceptA11y', { name })} label={t('mentorHome.accept')} labelColor="#fff" />
          </>
        ) : (
          <>
            <Knob icon={NotebookPen} onPress={notes} accessibilityLabel={t('mentorDesk.notesA11y', { name })} label={t('mentorDesk.notes')} labelColor="#fff" />
            {state === 'live' ? (
              <Knob icon={Video} tone="turquoise" size={72} onPress={() => router.push({ pathname: '/(app)/appel/[id]', params: { id: r.id } })} accessibilityLabel={t('mentorHome.startA11y', { name })} label={t('mentorHome.start')} labelColor="#fff" />
            ) : (
              <PressableScale onPress={notes} haptic={false} style={{ flexShrink: 1 }}>
                <Text variant="small" color={SOFT} align="center" style={{ maxWidth: 130 }}>
                  {t('mentorHome.board.opensAt', { time: formatTime(new Date(new Date(r.startsAt).getTime() - 15 * 60_000)) })}
                </Text>
              </PressableScale>
            )}
            <Knob icon={MessageCircle} onPress={write} disabled={convo.isPending} accessibilityLabel={t('mentorHome.writeA11y', { name })} label={t('mentorHome.write')} labelColor="#fff" />
          </>
        )}
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles(() => ({
  words: { alignItems: 'center', gap: 5, width: 300 },
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: 'rgba(200,228,255,0.18)', marginBottom: 3 },
  badgeNew: { backgroundColor: '#7DF0D4' },
  // Le socle où les boutons sont posés : creusé dans la nuit.
  dock: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', alignSelf: 'center', width: 312, minHeight: 112, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 40, backgroundColor: 'rgba(4,14,40,0.34)', boxShadow: 'inset 0px 2px 8px rgba(2,8,28,0.55), inset 0px -1px 0px rgba(200,235,255,0.20)' },
}));
