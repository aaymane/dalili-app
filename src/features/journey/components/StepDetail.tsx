import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { LinearGradient } from 'expo-linear-gradient';
import { BookOpen, CalendarClock, Check, CircleDot, Clock, Heart, ShieldAlert, Sparkles, UsersRound } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';

import { Button } from '@/components/ui/Button';
import { ArrowUpRight, ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { StatusPill, Tag } from '@/components/ui/Tag';
import { Text } from '@/components/ui/Text';
import { readMinutes } from '@/data/content';
import { useContent, useGuide } from '@/data/hooks';
import { openTerm } from '@/features/guides/components/GlossarySheet';
import { DocumentsCard, FaqList, FigureList, KeyFactsCard, SourcesCard } from '@/features/guides/components/GuideParts';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth, formatLong } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

import { stampLine } from '../passport';
import { useStep } from '../steps';
import { useJourney, useJourneyStore } from '../store';
import { StampBurst } from './InkStamp';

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
  const openGuide = (slug: string) => close(() => router.push({ pathname: '/(app)/guide/[id]', params: { id: slug } }));
  const ask = (q: string) => close(() => router.navigate({ pathname: '/(app)/(tabs)/ia', params: { q } }));

  return {
    step,
    item,
    done,
    current,
    late,
    guide,
    stamp,
    otherGuides: step.guides
      .slice(1)
      .map((slug) => manifest.guides.find((g) => g.slug === slug))
      .filter((g) => !!g),
    safety: journey.safety.stepIds.includes(step.id) ? journey.safety : null,
    openGuide,
    ask,
    openMentors: () => close(() => router.navigate('/(app)/(tabs)/explorer')),
    actLabel: step.action.url ? t('step.officialSite') : guide ? t('step.readGuide') : t('step.ai'),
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
            {item ? (late ? t('step.lateOn', { date: formatDayMonth(item.date) }) : t('step.forYou', { date: formatLong(item.date) })) : step.when}
          </Text>
        </View>
      </Animated.View>

      <Animated.View entering={rise(delay + 45)} style={{ gap: 8 }}>
        <Text variant="body">{step.oneLiner}</Text>
        <Text variant="body" color={c.subtle}>
          {step.why}
        </Text>
        <View style={styles.reassure}>
          <Heart size={14} color={c.electric} />
          <Text variant="small" color={c.subtle} style={{ flex: 1 }}>
            <Text variant="smallStrong" color={c.electric}>
              {t('step.reassureA')}{' '}
            </Text>
            {t('step.reassureB')}
          </Text>
        </View>
      </Animated.View>

      {step.figures.length ? (
        <Animated.View entering={rise(delay + 90)}>
          <FigureList figures={step.figures} />
        </Animated.View>
      ) : null}

      {/* Comment faire : une frise numérotée, du premier geste au dernier. */}
      <Animated.View entering={rise(delay + 130)} style={{ gap: 12 }}>
        <Text variant="h3">{t('step.how')}</Text>
        <View>
          {step.howTo.map((h, i) => (
            <View key={h.title} style={styles.how}>
              <View style={{ alignItems: 'center' }}>
                <View style={styles.num}>
                  <Text variant="smallStrong" color={c.onAccent}>
                    {i + 1}
                  </Text>
                </View>
                {i < step.howTo.length - 1 ? <View style={styles.rail} /> : null}
              </View>
              <View style={{ flex: 1, gap: 2, paddingBottom: i < step.howTo.length - 1 ? 18 : 0 }}>
                <Text variant="bodyStrong">{h.title}</Text>
                <Text variant="small" color={c.subtle}>
                  {h.detail}
                </Text>
              </View>
            </View>
          ))}
        </View>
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

      {guide ? (
        <View style={{ gap: 14 }}>
          <View style={{ gap: 10 }}>
            <Text variant="h3">{t('step.fromGuide')}</Text>
            <PressableScale onPress={() => s.openGuide(guide.slug)} style={styles.guide} accessibilityRole="link">
              <BookOpen size={18} color={c.electric} />
              <View style={{ flex: 1 }}>
                <Text variant="smallStrong">{guide.title}</Text>
                <Text variant="caption" color={c.muted}>
                  {t('step.readTime', { n: readMinutes(guide.readTime) })}
                </Text>
              </View>
              <ChevronRight size={16} color={c.muted} />
            </PressableScale>
            {!step.hasCountryGuide ? (
              <Text variant="caption" color={c.subtle}>
                {t('step.countryGuideSoon')}
              </Text>
            ) : null}
          </View>
          <KeyFactsCard guide={guide} />
          <FaqList faq={guide.faq} limit={3} />
          <SourcesCard guide={guide} />
        </View>
      ) : null}

      {s.otherGuides.length ? (
        <View style={{ gap: 10 }}>
          <Text variant="h3">{t('step.further')}</Text>
          {s.otherGuides.map((g) => (
            <PressableScale key={g.slug} onPress={() => s.openGuide(g.slug)} style={styles.guide} accessibilityRole="link">
              <BookOpen size={18} color={c.subtle} />
              <Text variant="smallStrong" style={{ flex: 1 }}>
                {g.title}
              </Text>
              <ChevronRight size={16} color={c.muted} />
            </PressableScale>
          ))}
        </View>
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

/** Toujours visible : faire l'action, et la cocher une fois faite. Le contenu glisse dessous, en fondu. */
export function StepActions({ s, bottom, onStamped, delay = 0 }: { s: StepSheet; bottom: number; onStamped: () => void; delay?: number }) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  return (
    <Animated.View entering={rise(delay)} style={[styles.footer, { paddingBottom: Math.max(bottom, 14) }]} pointerEvents="box-none">
      <LinearGradient colors={[`${c.card}00`, c.card]} style={styles.fade} pointerEvents="none" />
      <View style={styles.footerRow}>
        <View style={{ flex: 1.15 }}>
          <Button label={s.actLabel} onPress={s.act} icon={<ArrowUpRight size={18} color={c.onAccent} />} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={s.done ? t('step.undo') : t('step.markDone')}
            variant="secondary"
            iconLeft={s.done ? undefined : <Check size={18} color={c.success} strokeWidth={3} />}
            onPress={() => s.markDone(onStamped)}
          />
        </View>
      </View>
    </Animated.View>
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
  reassure: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 4 },
  how: { flexDirection: 'row', gap: 14 },
  num: { width: 28, height: 28, borderRadius: 14, backgroundColor: c.electric, alignItems: 'center', justifyContent: 'center' },
  rail: { flex: 1, width: 2, marginVertical: 4, borderRadius: 1, backgroundColor: c.electricSoft },
  term: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, backgroundColor: c.electricSoft },
  guide: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.lg, borderWidth: 1.5, borderColor: c.line },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 22, paddingTop: 10, backgroundColor: c.card },
  fade: { position: 'absolute', left: 0, right: 0, top: -28, height: 28 },
  footerRow: { flexDirection: 'row', gap: 10, maxWidth: 620, width: '100%', alignSelf: 'center' },
  stampLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', paddingBottom: 120, paddingHorizontal: 24 },
}));
