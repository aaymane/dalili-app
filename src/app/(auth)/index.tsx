import * as WebBrowser from 'expo-web-browser';
import { Trans } from 'react-i18next';
import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppleIcon, GoogleIcon } from '@/components/brand/BrandIcons';
import { GlobeStage } from '@/components/brand/GlobeStage';
import { LogoMark } from '@/components/brand/Logo';
import { toast } from '@/components/feedback/Toast';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from '@/components/ui/DirIcons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { FlyingMark, INTRO, MarkSlot, SplashCover, useLaunchIntro, Wordmark } from '@/features/auth/components/LaunchIntro';
import { appleAvailable } from '@/features/auth/apple';
import { isDemoMode, useAuth } from '@/features/auth/store';
import { useT } from '@/i18n';
import { env } from '@/lib/env';
import { useTheme } from '@/theme/scheme';
import { rise } from '@/theme/motion';
import { fonts, aurora } from '@/theme/tokens';

const MARK = 52;
/** Apple : sur iPhone, dès que l'app installée contient sa fenêtre native. Google : seulement une fois branché dans Supabase. */
const APPLE = Platform.OS === 'ios' && (isDemoMode || appleAvailable);
const GOOGLE = env.socialLogin;

/** Écran d'accueil : Google, Apple ou email. Au lancement, il prend le relais de l'écran natif (LaunchIntro). */
export default function Welcome() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  // Petit écran : la Terre monte et le titre tient sur deux lignes, les trajets ne passent plus derrière les mots.
  const short = useWindowDimensions().height < 740;
  const signInWithProvider = useAuth((s) => s.signInWithProvider);
  const [loading, setLoading] = useState<'google' | 'apple' | null>(null);
  const t = useT();
  const play = useLaunchIntro();
  const [slot, setSlot] = useState<{ x: number; y: number } | null>(null);
  // Au lancement, le contenu attend que le logo soit posé ; sinon, cascade habituelle.
  const at = (ms: number, intro: number) => rise(play ? INTRO.content + intro : ms);

  const provider = async (p: 'google' | 'apple') => {
    setLoading(p);
    const res = await signInWithProvider(p);
    setLoading(null);
    if (!res.ok && res.error) toast(res.error, 'info');
  };

  return (
    <View style={styles.fill}>
      <GlobeStage intro={play} at={short ? 0.2 : undefined} />
      {play && <SplashCover />}
      {/* Entre le logo et les textes, le doigt atteint le globe. */}
      <View
        pointerEvents="box-none"
        style={[
          styles.root,
          {
            paddingTop: insets.top,
            paddingBottom: Math.max(insets.bottom, 20),
          },
        ]}>
        <View style={styles.hero} pointerEvents="box-none">
          {play ? (
            <View style={styles.brand}>
              <MarkSlot size={MARK} onMeasure={setSlot} />
              <Wordmark play style={styles.wordmark} />
            </View>
          ) : (
            <Animated.View entering={rise()} style={styles.brand}>
              <LogoMark size={MARK} color={c.electricLight} />
              <Wordmark play={false} style={styles.wordmark} />
            </Animated.View>
          )}
          <Animated.View entering={at(200, 0)} pointerEvents="none">
            <Text variant="hero" color="#fff" style={[styles.title, short && styles.titleShort]}>
              {t('auth.welcomeA')}
              {'\n'}
              <Text variant="hero" color={aurora.glacier} style={[styles.title, short && styles.titleShort]}>
                {t('auth.welcomeB')}
              </Text>
            </Text>
            <Text variant="body" color="rgba(255,255,255,0.78)" style={{ marginTop: 10, maxWidth: 340 }}>
              {t('auth.tagline')}
            </Text>
          </Animated.View>
        </View>

        <View style={styles.actions}>
          {GOOGLE && (
          <Animated.View entering={at(380, 120)}>
            <Button
              label={t('auth.google')}
              variant="glass"
              iconLeft={<GoogleIcon />}
              loading={loading === 'google'}
              onPress={() => provider('google')}
            />
          </Animated.View>
          )}
          {APPLE && (
            <Animated.View entering={at(460, 180)}>
              <Button
                label={t('auth.apple')}
                variant="white"
                iconLeft={<AppleIcon />}
                loading={loading === 'apple'}
                onPress={() => provider('apple')}
              />
            </Animated.View>
          )}
          {(APPLE || GOOGLE) && (
            <Animated.View entering={at(540, 240)} style={styles.or}>
              <View style={styles.line} />
              <Text variant="caption" color="rgba(255,255,255,0.65)">
                {t('auth.or')}
              </Text>
              <View style={styles.line} />
            </Animated.View>
          )}
          <Animated.View entering={at(600, 280)}>
            <Button label={t('auth.emailSignup')} icon={<ArrowRight size={18} color="#fff" />} onPress={() => router.push('/(auth)/register')} />
          </Animated.View>
          <Animated.View entering={at(680, 320)}>
            <PressableScale onPress={() => router.push('/(auth)/login')} style={{ alignSelf: 'center', padding: 12 }}>
              <Text variant="small" color="rgba(255,255,255,0.75)">
                {t('auth.alreadyMember')}{' '}
                <Text variant="smallStrong" color={aurora.glacier}>
                  {t('auth.signIn')}
                </Text>
              </Text>
            </PressableScale>
          </Animated.View>
          <Text variant="caption" color="rgba(255,255,255,0.66)" align="center">
            <Trans
              t={t}
              i18nKey="auth.legal"
              components={{
                terms: <Text variant="caption" color={aurora.glacier} accessibilityRole="link" onPress={() => router.push('/conditions')} />,
                privacy: <Text variant="caption" color={aurora.glacier} accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(`${env.siteUrl}/confidentialite`)} />,
              }}
            />
          </Text>
          {isDemoMode && (
            <Text variant="caption" color="rgba(255,255,255,0.6)" align="center">
              {t('auth.demoMode')}
            </Text>
          )}
        </View>
      </View>
      {play && <FlyingMark size={MARK} target={slot} />}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  root: { flex: 1, paddingHorizontal: 22 },
  hero: { flex: 1, justifyContent: 'space-between', paddingTop: 18, paddingBottom: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 36, lineHeight: 42, letterSpacing: -0.8 },
  titleShort: { fontSize: 31, lineHeight: 37 },
  wordmark: {
    fontFamily: fonts.displayBlack,
    letterSpacing: 2,
    fontSize: 22,
  },
  actions: { gap: 12, width: '100%', maxWidth: 460, alignSelf: 'center' },
  or: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 2,
  },
  line: { flex: 1, height: 1, backgroundColor: 'rgba(255,255,255,0.15)' },
});
