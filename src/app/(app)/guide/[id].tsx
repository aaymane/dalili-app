import { router, useLocalSearchParams } from 'expo-router';
import { ArrowDown, Bookmark, Clock, Languages, ThumbsDown, ThumbsUp, WifiOff } from '@/components/icons';
import { useEffect, useRef, useState } from 'react';
import { View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { toast } from '@/components/feedback/Toast';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { Button } from '@/components/ui/Button';
import { ArrowRight, ChevronLeft } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { readMinutes } from '@/data/content';
import { useGuide } from '@/data/hooks';
import { useLocalDb } from '@/data/local-db';
import { categoryLabel, categoryOf } from '@/features/guides/categories';
import { FaqList, GuideBlockView, KeyFactsCard, SourcesCard } from '@/features/guides/components/GuideParts';
import { GuideHeroImage } from '@/features/guides/components/GuideCover';
import { coverOf } from '@/features/guides/covers';
import { isStarted } from '@/features/guides/reading';
import { useSteps } from '@/features/journey/steps';
import { useCurrentLanguage, useT } from '@/i18n';
import { formatFullDate } from '@/lib/date';
import { typo } from '@/lib/typo';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { aurora, radius } from '@/theme/tokens';
import { leave, rise } from '@/theme/motion';
import { track } from '@/lib/analytics';

/** Lecteur de guide : le guide du site, rendu en natif, avec sa source et sa date de mise à jour. */
export default function GuideReader() {
  const { c: colors } = useTheme();
  const styles = useStyles();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const { data: g, isLoading, isFallback } = useGuide(id);
  const steps = useSteps();
  const saved = useLocalDb((s) => s.savedGuides.includes(id));
  const toggleSaved = useLocalDb((s) => s.toggleSavedGuide);
  const markRead = useLocalDb((s) => s.markGuideRead);
  const [feedback, setFeedback] = useState<boolean | null>(null);
  const t = useT();
  const language = useCurrentLanguage();
  // Où tu en étais en ouvrant : on propose d'y retourner, on n'y saute pas de force.
  const [from] = useState(() => useLocalDb.getState().readingAt[id]);
  const [resume, setResume] = useState(() => isStarted(from));
  const goTo = useSharedValue(-1);
  const max = useRef(1);
  const viewport = useRef(0);
  const part = useRef(0);
  // La place est gardée une fois, en quittant : rien ne s'écrit pendant la lecture.
  useEffect(
    () => () => {
      if (part.current > 0) useLocalDb.getState().setReadingAt(id, part.current);
    },
    [id],
  );
  const p = useSharedValue(0);
  const bar = useAnimatedStyle(() => ({ width: `${p.value * 100}%` }));
  useEffect(() => {
    if (id) track('guide_opened', { slug: id });
  }, [id]);

  if (!g) {
    return (
      <Screen
        padded={false}
        backdrop={<NightSky part={0.4} />}
        header={
          <SchemeContext value="dark">
            <AppHeader back hideActions />
          </SchemeContext>
        }>
        <View style={{ height: 40 }} />
        <ArcSheet deep style={styles.empty}>
          <Text variant="h2" align="center">
            {isLoading ? t('guide.opening') : t('guide.notFound')}
          </Text>
          {!isLoading ? (
            <Text variant="body" color={colors.subtle} align="center">
              {t('guide.notFoundText')}
            </Text>
          ) : null}
          {!isLoading ? <Button label={t('guide.seeAll')} onPress={() => router.replace('/(app)/(tabs)/explorer?tab=guides')} /> : null}
        </ArcSheet>
      </Screen>
    );
  }

  const cat = categoryOf(g.category);
  const step = steps.find((s) => s.guides.includes(g.slug));

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    max.current = Math.max(1, contentSize.height - layoutMeasurement.height);
    const now = Math.min(1, Math.max(0, contentOffset.y / max.current));
    p.set(withTiming(now, { duration: 80 }));
    part.current = now;
    if (resume && now > 0.03) setResume(false);
    if (now > 0.92) markRead(g.slug);
  };

  return (
    <Screen
      backdrop={
        <>
          <NightSky part={0.62} />
          <GuideHeroImage slug={g.slug} />
        </>
      }
      padded={false}
      scrollProps={{
        onScroll,
        scrollEventThrottle: 16,
        onLayout: (e) => (viewport.current = e.nativeEvent.layout.height),
        onContentSizeChange: (_w, h) => (max.current = Math.max(1, h - viewport.current)),
      }}
      goTo={goTo}
      footer={
        resume ? (
          <Animated.View entering={rise(300)} exiting={leave}>
            <Button
              label={t('guide.resume')}
              icon={<ArrowDown size={18} color="#fff" />}
              onPress={() => {
                setResume(false);
                goTo.set((from ?? 0) * max.current);
              }}
            />
          </Animated.View>
        ) : undefined
      }
      header={
        <View>
          <View style={styles.header}>
            <PressableScale onPress={() => router.back()} style={styles.round} accessibilityLabel={t('common.back')}>
              <ChevronLeft size={20} color="#fff" />
            </PressableScale>
            <PressableScale
              onPress={() => {
                toggleSaved(g.slug);
                toast(saved ? t('guide.unsaved') : t('guide.saved'));
              }}
              style={styles.round}
              accessibilityLabel={saved ? t('guide.unsaveA11y') : t('guide.saveA11y')}>
              <Bookmark size={20} color="#fff" fill={saved ? '#fff' : 'transparent'} />
            </PressableScale>
          </View>
          <View style={styles.track}>
            <Animated.View style={[styles.fill, bar]} />
          </View>
        </View>
      }>
      <Animated.View entering={rise()} style={[styles.title, coverOf(g.slug) !== undefined && { paddingTop: 176 }]}>
        <Text variant="smallStrong" color={aurora.glacier}>
          {categoryLabel(cat)}
        </Text>
        <Text variant="h1" color="#fff">
          {typo(g.title)}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Clock size={14} color="rgba(255,255,255,0.84)" />
          <Text variant="small" color="rgba(255,255,255,0.84)">
            {t('guide.meta', { n: readMinutes(g.readTime), date: formatFullDate(g.updatedDate) })}
          </Text>
        </View>
      </Animated.View>
      <ArcSheet deep>
      <View style={[styles.body, { paddingBottom: insets.bottom + 24 }]}>
        {language !== 'fr' ? (
          <View style={styles.offline}>
            <Languages size={16} color={colors.subtle} />
            <Text variant="caption" color={colors.subtle} style={{ flex: 1 }}>
              {t('guide.frenchOnly')}
            </Text>
          </View>
        ) : null}
        {isFallback ? (
          <View style={styles.offline}>
            <WifiOff size={16} color={colors.subtle} />
            <Text variant="caption" color={colors.subtle} style={{ flex: 1 }}>
              {t('guide.offline')}
            </Text>
          </View>
        ) : null}
        <Animated.View entering={rise(60)} style={styles.summary}>
          <Text variant="body">{g.summary}</Text>
        </Animated.View>
        <Animated.View entering={rise(120)}>
          <KeyFactsCard guide={g} />
        </Animated.View>
        {g.blocks.map((b, i) => (
          <GuideBlockView key={i} b={b} />
        ))}
        <FaqList faq={g.faq} />
        <SourcesCard guide={g} />
        <Text variant="caption" color={colors.muted}>
          {t('guide.disclaimer')}
        </Text>
        {step ? (
          <Button
            label={t('guide.goToStep', { title: step.title })}
            icon={<ArrowRight size={18} color="#fff" />}
            onPress={() => router.push({ pathname: '/(app)/etape/[id]', params: { id: step.id } })}
          />
        ) : null}
        <View style={styles.feedback}>
          <Text variant="bodyStrong">{t('guide.helpful')}</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <PressableScale
              haptic="select"
              accessibilityLabel={t('guide.yesA11y')}
              onPress={() => {
                setFeedback(true);
                toast(t('guide.thanks'));
              }}
              style={[styles.thumb, feedback === true && { backgroundColor: colors.successSoft, borderColor: colors.success }]}>
              <ThumbsUp size={18} color={feedback === true ? colors.success : colors.subtle} />
            </PressableScale>
            <PressableScale
              haptic="select"
              accessibilityLabel={t('guide.noA11y')}
              onPress={() => {
                setFeedback(false);
                toast(t('guide.improve'), 'info');
              }}
              style={[styles.thumb, feedback === false && { backgroundColor: colors.dangerSoft, borderColor: colors.danger }]}>
              <ThumbsDown size={18} color={feedback === false ? colors.danger : colors.subtle} />
            </PressableScale>
          </View>
        </View>
      </View>
      </ArcSheet>
    </Screen>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  header: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 8 },
  round: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(168,199,255,0.28)', backgroundColor: 'rgba(6,11,34,0.46)', alignItems: 'center', justifyContent: 'center' },
  track: { height: 3, backgroundColor: 'rgba(168,199,255,0.18)', marginHorizontal: 20, borderRadius: 2, overflow: 'hidden' },
  // L'aube : la part lue, comme sur la carte du guide dans Explorer.
  fill: { height: 3, borderRadius: 2, backgroundColor: aurora.dawn },
  title: { gap: 8, paddingHorizontal: 22, paddingTop: 10, paddingBottom: 12, maxWidth: 680, width: '100%', alignSelf: 'center' },
  body: { paddingHorizontal: 22, gap: 16, paddingTop: 10, maxWidth: 680, width: '100%', alignSelf: 'center' },
  summary: { padding: 16, borderRadius: radius.lg, backgroundColor: c.electricSoft },
  offline: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: radius.md, backgroundColor: c.surface },
  empty: { minHeight: 560, paddingTop: 60, gap: 14, paddingHorizontal: 24 },
  feedback: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: radius.xl, backgroundColor: c.surface, ...shadow.sm },
  thumb: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, borderColor: c.line, alignItems: 'center', justifyContent: 'center' },
}));
