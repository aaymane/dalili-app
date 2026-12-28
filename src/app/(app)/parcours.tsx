import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { CalendarDays, Sparkles, Trophy, X } from 'lucide-react-native';
import { useCallback, useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';

import { EmptyState } from '@/components/feedback/EmptyState';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { Calendar } from '@/components/ui/Calendar';
import { ChevronRight } from '@/components/ui/DirIcons';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { Segmented } from '@/components/ui/Segmented';
import { Text } from '@/components/ui/Text';
import { AddStepCard } from '@/features/journey/components/AddStepCard';
import { ArrivalSheet } from '@/features/journey/components/ArrivalSheet';
import { JourneyPath } from '@/features/journey/components/JourneyPath';
import { JourneySummary } from '@/features/journey/components/JourneySummary';
import { keyOf, PhaseSteps } from '@/features/journey/components/PhaseSteps';
import { ReplanSheet } from '@/features/journey/components/ReplanSheet';
import { StepStatus } from '@/features/journey/components/StepRow';
import { PHASES, phaseMeta } from '@/features/journey/steps';
import { useJourney, type JourneyItem } from '@/features/journey/store';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth, isSameDay, monthShort } from '@/lib/date';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';
import { rise } from '@/theme/motion';

type Tab = 'steps' | 'path' | 'calendar';

function DeadlineRow({ item }: { item: JourneyItem }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const title = item.kind === 'official' ? item.step.title : item.custom.title;
  const sub = item.kind === 'official' ? item.step.window : t('journey.myTask');
  return (
    <PressableScale
      scaleTo={0.985}
      onPress={() => item.kind === 'official' && router.push({ pathname: '/(app)/etape/[id]', params: { id: item.step.id } })}
      style={styles.deadline}>
      <View style={styles.dateBox}>
        <Text variant="h3" style={{ fontSize: 15 }} color={item.done ? c.muted : c.navy}>
          {item.date.getDate()}
        </Text>
        <Text variant="caption" color={c.muted} style={{ fontSize: 9 }}>
          {monthShort(item.date)}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="smallStrong" color={item.done ? c.muted : c.navy} numberOfLines={2}>
          {title}
        </Text>
        <Text variant="caption" color={c.muted} numberOfLines={1}>
          {item.done ? t('status.done') : sub}
        </Text>
      </View>
      <StepStatus item={item} />
    </PressableScale>
  );
}

/** Parcours-quête : « Mes étapes » par phase, le « Chemin » illustré et le « Calendrier » des échéances. */
export default function Parcours() {
  const { c } = useTheme();
  const styles = useStyles();
  const params = useLocalSearchParams<{ view?: string; replan?: string }>();
  // La vue vit dans l'URL : un lien « Calendrier » ou « Chemin » de l'accueil l'ouvre même si l'écran est déjà là.
  const view: Tab = params.view === 'calendar' || params.view === 'path' ? params.view : 'steps';
  const setView = (v: Tab) => router.setParams({ view: v });
  const [day, setDay] = useState<Date | null>(null);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  // Depuis les notifications (`?replan=1`), la feuille s'ouvre directement.
  const [replanOpen, setReplanOpen] = useState(params.replan === '1');
  // Une alerte touchée peut ouvrir un autre écran : la feuille ne reste jamais par-dessus.
  useFocusEffect(useCallback(() => () => setReplanOpen(false), []));
  const profile = useProfile((s) => s.profile);
  const j = useJourney();
  const t = useT();

  const minHeight = useWindowDimensions().height - 330;
  const marked = useMemo(() => j.all.map((i) => i.date), [j.all]);
  const list = day ? j.all.filter((i) => isSameDay(i.date, day)) : j.all.filter((i) => daysFromToday(i.date) >= -1 || !i.done);

  return (
    <Screen
      backdrop={<NightSky part={0.6} />}
      padded={false}
      header={
        <SchemeContext value="dark">
          <AppHeader back />
        </SchemeContext>
      }>
      {/* Où tu en es, le même en haut des trois vues : changer de vue ne fait rien bouger. */}
      <SchemeContext value="dark">
        <View style={{ paddingHorizontal: 20, gap: 18, paddingBottom: 14 }}>
          <JourneySummary onEditArrival={() => setArrivalOpen(true)} onReplan={() => setReplanOpen(true)} />
          <Segmented
          kind="track"
          value={view}
          onChange={setView}
          options={[
            { value: 'steps', label: t('journey.tabSteps') },
            { value: 'path', label: t('journey.tabPath') },
            { value: 'calendar', label: t('journey.tabCalendar') },
          ]}
        />
        </View>
      </SchemeContext>
      <ArcSheet deep style={{ paddingHorizontal: 20, gap: 18, paddingTop: 6, minHeight }}>

        {view === 'steps' ? (
          <Animated.View key="steps" entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={{ gap: 26 }}>
            {PHASES.map((p, pi) => {
              const meta = phaseMeta(p, profile);
              const items = j.byPhase[p];
              const prog = j.phaseProgress(p);
              const complete = prog.total > 0 && prog.done === prog.total;
              if (!items.length) return null;
              return (
                <Animated.View key={p} entering={rise(pi * 80)} style={{ gap: 10 }}>
                  <View style={styles.phaseHead}>
                    <View style={{ flex: 1 }}>
                      <Text variant="h2">{meta.title}</Text>
                      <Text variant="small" color={c.muted}>
                        {meta.subtitle}
                      </Text>
                    </View>
                    {complete ? (
                      <View style={styles.badge}>
                        <Trophy size={13} color={c.warningInk} />
                        <Text variant="caption" color={c.warningInk}>
                          {t('journey.phaseDone')}
                        </Text>
                      </View>
                    ) : (
                      <Text variant="smallStrong" color={c.muted}>
                        {prog.done}/{prog.total}
                      </Text>
                    )}
                  </View>
                  <PhaseSteps items={items} />
                </Animated.View>
              );
            })}
            <View style={{ gap: 6 }}>
              <AddStepCard />
              <Text variant="caption" color={c.muted}>
                {t('journey.hint')}
              </Text>
            </View>
            <PressableScale onPress={() => router.navigate('/(app)/(tabs)/ia')} style={styles.ask} haptic="press">
              <Sparkles size={18} color={c.electric} />
              <View style={{ flex: 1 }}>
                <Text variant="smallStrong">{t('journey.askTitle')}</Text>
                <Text variant="caption" color={c.muted}>
                  {t('home.askAiSub')}
                </Text>
              </View>
              <ChevronRight size={16} color={c.muted} />
            </PressableScale>
          </Animated.View>
        ) : view === 'path' ? (
          // Le chemin illustré, de ta ville à ta nouvelle vie, jusqu'au billet (il se trace au défilement).
          <Animated.View key="path" entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)}>
            <JourneyPath />
          </Animated.View>
        ) : (
          <Animated.View key="cal" entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={{ gap: 18 }}>
            <Calendar selected={day} onSelect={(d) => setDay(day && isSameDay(d, day) ? null : d)} marked={marked} highlight={j.arrival} initialMonth={j.upcoming[0]?.date ?? new Date()} />
            <View style={{ gap: 10 }}>
              <View style={styles.phaseHead}>
                <Text variant="h2" style={{ flex: 1 }}>
                  {day ? t('journey.onDay', { date: formatDayMonth(day) }) : t('journey.nextDeadlines')}
                </Text>
                {day ? (
                  <PressableScale onPress={() => setDay(null)} style={styles.showAll} hitSlop={8}>
                    <X size={13} color={c.muted} />
                    <Text variant="smallStrong" color={c.muted}>
                      {t('journey.showAll')}
                    </Text>
                  </PressableScale>
                ) : null}
              </View>
              {list.length ? (
                <ListGroup>
                  {list.map((it) => (
                    <DeadlineRow key={keyOf(it)} item={it} />
                  ))}
                </ListGroup>
              ) : (
                <EmptyState icon={CalendarDays} title={t('journey.nothingThatDay')} text={t('journey.nothingThatDayText')} />
              )}
            </View>
            <AddStepCard key={day?.toISOString()} defaultDate={day ?? undefined} />
          </Animated.View>
        )}
      </ArcSheet>
      <ReplanSheet visible={replanOpen} onClose={() => setReplanOpen(false)} />
      <ArrivalSheet visible={arrivalOpen} onClose={() => setArrivalOpen(false)} />
    </Screen>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  phaseHead: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.warningSoft, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill },
  deadline: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 14 },
  dateBox: { width: 44, height: 44, borderRadius: 12, backgroundColor: c.fill, alignItems: 'center', justifyContent: 'center' },
  showAll: { flexDirection: 'row', alignItems: 'center', gap: 2, minHeight: 44 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, backgroundColor: c.card, ...shadow.sm },
}));
