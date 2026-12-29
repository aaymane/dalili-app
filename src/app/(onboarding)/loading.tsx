import { router, useLocalSearchParams } from 'expo-router';
import { Check } from '@/components/icons';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { placeFor, startOf } from '@/components/brand/Globe';
import { GlobeStage } from '@/components/brand/GlobeStage';
import { celebrate } from '@/components/feedback/Confetti';
import { Text } from '@/components/ui/Text';
import { syncProfile } from '@/features/profile/api';
import { useJourney } from '@/features/journey/store';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { useTheme } from '@/theme/scheme';
import { pop, rise } from '@/theme/motion';
import { aurora } from '@/theme/tokens';
import { track } from '@/lib/analytics';

/** « Je prépare ton arrivée à Paris… » — construction animée de l'espace perso. */
export default function Loading() {
  const { c } = useTheme();
  const { role = 'student' } = useLocalSearchParams<{ role: 'student' | 'mentor' }>();
  const insets = useSafeAreaInsets();
  const profile = useProfile((s) => s.profile);
  const complete = useProfile((s) => s.completeOnboarding);
  const steps = useJourney().total;
  const [done, setDone] = useState(-1);
  const t = useT();

  const city = profile.destinationCity ?? profile.mentorCity;
  const title = role === 'mentor' ? t('onboarding.loading.titleMentor') : city ? t('onboarding.loading.titleCity', { city }) : t('onboarding.loading.title');
  const items =
    role === 'mentor'
      ? [t('onboarding.loading.mentor1'), t('onboarding.loading.mentor2', { city: city ?? t('onboarding.loading.yourCity') }), t('onboarding.loading.mentor3'), t('onboarding.loading.space')]
      : [t('onboarding.loading.student1'), t('onboarding.loading.student2', { count: steps }), t('onboarding.loading.student3'), t('onboarding.loading.space')];

  // Le vrai trajet : du départ connu vers la ville choisie. Il avance avec les étapes de la préparation.
  const [routes] = useState(() => [{ from: startOf(profile.country, profile.originCity), to: placeFor(city, 'Paris') }]);

  useEffect(() => {
    syncProfile(profile).catch(() => {});
    const timers = items.map((_, k) =>
      setTimeout(() => {
        setDone(k);
        haptics.select();
      }, 700 + k * 750),
    );
    const end = setTimeout(() => {
      haptics.success();
      celebrate();
      complete();
      track('onboarding_completed', { role });
      // « Devenir mentor » : l'espace s'ouvre, puis la candidature (charte + documents) par-dessus.
      if (role === 'mentor') setTimeout(() => router.push('/(app)/devenir-mentor'), 600);
    }, 700 + items.length * 750 + 500);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(end);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1 }}>
      <GlobeStage at={0.3} routes={routes} progress={(done + 1) / items.length} />
      <View pointerEvents="box-none" style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + 40 }}>
      <View style={styles.hero} pointerEvents="none">
        <Animated.View entering={rise(150)} style={{ gap: 8 }}>
          <Text variant="overline" color={aurora.glacier}>
            DALILI
          </Text>
          <Text variant="hero" color="#fff" style={{ fontSize: 34, lineHeight: 40 }}>
            {title}
          </Text>
        </Animated.View>
      </View>
      <View style={{ gap: 12, paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        {items.map((label, k) => {
          const state = k <= done ? 'done' : k === done + 1 ? 'active' : 'idle';
          return (
            <Animated.View key={k} entering={rise(250 + k * 90)} style={[styles.row, state === 'active' && styles.rowActive]}>
              <View style={[styles.bullet, state === 'done' && { backgroundColor: c.success, borderColor: c.success }]}>
                {state === 'done' ? (
                  <Animated.View entering={pop()}>
                    <Check size={12} color="#fff" strokeWidth={3.5} />
                  </Animated.View>
                ) : state === 'active' ? (
                  <View style={styles.activeDot} />
                ) : null}
              </View>
              <Text variant="smallStrong" color={state === 'idle' ? 'rgba(255,255,255,0.6)' : '#fff'} style={{ flex: 1 }}>
                {label}
              </Text>
              {state === 'active' && <ActivityIndicator size="small" color="#7FA6FF" />}
            </Animated.View>
          );
        })}
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 22, paddingBottom: 26 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 54, paddingHorizontal: 16, borderRadius: 16, backgroundColor: 'rgba(120,165,255,0.10)', borderWidth: 1, borderColor: 'rgba(170,205,255,0.14)' },
  rowActive: { borderColor: 'rgba(91,139,255,0.7)', backgroundColor: 'rgba(91,139,255,0.12)' },
  bullet: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  activeDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#7FA6FF' },
});
