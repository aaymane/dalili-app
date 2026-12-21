import { router } from 'expo-router';
import { ShieldCheck, WifiOff } from 'lucide-react-native';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Skeleton } from '@/components/feedback/Skeleton';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { Reveal } from '@/components/motion/Reveal';
import { ChevronRight } from '@/components/ui/DirIcons';
import { IconTile } from '@/components/ui/IconTile';
import { PressableScale } from '@/components/ui/PressableScale';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { splitMentorAgenda } from '@/features/mentors/appointments';
import { useMentorRequests, useMentorSlots, useMyMentor } from '@/features/mentors/hooks';
import { useNotebookSync } from '@/features/mentors/notebook/store';
import { displayName, useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { enter, reflow } from '@/theme/motion';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

import { AvailabilityToggle } from './mentor/AvailabilityToggle';
import { RepliesRow, StudentsRow, TodoCard } from './mentor/Desk';
import { MentorNight } from './mentor/MentorNight';
import { PeopleStage } from './mentor/PeopleStage';
import { Showcase } from './mentor/Showcase';
import { ThanksCarousel } from './mentor/ThanksCarousel';
import { WeekPlan } from './mentor/WeekPlan';

/** L'accueil du mentor : les gens d'abord (la nuit), puis tout ce qui aide à s'organiser (la feuille). */
export function MentorHome() {
  const { tones } = useTheme();
  const t = useT();
  const styles = useStyles();
  useNotebookSync();
  const mine = useMyMentor();
  const requests = useMentorRequests();
  const mentor = mine.data;
  const slots = useMentorSlots(mentor?.id).data;
  const name = useProfile((s) => displayName(s.profile));
  const list = requests.data ?? [];
  const agenda = splitMentorAgenda(list);
  const reviews = mentor?.reviews ?? [];
  const hour = new Date().getHours();
  const evening = hour >= 18 || hour < 5;

  return (
    <Screen
      backdrop={<MentorNight />}
      tabBar
      padded={false}
      header={
        <SchemeContext value="dark">
          <AppHeader />
        </SchemeContext>
      }>
      <View style={styles.hero}>
        <Animated.View entering={enter(0)} style={styles.hello}>
          <Text variant="h2" color="#fff" style={{ flex: 1 }} numberOfLines={1} accessibilityRole="header">
            {t(evening ? 'mentorHome.helloEvening' : 'mentorHome.hello', { name })}
          </Text>
          {mentor ? <AvailabilityToggle mentor={mentor} /> : null}
        </Animated.View>
        {mentor ? <PeopleStage mentor={mentor} pending={agenda.toHandle} upcoming={agenda.upcoming} slots={slots?.length} /> : <View style={{ height: 340 }} />}
      </View>

      <ArcSheet style={styles.sheet}>
        {(mine.isError && !mentor) || (requests.isError && !requests.data) ? (
          <Animated.View entering={enter(0)}>
            <OfflineCard onRetry={() => void Promise.all([mine.refetch(), requests.refetch()])} />
          </Animated.View>
        ) : null}
        {!mentor ? (
          mine.isError ? null : <Skeleton height={300} radius={radius.xxl} label={t('mentorHome.loadingA11y')} />
        ) : (
          <>
            {!mentor.charterOk ? (
              <Animated.View entering={enter(2)} layout={reflow}>
                <CharterCard />
              </Animated.View>
            ) : null}
            <Animated.View entering={enter(3)} layout={reflow}>
              <SectionHeader title={t('mentorDesk.week')} />
              <WeekPlan requests={list} slots={slots ?? []} />
            </Animated.View>
            <Animated.View entering={enter(4)} layout={reflow}>
              <SectionHeader title={t('mentorDesk.todo')} />
              <TodoCard requests={list} slots={slots?.length} open={mentor.availableThisWeek} />
            </Animated.View>
            <Reveal>
              <SectionHeader title={t('mentorDesk.students')} subtitle={t('mentorDesk.studentsSub')} />
              <StudentsRow requests={list} />
            </Reveal>
            <Reveal>
              <RepliesRow />
            </Reveal>
            <Reveal>
              <SectionHeader title={t('mentorHome.thanks.title')} subtitle={reviews.length ? t('mentorHome.thanks.sub', { count: reviews.length }) : undefined} accent={tones.green.ink} />
              <ThanksCarousel reviews={reviews} />
            </Reveal>
            <Reveal>
              <SectionHeader title={t('mentorHome.showcase.title')} subtitle={t('mentorHome.sheetSub')} accent={tones.green.ink} />
              <Showcase mentor={mentor} slots={slots?.length ?? 0} />
            </Reveal>
          </>
        )}
      </ArcSheet>
    </Screen>
  );
}

/** Fiche envoyée avant la charte (ou charte qui a changé) : on la fait accepter, sans rien bloquer d'autre. */
function CharterCard() {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  return (
    <PressableScale onPress={() => router.push('/(app)/charte-mentor')} style={[styles.surface, styles.charter]} accessibilityRole="button">
      <IconTile icon={ShieldCheck} tone="green" size={44} radius={14} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{t('mentorHome.charter')}</Text>
        <Text variant="small" color={c.subtle}>
          {t('mentorHome.charterText')}
        </Text>
      </View>
      <ChevronRight size={18} color={c.subtle} />
    </PressableScale>
  );
}

function OfflineCard({ onRetry }: { onRetry: () => void }) {
  const { c, tones } = useTheme();
  const t = useT();
  const styles = useStyles();
  return (
    <View style={[styles.surface, styles.row]}>
      <IconTile icon={WifiOff} tone="slate" size={44} radius={14} />
      <Text variant="small" color={c.subtle} style={{ flex: 1 }}>
        {t('common.offline')}
      </Text>
      <PressableScale onPress={onRetry} hitSlop={6} style={styles.retry} accessibilityLabel={t('common.retry')}>
        <Text variant="smallStrong" color={tones.green.ink}>
          {t('common.retry')}
        </Text>
      </PressableScale>
    </View>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  hero: { gap: 16, paddingBottom: 14 },
  hello: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20 },
  sheet: { paddingHorizontal: 20, paddingTop: 4, gap: 28 },
  surface: { borderRadius: radius.xl, backgroundColor: c.surface, overflow: 'hidden', ...shadow.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  charter: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderWidth: 1.5, borderColor: c.mentor },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
}));
