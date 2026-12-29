import * as Notifications from 'expo-notifications';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { celebrate } from '@/components/feedback/Confetti';
import { BellRing } from '@/components/icons';
import { GlassIcon } from '@/components/material/GlassIcon';
import type { GlyphName } from '@/components/material/glass-icon-shapes';
import { Button } from '@/components/ui/Button';
import { Calendar } from '@/components/ui/Calendar';
import { ArrowRight } from '@/components/ui/DirIcons';
import { GlassChoice } from '@/components/ui/GlassChoice';
import { Text } from '@/components/ui/Text';
import { useJourney, useJourneyStore } from '@/features/journey/store';
import { CityPicker } from '@/features/profile/components/CityPicker';
import { CountryPicker, HomeCityPicker } from '@/features/profile/components/HomePicker';
import { QuestionScreen } from '@/features/profile/components/QuestionScreen';
import { CONCERN_GLYPH } from '@/features/profile/concern-icons';
import { ANSWER_QUESTIONS, questionsFor, WAITING_DONE, type Question } from '@/features/profile/questions';
import { useProfile } from '@/features/profile/store';
import { concernLabel, CONCERNS, type CampusStatus, type Concern, type HousingStatus, type Profile, type StudyLevel } from '@/features/profile/types';
import { useIsRTL, useT } from '@/i18n';
import { relativeDays, toISODate } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { enter, rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';
import { aurora, radius } from '@/theme/tokens';

/** Le temps de voir son choix se poser avant la question suivante. */
const ADVANCE_MS = 420;
/** Une teinte par réponse : on la reconnaît avant de lire. Choisie, elle passe au bleu de DALILI. */
const HUES = { blue: '#245BFF', violet: '#6D4DFF', green: '#12A877', amber: '#F08A12', rose: '#E8467C' } as const;
const CONCERN_HUE: Record<Concern, keyof typeof HUES> = { visa: 'blue', housing: 'green', money: 'amber', loneliness: 'violet', health: 'rose', admin: 'blue', job: 'amber', language: 'violet' };

/** Clés des textes de chaque question ; `here` quand l'étudiant est déjà en France. */
const COPY = {
  country: { key: 'qCountry', here: 'qCountryHere' },
  hometown: { key: 'qHome' },
  level: { key: 'q0' },
  campus: { key: 'q1' },
  city: { key: 'q2', here: 'qCityHere' },
  date: { key: 'q3', here: 'qDateHere' },
  housing: { key: 'q4' },
  concerns: { key: 'q5' },
  reminders: { key: 'q6' },
} as const satisfies Record<Question, { key: string; here?: string }>;

/** Questions d'onboarding Étudiant : chaque réponse personnalise le parcours, les mentors et l'IA. */
export function StudentQuestions({ answer = false }: { /** Ouvert depuis l'accueil, quand la réponse d'une école est arrivée. */ answer?: boolean }) {
  const profile = useProfile((s) => s.profile);
  const update = useProfile((s) => s.update);
  // `question` : ouvrir directement une question, pour les captures (mode développement).
  const { c } = useTheme();
  const { ville, question } = useLocalSearchParams<{ ville?: string; question?: string }>();
  const [i, setI] = useState(0);
  const [asked, setAsked] = useState<string>();
  if (__DEV__ && question && question !== asked) {
    setAsked(question);
    setI(Number(question));
  }
  // Sens du dernier pas : la question suivante arrive de l'avant, la précédente revient de l'arrière.
  const side = useIsRTL() ? -1 : 1;
  const [dir, setDir] = useState(1);
  const [unknownDate, setUnknownDate] = useState(false);
  const t = useT();

  const here = profile.situation === 'in_france';
  const questions = answer ? ANSWER_QUESTIONS : questionsFor(profile, !!ville);
  // La proposition de rappels, à la fin du départ, ne compte pas comme une question.
  const total = answer ? questions.length : questions.length - 1;
  const markDone = useJourneyStore((s) => s.toggle);
  const doneSteps = useJourneyStore((s) => s.overrides);
  // « J'attends mes réponses » n'existe pas en base : c'est un dossier en cours dont tout le début est fait.
  const [waiting, setWaiting] = useState(() => profile.campusStatus === 'in_progress' && WAITING_DONE.every((id) => doneSteps[id]));
  const [before] = useState(profile.campusStatus);
  const q = questions[Math.min(i, questions.length - 1)];
  const j = useJourney();

  // Un choix unique suffit : la question suivante arrive toute seule. Pas avec un lecteur d'écran, qui garde « Continuer ».
  const [reader, setReader] = useState(false);
  const [chosen, setChosen] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isScreenReaderEnabled().then(setReader);
  }, []);
  const settle = () => {
    if (waiting) WAITING_DONE.filter((id) => !doneSteps[id]).forEach((id) => markDone(id, true));
  };
  const close = () => {
    settle();
    if (profile.campusStatus === 'accepted' && before !== 'accepted') {
      haptics.success();
      celebrate();
    }
    router.back();
  };
  const last = answer && i === total - 1;
  const closeNow = useEffectEvent(close);
  useEffect(() => {
    if (!chosen) return;
    const timer = setTimeout(() => {
      setChosen(false);
      if (last) return closeNow();
      setDir(1);
      setI((n) => n + 1);
    }, ADVANCE_MS);
    return () => clearTimeout(timer);
  }, [chosen, last]);
  const go = (to: number) => {
    const d = to > i ? 1 : -1;
    setChosen(false);
    setDir(d);
    setI(to);
  };
  const next = () => {
    haptics.press();
    if (last) close();
    else if (i < total) go(i + 1);
  };
  const choose = (patch: Partial<Profile>) => {
    update(patch);
    if (!reader) setChosen(true);
  };
  const back = () => (i ? go(i - 1) : router.back());

  const finish = async (enableNotifs: boolean) => {
    settle();
    if (enableNotifs && Platform.OS !== 'web') {
      try {
        const res = await Notifications.requestPermissionsAsync();
        update({ notificationsEnabled: res.granted });
      } catch {
        update({ notificationsEnabled: false });
      }
    }
    router.replace({ pathname: '/(onboarding)/loading', params: { role: 'student' } });
  };

  const texts = COPY[q];
  const copy = here && 'here' in texts ? texts.here : texts.key;

  const canContinue = {
    country: !!profile.country,
    hometown: true,
    level: !!profile.studyLevel,
    campus: !!profile.campusStatus,
    city: !here || !!profile.destinationCity,
    date: !!profile.arrivalDate || (!here && unknownDate),
    housing: !!profile.housing,
    concerns: true,
    reminders: true,
  }[q];

  const upcoming = j.upcoming.flatMap((x) => (x.kind === 'official' ? [x] : [])).slice(0, 3);

  const toggleConcern = (c: Concern) => update({ concerns: profile.concerns.includes(c) ? profile.concerns.filter((x) => x !== c) : [...profile.concerns, c] });

  return (
    <QuestionScreen
      id={i}
      stage={{
        country: profile.country,
        from: profile.originCity,
        to: profile.destinationCity,
        flight: !here && questions.includes('city') && i >= questions.indexOf('city'),
        here: here && i >= questions.indexOf('level'),
        progress: i / total,
      }}
      overline={i < total ? t('onboarding.step', { n: i + 1, total }) : t('onboarding.lastStep')}
      title={t(`onboarding.student.${copy}`)}
      text={t(`onboarding.student.${copy}Text`)}
      step={i}
      total={total}
      from={dir * side}
      onBack={back}
      footer={
        // Rien à valider tant qu'aucune réponse n'est donnée : pas de bouton gris.
        i < total ? (
          canContinue ? (
            <Animated.View entering={rise()}>
              <Button
                label={q !== 'concerns' ? t('common.continue') : profile.concerns.length ? t('onboarding.student.setup') : t('onboarding.student.skip')}
                icon={<ArrowRight size={18} color="#fff" />}
                onPress={next}
              />
            </Animated.View>
          ) : undefined
        ) : (
          <View style={{ gap: 4 }}>
            <Button label={t('onboarding.student.enableReminders')} icon={<BellRing size={18} color="#fff" />} onPress={() => finish(true)} />
            <Button label={t('onboarding.student.later')} variant="ghost" onPress={() => finish(false)} />
          </View>
        )
      }
    >
      {q === 'country' && <CountryPicker value={profile.country} onChange={(v) => choose(v.country === profile.country ? {} : v)} />}

      {q === 'hometown' && <HomeCityPicker country={profile.country} city={profile.originCity} onPick={(originCity) => choose({ originCity })} onType={(originCity) => update({ originCity })} />}

      {q === 'level' && (
        <Tiles<StudyLevel>
          value={profile.studyLevel}
          onChange={(v) => choose({ studyLevel: v })}
          options={[
            ['bac', t('onboarding.student.bac'), t('onboarding.student.bacText'), 'leaf', 'green'],
            ['licence', t('onboarding.student.licence'), t('onboarding.student.licenceText'), 'book', 'blue'],
            ['master', t('onboarding.student.master'), t('onboarding.student.masterText'), 'cap', 'violet'],
            ['doctorat', t('onboarding.student.doctorat'), t('onboarding.student.doctoratText'), 'flask', 'amber'],
          ]}
        />
      )}

      {q === 'campus' && (
        <Tiles<CampusStatus | 'waiting'>
          value={waiting && profile.campusStatus === 'in_progress' ? 'waiting' : profile.campusStatus === 'enrolled' ? 'accepted' : profile.campusStatus}
          onChange={(v) => {
            setWaiting(v === 'waiting');
            const campusStatus = v === 'waiting' ? 'in_progress' : v;
            // Au départ, sans réponse d'une école, on ne garde pas une ville choisie avant de changer d'avis.
            choose(answer || v === 'accepted' ? { campusStatus } : { campusStatus, destinationCity: null, arrivalDate: null, housing: null });
          }}
          options={[
            ['not_started', t('onboarding.student.notStarted'), t('onboarding.student.notStartedText'), 'compass', 'blue'],
            ['in_progress', t('onboarding.student.inProgress'), t('onboarding.student.inProgressText'), 'book', 'violet'],
            ['waiting', t('onboarding.student.waiting'), t('onboarding.student.waitingText'), 'hourglass', 'amber'],
            ['accepted', t('onboarding.student.accepted'), t('onboarding.student.acceptedText'), 'star', 'green'],
          ]}
        />
      )}

      {q === 'city' && <CityPicker allowUnknown={!here} value={profile.destinationCity} onChange={(c) => update({ destinationCity: c })} />}

      {q === 'date' && (
        <>
          <Calendar
            selected={profile.arrivalDate ? new Date(profile.arrivalDate) : null}
            initialMonth={profile.arrivalDate ? new Date(profile.arrivalDate) : here ? new Date() : new Date(new Date().getFullYear() + (new Date().getMonth() >= 8 ? 1 : 0), 8, 1)}
            minDate={here ? undefined : new Date()}
            maxDate={here ? new Date() : undefined}
            onSelect={(d) => {
              setUnknownDate(false);
              update({ arrivalDate: toISODate(d) });
            }}
          />
          {!here && (
            <GlassChoice
              shape="row"
              title={t('cityPicker.unknown')}
              text={t('onboarding.student.unknownDateText')}
              icon={(lit) => <GlassIcon name="compass" size={52} color={lit ? aurora.electric : HUES.violet} onMatter={lit} lit={lit} assemble={160} />}
              selected={unknownDate && !profile.arrivalDate}
              onPress={() => {
                setUnknownDate(true);
                update({ arrivalDate: null });
              }}
            />
          )}
        </>
      )}

      {q === 'housing' && (
        <Tiles<HousingStatus>
          shape="row"
          value={profile.housing}
          onChange={(v) => choose({ housing: v })}
          options={[
            ['none', t('housingStatus.none'), t('onboarding.student.noneText'), 'compass', 'blue'],
            ['searching', t('housingStatus.searching'), t('onboarding.student.searchingText'), 'lens', 'amber'],
            ['found', t('onboarding.student.found'), t('onboarding.student.foundText'), 'home', 'green'],
          ]}
        />
      )}

      {q === 'concerns' && (
        <View style={styles.grid}>
          {CONCERNS.map((c, k) => (
            <GlassChoice
              key={c}
              multiple
              title={concernLabel(c)}
              icon={(lit) => <GlassIcon name={CONCERN_GLYPH[c]} size={50} color={lit ? aurora.electric : HUES[CONCERN_HUE[c]]} onMatter={lit} lit={lit} assemble={120 + k * 45} />}
              selected={profile.concerns.includes(c)}
              onPress={() => toggleConcern(c)}
              style={[styles.half, { minHeight: 112 }]}
            />
          ))}
        </View>
      )}

      {/* Ses vraies prochaines étapes, tirées de ses réponses : pas un exemple. */}
      {q === 'reminders' &&
        upcoming.map((item, k) => (
          <Animated.View key={item.step.id} entering={rise(160 + k * 90)} style={[styles.next, { backgroundColor: c.card, borderColor: c.line }]}>
            <GlassIcon name="bell" size={46} color={HUES.amber} assemble={260 + k * 110} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="caption" color={c.electric}>
                {relativeDays(item.date)}
              </Text>
              <Text variant="bodyStrong">{item.step.title}</Text>
            </View>
          </Animated.View>
        ))}
    </QuestionScreen>
  );
}

type TilesProps<V extends string> = { value: V | null; onChange: (v: V) => void; options: [V, string, string, GlyphName, keyof typeof HUES][]; shape?: 'tile' | 'row' };

/** Un choix unique : deux plaques par ligne, ou une par ligne. */
function Tiles<V extends string>({ value, onChange, options, shape = 'tile' }: TilesProps<V>) {
  return (
    <View style={styles.grid} accessibilityRole="radiogroup">
      {options.map(([v, title, text, glyph, hue], k) => (
        <Animated.View key={v} entering={enter(k + 1)} style={shape === 'row' ? { width: '100%' } : styles.half}>
          <GlassChoice
            shape={shape}
            title={title}
            text={text}
            icon={(lit) => <GlassIcon name={glyph} size={shape === 'row' ? 56 : 62} color={lit ? aurora.electric : HUES[hue]} onMatter={lit} lit={lit} assemble={140 + k * 70} />}
            selected={value === v}
            onPress={() => onChange(v)}
            style={shape === 'row' ? undefined : { flex: 1 }}
          />
        </Animated.View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  half: { width: '48%', flexGrow: 1 },
  next: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 12, borderRadius: radius.xl, borderWidth: 1 },
});
