import { router } from 'expo-router';
import { Flag, Lock, MessageCircle, Video } from 'lucide-react-native';
import { useState } from 'react';
import { TextInput, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { EmptyState } from '@/components/feedback/EmptyState';
import { toast } from '@/components/feedback/Toast';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { Knob } from '@/components/ui/Knob';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import { MentorNight } from '@/features/home/mentor/MentorNight';
import { useOpenFromBooking } from '@/features/messages/hooks';
import { SafetySheet } from '@/features/safety/components/SafetySheet';
import { useT } from '@/i18n';
import { formatDayMonth, formatTime, relativeDays } from '@/lib/date';
import { enter } from '@/theme/motion';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { fonts, radius } from '@/theme/tokens';

import { appointmentState } from '../appointments';
import { useMentorRequests } from '../hooks';
import { avatarTone } from '../tone';
import { NOTE_MAX, noteFor, studentsOf } from './model';
import { useNotebook, useNotebookSync } from './store';
import { TaskList } from './TaskList';

/** La page d'un étudiant que tu accompagnes. Rien de ce que tu y écris n'est visible par lui. */
export function StudentPage({ studentKey }: { studentKey: string }) {
  const { c, tones } = useTheme();
  const t = useT();
  const styles = useStyles();
  // Aussi haute que l'écran : la nuit ne réapparaît jamais sous la feuille.
  const { height } = useWindowDimensions();
  useNotebookSync();
  const requests = useMentorRequests();
  const student = studentsOf(requests.data ?? []).find((s) => s.key === studentKey);
  const note = useNotebook((s) => (student ? noteFor(s.notes, student.calls[0]) : ''));
  const tasks = useNotebook((s) => s.tasks);
  const convo = useOpenFromBooking();
  const [reporting, setReporting] = useState(false);
  const header = (
    <SchemeContext value="dark">
      <AppHeader back hideActions />
    </SchemeContext>
  );

  if (!student)
    return (
      <Screen backdrop={<MentorNight />} padded={false} header={header}>
        <ArcSheet style={{ padding: 20, minHeight: height }}>{requests.isPending ? null : <EmptyState icon={Lock} tone="green" title={t('mentorDesk.goneTitle')} text={t('mentorDesk.goneText')} />}</ArcSheet>
      </Screen>
    );

  const name = student.name ?? t('mentorHome.aStudent');
  const first = name.split(' ')[0];
  const mine = tasks.filter((x) => x.student === studentKey);
  const live = student.next && appointmentState(student.next) === 'live' ? student.next : undefined;
  const booking = student.next ?? student.calls[0];
  const write = () =>
    convo.mutate(
      { bookingId: booking.id, role: 'mentor' },
      {
        onSuccess: (id) => (id ? router.push({ pathname: '/(app)/messages/[id]', params: { id } }) : toast(t('mentorHome.convoSoon'), 'info')),
        onError: () => toast(t('common.offlineRetry'), 'info'),
      },
    );

  return (
    <Screen backdrop={<MentorNight />} padded={false} header={header} keyboard refreshable={false} scrollProps={{ keyboardDismissMode: 'interactive' }}>
      <View style={styles.hero}>
        <Animated.View entering={enter(0)}>
          <RingPortrait name={name} uri={student.avatarUrl} cacheKey={student.avatarPath} size={132} color={avatarTone(name)} progress={mine.length ? mine.filter((x) => x.done).length / mine.length : 0} />
        </Animated.View>
        <Animated.View entering={enter(1)} style={{ alignItems: 'center', gap: 4 }}>
          <Text variant="title" color="#fff" accessibilityRole="header">
            {name}
          </Text>
          <Text variant="body" color="rgba(226,240,255,0.80)">
            {[student.city ? t('mentorHome.from', { city: student.city }) : null, student.next ? t('mentorDesk.callIn', { when: relativeDays(student.next.startsAt) }) : null].filter(Boolean).join(' · ')}
          </Text>
        </Animated.View>
        <Animated.View entering={enter(2)} style={{ flexDirection: 'row', gap: 28 }}>
          <Knob icon={MessageCircle} onPress={write} disabled={convo.isPending} accessibilityLabel={t('mentorHome.writeA11y', { name })} label={t('mentorHome.write')} labelColor="#fff" />
          {live ? <Knob icon={Video} tone="turquoise" onPress={() => router.push({ pathname: '/(app)/appel/[id]', params: { id: live.id } })} accessibilityLabel={t('mentorHome.startA11y', { name })} label={t('mentorHome.start')} labelColor="#fff" /> : null}
        </Animated.View>
      </View>
      <ArcSheet style={[styles.sheet, { minHeight: height }]}>
        <Animated.View entering={enter(3)} style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text variant="h2" style={{ flex: 1 }}>
              {t('mentorDesk.notesTitle')}
            </Text>
            <Lock size={14} color={tones.green.ink} />
            <Text variant="caption" color={tones.green.ink}>
              {t('mentorDesk.private')}
            </Text>
          </View>
          <TextInput
            defaultValue={note}
            onChangeText={(v) => useNotebook.getState().setNote(studentKey, v)}
            multiline
            maxLength={NOTE_MAX}
            placeholder={t('mentorDesk.notePlaceholder', { name: first })}
            placeholderTextColor={c.muted}
            style={styles.note}
            accessibilityLabel={t('mentorDesk.notesTitle')}
          />
        </Animated.View>
        <Animated.View entering={enter(4)} style={{ gap: 10 }}>
          <Text variant="h2">{t('mentorDesk.todoFor', { name: first })}</Text>
          <View style={styles.card}>
            <TaskList student={studentKey} />
          </View>
        </Animated.View>
        <Animated.View entering={enter(5)} style={{ gap: 10 }}>
          <Text variant="h2">{t('mentorDesk.callsTitle')}</Text>
          <View style={styles.card}>
            {student.calls.map((r) => (
              <View key={r.id} style={styles.call}>
                <Text variant="smallStrong" color={tones.green.ink} style={{ width: 104 }}>
                  {formatDayMonth(r.startsAt)}
                </Text>
                <Text variant="body" style={{ flex: 1 }} numberOfLines={2}>
                  {r.topic}
                </Text>
                <Text variant="small" color={c.subtle}>
                  {formatTime(r.startsAt)}
                </Text>
              </View>
            ))}
          </View>
        </Animated.View>
        <PressableScale onPress={() => setReporting(true)} style={styles.report} accessibilityLabel={t('mentorHome.reportA11y', { name })}>
          <Flag size={14} color={c.muted} />
          <Text variant="small" color={c.muted}>
            {t('mentorHome.reportA11y', { name: first })}
          </Text>
        </PressableScale>
      </ArcSheet>
      <SafetySheet visible={reporting} onClose={() => setReporting(false)} target={{ bookingId: booking.id }} name={name} onBlocked={() => router.back()} />
    </Screen>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  hero: { alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingBottom: 18 },
  sheet: { paddingHorizontal: 20, paddingTop: 6, gap: 26 },
  note: { minHeight: 132, padding: 16, borderRadius: radius.xl, backgroundColor: c.surface, color: c.navy, fontFamily: fonts.body, fontSize: 15, lineHeight: 22, textAlignVertical: 'top', ...shadow.sm },
  card: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.xl, backgroundColor: c.surface, ...shadow.sm },
  call: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  report: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, alignSelf: 'center', paddingHorizontal: 12 },
}));
