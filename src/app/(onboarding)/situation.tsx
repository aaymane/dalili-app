import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Globe2, Home } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlobeStage } from '@/components/brand/GlobeStage';
import { ChevronRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { useTheme } from '@/theme/scheme';
import { rise } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

function SituationCard({ title, text, badge, colors, icon, onPress, delay }: { title: string; text: string; badge: string; colors: [string, string]; icon: ReactNode; onPress: () => void; delay: number }) {
  return (
    <Animated.View entering={rise(delay)}>
      <PressableScale onPress={onPress} haptic="press" style={styles.card}>
        <LinearGradient colors={colors} style={styles.tile}>
          {icon}
        </LinearGradient>
        <View style={{ flex: 1, gap: 4 }}>
          <Text variant="h3" color="#fff">
            {title}
          </Text>
          <Text variant="small" color="rgba(255,255,255,0.75)">
            {text}
          </Text>
          <View style={[styles.badge, { borderColor: colors[0] }]}>
            <View style={[styles.badgeDot, { backgroundColor: colors[0] }]} />
            <Text variant="caption" color={colors[0]} style={{ fontSize: 10.5, letterSpacing: 0.6 }}>
              {badge}
            </Text>
          </View>
        </View>
        <ChevronRight size={18} color="rgba(255,255,255,0.5)" />
      </PressableScale>
    </Animated.View>
  );
}

/** « Où vis-tu en ce moment ? » — aiguille vers le parcours Étudiant ou Mentor/Hôte. */
export default function Situation() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const update = useProfile((s) => s.update);
  const t = useT();
  return (
    <View style={{ flex: 1 }}>
      <GlobeStage at={0.3} />
      <View pointerEvents="box-none" style={{ flex: 1, paddingTop: insets.top, paddingBottom: insets.bottom + 20 }}>
      <View style={styles.hero} pointerEvents="none">
        <Animated.View entering={rise(120)} style={{ gap: 8 }}>
          <Text variant="overline" color={aurora.glacier}>
            DALILI
          </Text>
          <Text variant="hero" color="#fff" style={{ fontSize: 34, lineHeight: 40 }}>
            {t('onboarding.situation.title')}
          </Text>
          <Text variant="small" color="rgba(255,255,255,0.78)">
            {t('onboarding.situation.text')}
          </Text>
        </Animated.View>
      </View>
      <View style={{ gap: 14, paddingHorizontal: 20, maxWidth: 520, width: '100%', alignSelf: 'center' }}>
        <SituationCard
          title={t('onboarding.situation.abroad')}
          text={t('onboarding.situation.abroadText')}
          badge={t('onboarding.situation.abroadBadge')}
          colors={['#5B9DFF', '#245BFF']}
          icon={<Globe2 size={26} color="#fff" />}
          delay={250}
          onPress={() => {
            update({ situation: 'abroad', activeRole: 'student', roles: ['student'] });
            router.push('/(onboarding)/student-setup');
          }}
        />
        <SituationCard
          title={t('onboarding.situation.inFrance')}
          text={t('onboarding.situation.inFranceText')}
          badge={t('onboarding.situation.inFranceBadge')}
          colors={['#34D399', c.mentor]}
          icon={<Home size={26} color="#fff" />}
          delay={340}
          onPress={() => {
            update({ situation: 'in_france' });
            router.push('/(onboarding)/mentor-setup');
          }}
        />
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, justifyContent: 'flex-end', paddingHorizontal: 22, paddingBottom: 26 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 24,
    backgroundColor: 'rgba(120,165,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(170,205,255,0.24)',
  },
  tile: { width: 56, height: 56, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, marginTop: 4 },
  badgeDot: { width: 6, height: 6, borderRadius: 3 },
});
