import { router } from 'expo-router';
import { CalendarPlus, MessageSquareReply, NotebookPen, PhoneCall, Reply, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { ChevronRight } from '@/components/ui/DirIcons';
import { IconTile } from '@/components/ui/IconTile';
import { PressableScale } from '@/components/ui/PressableScale';
import { RingPortrait } from '@/components/ui/RingPortrait';
import { Text } from '@/components/ui/Text';
import type { MentorRequest } from '@/features/mentors/api';
import { keyOf, nudgesOf, studentsOf, type Nudge } from '@/features/mentors/notebook/model';
import { RepliesSheet } from '@/features/mentors/notebook/RepliesSheet';
import { useNotebook } from '@/features/mentors/notebook/store';
import { TaskList } from '@/features/mentors/notebook/TaskList';
import { avatarTone } from '@/features/mentors/tone';
import { useT } from '@/i18n';
import { relativeDays } from '@/lib/date';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius, type Tone } from '@/theme/tokens';

const LOOK: Record<Nudge['kind'], { icon: LucideIcon; tone: Tone }> = {
  answer: { icon: Reply, tone: 'orange' },
  prepare: { icon: PhoneCall, tone: 'blue' },
  note: { icon: NotebookPen, tone: 'green' },
  slots: { icon: CalendarPlus, tone: 'amber' },
};

/** À faire : ce que l'app a repéré dans tes rendez-vous, puis tes propres choses à faire. */
export function TodoCard({ requests, slots, open }: { requests: MentorRequest[]; slots?: number; open: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const notes = useNotebook((s) => s.notes);
  // Les demandes se traitent en haut, sur la nuit : on ne les répète pas ici.
  const nudges = nudgesOf(requests, notes, slots, open).filter((n) => n.kind !== 'answer').slice(0, 4);
  const names = new Map(requests.filter((r) => r.student).map((r) => [keyOf(r), r.student as string]));
  const go = (n: Nudge) => {
    if (n.kind === 'slots') router.push('/(app)/creneaux');
    else if (n.request) router.push({ pathname: '/(app)/etudiant/[key]', params: { key: keyOf(n.request) } });
  };
  return (
    <View style={styles.card}>
      {nudges.map((n) => (
        <PressableScale key={n.id} scaleTo={0.985} onPress={() => go(n)} style={styles.nudge}>
          <IconTile icon={LOOK[n.kind].icon} tone={LOOK[n.kind].tone} size={36} />
          <View style={{ flex: 1 }}>
            <Text variant="bodyStrong">{t(`mentorDesk.nudge.${n.kind}`, { name: n.request?.student ?? t('mentorHome.thisStudent') })}</Text>
            <Text variant="small" color={c.subtle} numberOfLines={1}>
              {n.request ? `${n.request.topic} · ${relativeDays(n.request.startsAt)}` : t('mentorDesk.nudge.slotsText')}
            </Text>
          </View>
          <ChevronRight size={18} color={c.muted} />
        </PressableScale>
      ))}
      {nudges.length ? <View style={styles.line} /> : null}
      <TaskList names={names} />
    </View>
  );
}

/** Tes étudiants : un anneau par personne, rempli par les choses faites pour elle. On touche : sa page, tes notes. */
export function StudentsRow({ requests }: { requests: MentorRequest[] }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const tasks = useNotebook((s) => s.tasks);
  const students = studentsOf(requests);
  if (!students.length)
    return (
      <View style={styles.card}>
        <Text variant="body" color={c.subtle}>
          {t('mentorDesk.studentsEmpty')}
        </Text>
      </View>
    );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20 }} contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingVertical: 4 }}>
      {students.map((s) => {
        const mine = tasks.filter((x) => x.student === s.key);
        const name = s.name ?? t('mentorHome.aStudent');
        const line = s.next ? t('mentorDesk.callIn', { when: relativeDays(s.next.startsAt) }) : s.last ? t('mentorDesk.lastCall', { when: relativeDays(s.last.startsAt) }) : (s.city ?? '');
        return (
          <PressableScale key={s.key} onPress={() => router.push({ pathname: '/(app)/etudiant/[key]', params: { key: s.key } })} style={styles.student} accessibilityLabel={`${name}, ${line}`}>
            <RingPortrait name={name} uri={s.avatarUrl} cacheKey={s.avatarPath} size={84} on="day" color={avatarTone(name)} progress={mine.length ? mine.filter((x) => x.done).length / mine.length : 0} />
            <Text variant="bodyStrong" align="center" numberOfLines={1}>
              {name}
            </Text>
            <Text variant="caption" color={c.subtle} align="center" numberOfLines={2}>
              {line}
            </Text>
          </PressableScale>
        );
      })}
    </ScrollView>
  );
}

/** L'entrée vers tes réponses prêtes. */
export function RepliesRow() {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  return (
    <>
      <PressableScale onPress={() => setOpen(true)} scaleTo={0.985} style={[styles.card, styles.replies]}>
        <IconTile icon={MessageSquareReply} tone="blue" size={44} />
        <View style={{ flex: 1 }}>
          <Text variant="bodyStrong">{t('mentorDesk.replies.title')}</Text>
          <Text variant="small" color={c.subtle}>
            {t('mentorDesk.replies.row')}
          </Text>
        </View>
        <ChevronRight size={18} color={c.muted} />
      </PressableScale>
      <RepliesSheet visible={open} onClose={() => setOpen(false)} />
    </>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  card: { padding: 16, borderRadius: radius.xxl, backgroundColor: c.surface, ...shadow.sm },
  nudge: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58 },
  line: { height: 1, backgroundColor: c.line, marginVertical: 8 },
  student: { width: 124, alignItems: 'center', gap: 6, paddingVertical: 16, paddingHorizontal: 10, borderRadius: radius.xl, backgroundColor: c.surface, ...shadow.sm },
  replies: { flexDirection: 'row', alignItems: 'center', gap: 12 },
}));
