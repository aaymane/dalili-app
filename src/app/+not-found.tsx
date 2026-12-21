import { router } from 'expo-router';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CrystalLogo } from '@/components/brand/CrystalLogo';
import { NightBackground } from '@/components/layout/NightBackground';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { enter } from '@/theme/motion';

/** Un lien qui ne mène nulle part (ancien lien partagé, notification périmée) : on le dit, et on ramène à l'accueil. */
export default function NotFound() {
  const t = useT();
  return (
    <View style={{ flex: 1 }}>
      <NightBackground dawn={0.5} at={0.46} />
      <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 14 }}>
        <Animated.View entering={enter(0)} style={{ alignItems: 'center', marginBottom: 12 }}>
          <CrystalLogo size={132} />
        </Animated.View>
        <Animated.View entering={enter(1)} style={{ gap: 8 }}>
          <Text variant="h1" color="#fff" align="center">
            {t('notFound.title')}
          </Text>
          <Text variant="body" color="rgba(255,255,255,0.8)" align="center">
            {t('notFound.text')}
          </Text>
        </Animated.View>
        <Animated.View entering={enter(2)} style={{ marginTop: 16 }}>
          <Button label={t('notFound.cta')} onPress={() => router.replace('/')} />
        </Animated.View>
      </View>
    </View>
  );
}
