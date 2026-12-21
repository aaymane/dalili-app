import { Montserrat_500Medium } from '@expo-google-fonts/montserrat/500Medium';
import { Montserrat_600SemiBold } from '@expo-google-fonts/montserrat/600SemiBold';
import { Montserrat_700Bold } from '@expo-google-fonts/montserrat/700Bold';
import { Montserrat_900Black } from '@expo-google-fonts/montserrat/900Black';
import { OpenSans_400Regular } from '@expo-google-fonts/open-sans/400Regular';
import { OpenSans_600SemiBold } from '@expo-google-fonts/open-sans/600SemiBold';
import { OpenSans_700Bold } from '@expo-google-fonts/open-sans/700Bold';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { LocaleProvider, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ConfettiLayer } from '@/components/feedback/Confetti';
import { ToastHost } from '@/components/feedback/Toast';
import { SPLASH_BG, SplashFrame } from '@/features/auth/components/LaunchIntro';
import { useAuth } from '@/features/auth/store';
import { GlossarySheetHost } from '@/features/guides/components/GlossarySheet';
import { useDirection, useLanguageSync } from '@/i18n';
import { useProfile } from '@/features/profile/store';
import { persistOptions, queryClient } from '@/lib/query';
import { useHydrated } from '@/lib/useHydrated';
import { useTheme } from '@/theme/scheme';

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const { c, scheme } = useTheme();
  // Le sens de lecture (arabe : de droite à gauche) s'applique à toute l'app, sans redémarrer.
  const direction = useDirection();
  useLanguageSync();
  const [fontsLoaded] = useFonts({
    Montserrat_500Medium,
    Montserrat_600SemiBold,
    Montserrat_700Bold,
    Montserrat_900Black,
    OpenSans_400Regular,
    OpenSans_600SemiBold,
    OpenSans_700Bold,
  });
  const hydrated = useHydrated();
  const status = useAuth((s) => s.status);
  const init = useAuth((s) => s.init);
  const onboardingDone = useProfile((s) => s.onboardingDone);

  useEffect(() => {
    if (hydrated) return init();
  }, [hydrated, init]);

  const ready = fontsLoaded && hydrated && status !== 'loading';
  // Le routeur commence toujours par (app) ; sans session, la garde renvoie ailleurs. L'écran de lancement reste
  // jusque-là : le logo ne disparaît pas avant de s'envoler.
  const inApp = status === 'signedIn' && onboardingDone;
  const group: string | undefined = useSegments()[0];
  const settled = ready && (inApp || group !== '(app)');
  useEffect(() => {
    if (!settled) return;
    // Le temps de peindre le premier écran : sinon le fond nu apparaît entre les deux logos.
    const id = setTimeout(() => SplashScreen.hideAsync().catch(() => {}), inApp ? 0 : 280);
    return () => clearTimeout(id);
  }, [settled, inApp]);

  if (!ready) return <SplashFrame />;

  const signedIn = status === 'signedIn';
  // Hors de l'espace connecté, le fond reste celui du lancement : au démarrage, le routeur passe un court instant par (app)
  // avant que la garde ne renvoie vers l'accueil, et un fond clair y faisait un éclair blanc.
  const base = inApp ? c.bg : SPLASH_BG;

  return (
    <GestureHandlerRootView style={{ flex: 1, direction, backgroundColor: base }}>
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <SafeAreaProvider>
          <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
          <LocaleProvider direction={direction}>
          <Stack screenOptions={{ headerShown: false, animation: 'fade', contentStyle: { backgroundColor: base } }}>
            <Stack.Protected guard={!signedIn}>
              <Stack.Screen name="(auth)" options={{ animation: 'none' }} />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && !onboardingDone}>
              <Stack.Screen name="(onboarding)" />
            </Stack.Protected>
            <Stack.Protected guard={signedIn && onboardingDone}>
              <Stack.Screen name="(app)" />
            </Stack.Protected>
          </Stack>
          </LocaleProvider>
          <GlossarySheetHost />
          <ConfettiLayer />
          <ToastHost />
        </SafeAreaProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}
