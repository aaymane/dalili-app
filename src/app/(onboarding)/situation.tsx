import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlobeStage } from '@/components/brand/GlobeStage';
import { GlassIcon } from '@/components/material/GlassIcon';
import type { GlyphName } from '@/components/material/glass-icon-shapes';
import { ChevronRight } from '@/components/ui/DirIcons';
import { GlassChoice } from '@/components/ui/GlassChoice';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/features/profile/store';
import type { Profile } from '@/features/profile/types';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

type Case = 'leaving' | 'arrived' | 'helping';

/** Le temps de voir la plaque s'allumer avant de changer d'écran. */
const GO_MS = 300;

/** « Où en es-tu ? » — trois cas, pas plus : je pars, je viens d'arriver, je veux aider. */
export default function Situation() {
  const insets = useSafeAreaInsets();
  const update = useProfile((s) => s.update);
  const arrivalDate = useProfile((s) => s.profile.arrivalDate);
  const [picked, setPicked] = useState<Case | null>(null);
  const t = useT();

  // De retour sur l'écran : tout est éteint, prêt pour un autre choix.
  useFocusEffect(useCallback(() => () => setPicked(null), []));

  const go = (which: Case, patch: Partial<Profile>, to: Href) => {
    if (picked) return;
    setPicked(which);
    update(patch);
    setTimeout(() => router.push(to), GO_MS);
  };
  // Une date qui ne va plus avec le cas choisi (retour en arrière) est oubliée.
  const past = !!arrivalDate && new Date(arrivalDate) <= new Date();
  const student = { activeRole: 'student', roles: ['student'] } satisfies Partial<Profile>;

  const cases: { id: Case; icon: GlyphName; title: string; text: string; onPress: () => void }[] = [
    {
      id: 'leaving',
      icon: 'plane',
      title: t('onboarding.situation.abroad'),
      text: t('onboarding.situation.abroadText'),
      onPress: () => go('leaving', { ...student, situation: 'abroad', ...(past ? { arrivalDate: null } : {}) }, '/(onboarding)/student-setup'),
    },
    {
      id: 'arrived',
      icon: 'pin',
      title: t('onboarding.situation.arrived'),
      text: t('onboarding.situation.arrivedText'),
      onPress: () => go('arrived', { ...student, situation: 'in_france', campusStatus: null, ...(past ? {} : { arrivalDate: null }) }, '/(onboarding)/student-setup'),
    },
    {
      id: 'helping',
      icon: 'people',
      title: t('onboarding.situation.inFrance'),
      text: t('onboarding.situation.inFranceText'),
      onPress: () => go('helping', { situation: 'in_france' }, '/(onboarding)/mentor-setup'),
    },
  ];

  return (
    <View style={{ flex: 1 }}>
      <GlobeStage at={0.24} />
      <View pointerEvents="box-none" style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + 20 }}>
        <Animated.View entering={rise(120)} style={styles.hero} pointerEvents="none">
          <Text variant="hero" color="#fff" style={{ fontSize: 34, lineHeight: 40 }}>
            {t('onboarding.situation.title')}
          </Text>
          <Text variant="small" color="rgba(255,255,255,0.78)">
            {t('onboarding.situation.text')}
          </Text>
        </Animated.View>
        <View style={styles.list}>
          {cases.map((x, i) => (
            <Animated.View key={x.id} entering={rise(240 + i * 70)}>
              <GlassChoice
                night
                shape="row"
                title={x.title}
                text={x.text}
                icon={(lit) => <GlassIcon name={x.icon} size={58} color={aurora.electric} onMatter lit={lit} assemble={320 + i * 90} />}
                right={<ChevronRight size={18} color="rgba(255,255,255,0.6)" />}
                selected={picked === x.id}
                onPress={x.onPress}
                style={{ minHeight: 88 }}
              />
            </Animated.View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, justifyContent: 'flex-end', gap: 8, paddingHorizontal: 22, paddingBottom: 24 },
  list: { gap: 12, paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' },
});
