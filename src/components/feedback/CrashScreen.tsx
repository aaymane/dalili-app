import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { View } from 'react-native';

import { LogoMark } from '@/components/brand/Logo';
import { NightStatusBar } from '@/components/layout/NightStatusBar';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { SchemeContext } from '@/theme/scheme';
import { studentNight } from '@/theme/tokens';

/** Un écran a planté : une phrase calme et un bouton, au lieu d'un écran blanc. Rien n'est perdu, tout est enregistré. */
export function CrashScreen({ error, retry }: ErrorBoundaryProps) {
  const t = useT();
  // Un plantage au démarrage ne doit pas laisser l'écran de lancement par-dessus.
  useEffect(() => {
    SplashScreen.hideAsync().catch(() => {});
  }, []);
  return (
    <SchemeContext value="dark">
      <View style={{ flex: 1, backgroundColor: studentNight[0], alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 }}>
        <NightStatusBar />
        <LogoMark size={64} />
        <Text variant="h1" color="#fff" align="center" accessibilityRole="header">
          {t('crash.title')}
        </Text>
        <Text variant="body" color="rgba(255,255,255,0.78)" align="center">
          {t('crash.text')}
        </Text>
        {__DEV__ ? (
          <Text variant="caption" color="rgba(255,255,255,0.6)" align="center">
            {error.message}
          </Text>
        ) : null}
        <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
          <Button label={t('crash.retry')} onPress={() => void retry()} />
        </View>
      </View>
    </SchemeContext>
  );
}
