import { router } from 'expo-router';
import { CalendarPlus } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Avatar } from '@/components/ui/Avatar';
import { ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import type { MentorRequest } from '@/features/mentors/api';
import { appointmentState } from '@/features/mentors/appointments';
import { keyOf } from '@/features/mentors/notebook/model';
import { avatarTone } from '@/features/mentors/tone';
import { useT } from '@/i18n';
import { addDays, formatLong, formatTime, isSameDay, weekdayName } from '@/lib/date';
import { upcomingSlots, type WeeklySlot } from '@/lib/paris';
import { reflow, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

/** Ta semaine en un regard : sept jours, un point plein par appel, un point creux par demande ; dessous, la journée touchée. */
export function WeekPlan({ requests, slots }: { requests: MentorRequest[]; slots: WeeklySlot[] }) {
  const { c, tones } = useTheme();
  const t = useT();
  const styles = useStyles();
  const [today] = useState(() => new Date());
  const calls = requests.filter((r) => ['pending', 'confirmed', 'live'].includes(appointmentState(r))).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const free = upcomingSlots(slots, 7, today).filter((d) => !calls.some((r) => new Date(r.startsAt).getTime() === d.getTime()));
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  // On ouvre sur le premier jour où tu as un appel, sinon sur la première demande.
  const [picked, setPicked] = useState<number | null>(null);
  const first = (sure: boolean) => days.findIndex((d) => calls.some((r) => (r.status !== 'pending' || !sure) && isSameDay(r.startsAt, d)));
  const busy = first(true) >= 0 ? first(true) : first(false);
  const at = picked ?? Math.max(0, busy);
  const day = days[at];
  const dayAll = calls.filter((r) => isSameDay(r.startsAt, day));
  const dayCalls = dayAll.filter((r) => r.status !== 'pending');
  // Une demande n'est qu'une heure dans la semaine : la personne et la réponse sont en haut, sur la nuit.
  const dayAsked = dayAll.filter((r) => r.status === 'pending');
  const dayFree = free.filter((d) => isSameDay(d, day));

  return (
    <View style={styles.card}>
      <View style={styles.week}>
        {days.map((d, i) => {
          const list = calls.filter((r) => isSameDay(r.startsAt, d));
          const on = i === at;
          return (
            <PressableScale
              key={i}
              haptic="select"
              onPress={() => setPicked(i)}
              style={[styles.day, on && styles.dayOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${formatLong(d)}, ${list.length ? t('mentorDesk.dayCalls', { list: list.map((r) => formatTime(r.startsAt)).join(', ') }) : t('mentorDesk.dayEmpty')}`}>
              <Text variant="caption" color={on ? '#D9FFF4' : c.muted} numberOfLines={1} adjustsFontSizeToFit>
                {weekdayName(d.getDay(), true)}
              </Text>
              <Text variant="h2" color={on ? '#fff' : c.navy}>
                {d.getDate()}
              </Text>
              <View style={styles.dots}>
                {list.slice(0, 3).map((r) => (
                  <View key={r.id} style={[styles.dot, { borderColor: on ? '#fff' : tones.green.ink, backgroundColor: r.status === 'pending' ? 'transparent' : on ? '#fff' : tones.green.ink }]} />
                ))}
              </View>
            </PressableScale>
          );
        })}
      </View>

      <Animated.View key={at} entering={rise()} layout={reflow} style={{ gap: 10 }}>
        <Text variant="smallStrong" color={c.subtle}>
          {formatLong(day).replace(/^./, (x) => x.toUpperCase())}
        </Text>
        {dayCalls.map((r) => {
          const row = (
            <>
              <Text variant="h3" color={tones.green.ink} style={{ width: 58 }}>
                {formatTime(r.startsAt)}
              </Text>
              <Avatar name={r.student ?? t('mentorHome.aStudent')} uri={r.studentAvatarUrl} cacheKey={r.studentAvatarPath} size={38} color={avatarTone(r.student ?? r.id)} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong" numberOfLines={1}>
                  {r.student ?? t('mentorHome.aStudent')}
                </Text>
                <Text variant="small" color={c.subtle} numberOfLines={1}>
                  {r.topic}
                </Text>
              </View>
              <ChevronRight size={18} color={c.muted} />
            </>
          );
          return (
            <PressableScale
              key={r.id}
              scaleTo={0.985}
              style={styles.call}
              onPress={() => router.push({ pathname: '/(app)/etudiant/[key]', params: { key: keyOf(r) } })}>
              {row}
            </PressableScale>
          );
        })}
        {dayAsked.length || dayFree.length ? (
          <View style={styles.free}>
            {dayAsked.map((r) => (
              <View key={r.id} style={[styles.slot, styles.asked]}>
                <Text variant="smallStrong" color={tones.green.ink}>
                  {t('mentorDesk.asked', { time: formatTime(r.startsAt) })}
                </Text>
              </View>
            ))}
            {dayFree.map((d) => (
              <View key={d.getTime()} style={styles.slot}>
                <Text variant="smallStrong" color={c.subtle}>
                  {t('mentorDesk.freeAt', { time: formatTime(d) })}
                </Text>
              </View>
            ))}
          </View>
        ) : null}
        {!dayAll.length && !dayFree.length ? (
          <Text variant="body" color={c.subtle}>
            {t('mentorDesk.dayNothing')}
          </Text>
        ) : null}
        <PressableScale onPress={() => router.push('/(app)/creneaux')} style={styles.edit}>
          <CalendarPlus size={17} color={tones.green.ink} />
          <Text variant="smallStrong" color={tones.green.ink}>
            {t(slots.length ? 'mentorDesk.editSlots' : 'mentorThread.addSlots')}
          </Text>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  card: { padding: 14, gap: 16, borderRadius: radius.xxl, backgroundColor: c.surface, ...shadow.sm },
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, borderRadius: 18, minHeight: 74 },
  // Le jour choisi ressort comme une touche.
  dayOn: { backgroundColor: '#0E7C68', boxShadow: 'inset 0px 2px 2px rgba(190,255,238,0.55), inset 0px -4px 6px rgba(0,40,36,0.35), 0px 8px 16px rgba(14,124,104,0.35)' },
  dots: { flexDirection: 'row', gap: 3, height: 8, alignItems: 'center' },
  dot: { width: 7, height: 7, borderRadius: 4, borderWidth: 1.5 },
  call: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52 },
  free: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slot: { paddingHorizontal: 12, minHeight: 34, justifyContent: 'center', borderRadius: radius.pill, borderWidth: 1.5, borderStyle: 'dashed', borderColor: c.lineStrong },
  asked: { borderStyle: 'solid', borderColor: 'transparent', backgroundColor: c.mentorSoft },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, alignSelf: 'flex-start' },
}));
