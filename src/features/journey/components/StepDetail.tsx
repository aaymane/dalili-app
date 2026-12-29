import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import { CalendarClock, Check, CircleDot, Clock, ShieldAlert, Sparkles, UsersRound } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { ArrowRight, ArrowUpRight, ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { StatusPill, Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { readMinutes } from '@/data/content';
import { useContent, useGuide } from '@/data/hooks';
import { openTerm } from '@/features/guides/components/GlossarySheet';
import { GuideThumb } from '@/features/guides/components/GuideCover';
import { DocumentsCard, FigureList, SourcesCard } from '@/features/guides/components/GuideParts';
import { useProfile } from '@/features/profile/store';
import { currentLanguage, useT } from '@/i18n';
import { daysFromToday, formatDayMonth, formatLong } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { typo } from '@/lib/typo';
import { rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

import { stampLine } from '../passport';
import { useStep } from '../steps';
import { useJourney, useJourneyStore } from '../store';
import { HowTo } from './HowTo';
import { StampBurst } from './InkStamp';

/** Toujours le même tableau vide : un sélecteur ne doit jamais en créer un nouveau. */
const NO_TICKS: number[] = [];

/** Refermer la fiche, puis (une fois refermée) aller ailleurs : un guide, l'IA, les mentors. */
export type CloseSheet = (then?: () => void) => void;

/**
 * Tout ce que la fiche d'une démarche sait et fait, partagé par ses deux formes : la fiche qui naît de la carte
 * de l'accueil (`morph/StepMorphHost.tsx`) et la feuille de la route `etape/[id]` (liens, notifications, liste).
 */
export function useStepSheet(id: string, close: CloseSheet) {
  const step = useStep(id);
  const j = useJourney();
  const toggle = useJourneyStore((s) => s.toggle);
  const ticks = useJourneyStore((s) => s.ticks[id] ?? NO_TICKS);
  const toggleTick = useJourneyStore((s) => s.toggleTick);
  const doneAt = useJourneyStore((s) => s.doneAt[id]);
  const profile = useProfile((s) => s.profile);
  const [stamp, setStamp] = useState<string | null>(null);
  const stampTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (stampTimer.current !== null) clearTimeout(stampTimer.current);
  }, []);
  const { data: guide } = useGuide(step?.guides[0]);
  const { data: manifest } = useContent('manifest');
  const { data: journey } = useContent('journey');
  const t = useT();
  if (!step) return null;

  const item = j.all.find((i) => i.kind === 'official' && i.step.id === id);
  const done = !!item?.done;
  const current = !!item?.current;
  const late = !!item && !done && daysFromToday(item.date) < 0;
  const next = j.current && j.current.step.id !== step.id ? j.current.step : null;
  const openGuide = (slug: string) => close(() => router.push({ pathname: '/(app)/guide/[id]', params: { id: slug } }));
  const ask = (q: string) => close(() => router.navigate({ pathname: '/(app)/(tabs)/ia', params: { q } }));

  return {
    step,
    item,
    done,
    /** Le jour où l'étape a été cochée (inconnu si l'app l'a déduite du profil). */
    doneAt: done ? doneAt : undefined,
    current,
    late,
    guide,
    stamp,
    ticks,
    tick: (i: number) => toggleTick(step.id, i),
    /** Tous les gestes sont cochés : il ne reste qu'à valider. */
    ready: !done && step.howTo.every((_, i) => ticks.includes(i)),
    /** Étape déjà faite : la suite du parcours. */
    openNext: next ? () => close(() => router.push({ pathname: '/(app)/etape/[id]', params: { id: next.id } })) : null,
    otherGuides: step.guides
      .slice(1)
      .map((slug) => manifest.guides.find((g) => g.slug === slug))
      .filter((g) => !!g),
    safety: journey.safety.stepIds.includes(step.id) ? journey.safety : null,
    openGuide,
    ask,
    openMentors: () => close(() => router.navigate('/(app)/(tabs)/explorer')),
    // Ce que le site fait faire (« Payer la CVEC ») ; ses libellés n'existent qu'en français.
    actLabel: step.action.url ? (currentLanguage() === 'fr' ? step.action.label : t('step.officialSite')) : guide ? t('step.readGuide') : t('step.ai'),
    act: () => (step.action.url ? WebBrowser.openBrowserAsync(step.action.url) : guide ? openGuide(guide.slug) : ask(step.title)),
    /**
     * « C'est fait » : le tampon se pose sur la fiche (impact au contact), on le lit, puis la fiche se referme.
     * Décocher : un simple toucher, la fiche reste ouverte.
     */
    markDone: (onStamped: () => void) => {
      if (stampTimer.current !== null) return;
      toggle(step.id, !done);
      if (done) return haptics.tap();
      setStamp(stampLine(profile, new Date(), step.tags[0]));
      stampTimer.current = setTimeout(onStamped, 950);
    },
  };
}

export type StepSheet = NonNullable<ReturnType<typeof useStepSheet>>;

/** Le sigle et le statut, au-dessus du titre. */
export function StepTags({ s }: { s: StepSheet }) {
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', flexWrap: 'wrap', flexShrink: 1 }}>
      <Tag label={s.step.tags.join(' · ')} />
      <StatusPill status={s.done ? 'done' : s.current ? 'current' : 'todo'} />
    </View>
  );
}

/**
 * Le corps de la fiche : le quoi, le pourquoi, le combien, le quand, puis le comment et l'aide. `delay` décale
 * la cascade (la fiche née d'une carte attend d'être presque posée).
 */
export function StepBody({ s, delay = 0 }: { s: StepSheet; delay?: number }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const { step, item, late, guide } = s;
  return (
    <>
      {/* L'essentiel d'un coup d'œil : combien de temps, et quand (une date passée le dit). */}
      <Animated.View entering={rise(delay)} style={styles.facts}>
        <View style={styles.fact}>
          <Clock size={14} color={c.subtle} />
          <Text variant="smallStrong" color={c.subtle}>
            {t('common.minutes', { n: step.minutes })}
          </Text>
        </View>
        <View style={[styles.fact, late && { backgroundColor: c.warningSoft }]}>
          <CalendarClock size={14} color={late ? c.warningInk : c.electric} />
          <Text variant="smallStrong" color={late ? c.warningInk : c.electric}>
            {s.doneAt ? t('step.doneOn', { date: formatDayMonth(s.doneAt) }) : item ? (late ? t('step.lateOn', { date: formatDayMonth(item.date) }) : t('step.forYou', { date: formatLong(item.date) })) : step.when}
          </Text>
        </View>
      </Animated.View>

      <Animated.View entering={rise(delay + 45)} style={{ gap: 8 }}>
        <Text variant="body">{step.oneLiner}</Text>
        <Text variant="body" color={c.subtle}>
          {step.why}
        </Text>
      </Animated.View>

      {step.figures.length ? (
        <Animated.View entering={rise(delay + 90)}>
          <FigureList figures={step.figures} short />
        </Animated.View>
      ) : null}

      <Animated.View entering={rise(delay + 130)}>
        <HowTo items={step.howTo} ticks={s.ticks} done={s.done} onTick={s.tick} />
      </Animated.View>

      {guide?.documents.length ? (
        <DocumentsCard documents={guide.documents} />
      ) : step.needs?.length ? (
        <Animated.View entering={rise(delay + 160)} style={{ gap: 8 }}>
          <Text variant="h3">{t('step.needs')}</Text>
          {step.needs.map((n) => (
            <View key={n} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <CircleDot size={14} color={c.electric} />
              <Text variant="body">{n}</Text>
            </View>
          ))}
        </Animated.View>
      ) : null}

      {step.terms?.length ? (
        <Animated.View entering={rise(delay + 180)} style={{ gap: 10 }}>
          <Text variant="h3">{t('step.terms')}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
            {step.terms.map((term) => (
              <PressableScale key={term} onPress={() => openTerm(term)} haptic="select" style={styles.term}>
                <Text variant="smallStrong" color={c.electric}>
                  {term}
                </Text>
              </PressableScale>
            ))}
          </View>
        </Animated.View>
      ) : null}

      {s.safety ? (
        <PressableScale onPress={() => s.openGuide(s.safety!.guide)} style={[styles.guide, { backgroundColor: c.warningSoft, borderColor: c.warningSoft }]}>
          <ShieldAlert size={18} color={c.warningInk} />
          <View style={{ flex: 1 }}>
            <Text variant="smallStrong" color={c.warningInk}>
              {s.safety.title}
            </Text>
            <Text variant="caption" color={c.warningInk}>
              {s.safety.oneLiner}
            </Text>
          </View>
          <ChevronRight size={16} color={c.warningInk} />
        </PressableScale>
      ) : null}

      {/* Le détail vit dans les guides (points clés, questions) : ici, la porte d'entrée et les sources. */}
      {guide ? (
        <View style={{ gap: 10 }}>
          <Text variant="h3">{t('step.fromGuide')}</Text>
          {[guide, ...s.otherGuides].map((g) => (
            <PressableScale key={g.slug} scaleTo={0.985} onPress={() => s.openGuide(g.slug)} style={styles.guide} accessibilityRole="link">
              <GuideThumb slug={g.slug} category={g.category} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text variant="bodyStrong" numberOfLines={3}>
                  {typo(g.title)}
                </Text>
                <Text variant="caption" color={c.muted}>
                  {t('step.readTime', { n: readMinutes(g.readTime) })}
                </Text>
              </View>
              <ChevronRight size={16} color={c.muted} />
            </PressableScale>
          ))}
          {!step.hasCountryGuide ? (
            <Text variant="caption" color={c.subtle}>
              {t('step.countryGuideSoon')}
            </Text>
          ) : null}
          <SourcesCard guide={guide} />
        </View>
      ) : null}

      <View style={{ gap: 10 }}>
        <Text variant="h3">{t('step.help')}</Text>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Button label={t('step.aMentor')} size="md" variant="secondary" iconLeft={<UsersRound size={16} color={c.navy} />} onPress={s.openMentors} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={t('step.ai')} size="md" variant="secondary" iconLeft={<Sparkles size={16} color={c.aiIndigo} />} onPress={() => s.ask(t('step.explain', { title: s.step.title }))} />
          </View>
        </View>
      </View>
    </>
  );
}

/**
 * Toujours visible, et toujours la bonne action en bleu : aller sur le site, puis valider quand tous les gestes sont
 * cochés, puis passer à l'étape suivante quand celle-ci est faite. Le contenu glisse dessous, en fondu.
 */
export function StepActions({ s, bottom, onStamped, delay = 0 }: { s: StepSheet; bottom: number; onStamped: () => void; delay?: number }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const arrow = <ArrowUpRight size={18} color={c.onAccent} />;
  const mark = () => s.markDone(onStamped);
  const act = { label: s.actLabel, onPress: s.act };
  const [main, side] =
    s.done && s.openNext
      ? [{ label: t('step.next'), onPress: s.openNext, icon: <ArrowRight size={18} color={c.onAccent} /> }, { label: t('step.undo'), onPress: mark, iconLeft: undefined }]
      : s.ready
        ? [{ label: t('step.markDone'), onPress: mark, icon: <Check size={20} color={c.onAccent} strokeWidth={3} /> }, { ...act, iconLeft: undefined }]
        : [{ ...act, icon: arrow }, { label: s.done ? t('step.undo') : t('step.markDone'), onPress: mark, iconLeft: s.done ? undefined : <Check size={18} color={c.success} strokeWidth={3} /> }];
  return (
    <Animated.View entering={rise(delay)} style={[styles.footer, { paddingBottom: Math.max(bottom, 14) }]} pointerEvents="box-none">
      <LinearGradient colors={[`${c.card}00`, c.card]} style={styles.fade} pointerEvents="none" />
      <View style={styles.footerRow}>
        <View style={{ flex: 1.5 }}>
          <Button label={main.label} onPress={main.onPress} icon={main.icon} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={side.label} variant="secondary" iconLeft={side.iconLeft} onPress={side.onPress} />
        </View>
      </View>
    </Animated.View>
  );
}

/** Une étape ouverte par un vieux lien ou une alerte, mais qui n'est plus au programme : on le dit, et on ramène au parcours. */
export function StepMissing() {
  const { c } = useTheme();
  const t = useT();
  return (
    <View style={{ flex: 1, padding: 26, paddingTop: 56, gap: 22, backgroundColor: c.card }}>
      <View style={{ gap: 8 }}>
        <Text variant="h2" align="center" accessibilityRole="header">
          {t('step.missing')}
        </Text>
        <Text variant="body" color={c.muted} align="center">
          {t('step.missingText')}
        </Text>
      </View>
      <Button
        label={t('step.seeAll')}
        onPress={() => {
          router.back();
          setTimeout(() => router.navigate('/(app)/parcours'), 250);
        }}
      />
    </View>
  );
}

/** Le tampon « FAIT » au milieu de la fiche, sur un voile : il se lit au lieu de se mêler au texte dessous. */
export function StepStampLayer({ s }: { s: StepSheet }) {
  const { c, tones } = useTheme();
  const styles = useStyles();
  const t = useT();
  if (!s.stamp) return null;
  return (
    <View style={styles.stampLayer} pointerEvents="none">
      <Animated.View entering={FadeIn.duration(180).reduceMotion(ReduceMotion.System)} style={StyleSheet.absoluteFill}>
        <View style={[StyleSheet.absoluteFill, { backgroundColor: c.card, opacity: 0.86 }]} />
      </Animated.View>
      <StampBurst size="lg" label={t('stamp.done')} line={s.stamp} ink={tones.green.ink} wear={{ paper: c.card, seed: 5 }} rotate={-7} />
    </View>
  );
}

const useStyles = makeStyles(({ c }) => ({
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: c.fill },
  term: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: c.electricSoft },
  guide: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.xl, borderWidth: 1.5, borderColor: c.line },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 22, paddingTop: 10, backgroundColor: c.card },
  fade: { position: 'absolute', left: 0, right: 0, top: -28, height: 28 },
  footerRow: { flexDirection: 'row', gap: 10, maxWidth: 620, width: '100%', alignSelf: 'center' },
  stampLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 120, paddingHorizontal: 24 },
}));
