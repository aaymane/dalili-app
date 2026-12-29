import { router } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Screen } from '@/components/layout/Screen';
import { BackOrb } from '@/components/ui/BackOrb';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';

/** Les textes sont dans `terms.items` (i18n), à partir de docs/legal/CGU-brouillon.md. */
const ITEMS = ['who', 'account', 'limits', 'ai', 'mentors', 'community', 'report', 'content', 'partners', 'law'] as const;

/** Conditions d'utilisation : lisibles avant de créer un compte (accueil, inscription) et depuis les réglages. */
export default function Conditions() {
  const { c } = useTheme();
  const t = useT();
  return (
    <Screen
      sky="student"
      title={t('terms.title')}
      text={t('terms.intro')}
      header={
        <View style={{ paddingHorizontal: 20 }}>
          <BackOrb onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
        </View>
      }>
      <Animated.View entering={rise()} style={{ gap: 24, paddingBottom: 32 }}>
        {ITEMS.map((key) => (
          <View key={key} style={{ gap: 6 }}>
            <Text variant="h3" accessibilityRole="header">
              {t(`terms.items.${key}.title`)}
            </Text>
            <Text variant="body" color={c.subtle}>
              {t(`terms.items.${key}.text`)}
            </Text>
          </View>
        ))}
      </Animated.View>
    </Screen>
  );
}
