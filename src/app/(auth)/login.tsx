import { router } from 'expo-router';
import { Lock, Mail } from '@/components/icons';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { CrystalLogo } from '@/components/brand/CrystalLogo';
import { toast } from '@/components/feedback/Toast';
import { BackOrb } from '@/components/ui/BackOrb';
import { Screen } from '@/components/layout/Screen';
import { NightSky } from '@/components/material/NightSky';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from '@/components/ui/DirIcons';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/store';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { SchemeContext, useTheme } from '@/theme/scheme';
import { rise } from '@/theme/motion';
import { aurora, studentNight } from '@/theme/tokens';

/** Connexion, tout entière sur la nuit. */
export default function Login() {
  return (
    <SchemeContext value="dark">
      <LoginNight />
    </SchemeContext>
  );
}

function LoginNight() {
  const { c } = useTheme();
  const t = useT();
  const signIn = useAuth((s) => s.signIn);
  const requestReset = useAuth((s) => s.requestReset);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // Chaque erreur s'affiche sous le champ qu'elle concerne.
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});
  const pass = useRef<ComponentRef<typeof TextInput>>(null);
  const [loading, setLoading] = useState(false);

  const fail = (e: typeof errors) => {
    haptics.warning();
    setErrors(e);
  };

  const submit = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail({ email: t('auth.errors.invalidEmail') });
    if (password.length < 6) return fail({ password: t('auth.errors.passwordShort') });
    setErrors({});
    setLoading(true);
    const res = await signIn(email.trim(), password);
    setLoading(false);
    if (!res.ok) fail({ password: res.error });
  };

  const forgot = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email)) return fail({ email: t('auth.errors.emailForReset') });
    setErrors({});
    setLoading(true);
    const res = await requestReset(email.trim());
    setLoading(false);
    if (!res.ok) return fail({ email: res.error });
    toast(t('auth.resetSent'), 'info');
    router.push({ pathname: '/(auth)/nouveau-mot-de-passe', params: { email: email.trim() } });
  };

  return (
    <Screen
      backdrop={<NightSky part={1} />}
      bg={studentNight[0]}
      keyboard
      header={
        <View style={{ paddingHorizontal: 22 }}>
          <BackOrb onPress={() => router.back()} />
        </View>
      }
      footer={
        <View style={{ gap: 6 }}>
          <Button label={t('auth.signIn')} icon={<ArrowRight size={18} color="#fff" />} loading={loading} onPress={submit} />
          <PressableScale onPress={() => router.replace('/(auth)/register')} style={styles.link}>
            <Text variant="small" color="rgba(255,255,255,0.78)">
              {t('auth.noAccount')}{' '}
              <Text variant="smallStrong" color={aurora.glacier}>
                {t('auth.signUp')}
              </Text>
            </Text>
          </PressableScale>
        </View>
      }>
      <Animated.View entering={rise()} style={styles.hero}>
        <CrystalLogo size={132} />
        <Text variant="hero" align="center">
          {t('auth.backTitle')}
        </Text>
        <Text variant="body" color={c.subtle} align="center">
          {t('auth.welcomeBack')}
        </Text>
      </Animated.View>
      <Animated.View entering={rise(120)} style={{ gap: 12 }}>
        <Input
            glass
          label={t('auth.email')}
          icon={<Mail size={16} color={aurora.glacier} />}
          value={email}
          onChangeText={setEmail}
          placeholder={t('auth.emailPlaceholder')}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          textContentType="emailAddress"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => pass.current?.focus()}
          error={errors.email}
        />
        <Input
            glass
          ref={pass}
          label={t('auth.password')}
          icon={<Lock size={16} color={aurora.glacier} />}
          value={password}
          onChangeText={setPassword}
          placeholder={t('auth.passwordPlaceholder')}
          secureTextEntry
          autoComplete="password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={submit}
          error={errors.password}
        />
        <PressableScale onPress={forgot} style={[styles.link, { alignSelf: 'flex-end' }]}>
          <Text variant="smallStrong" color={aurora.glacier}>
            {t('auth.forgot')}
          </Text>
        </PressableScale>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  link: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  hero: { alignItems: 'center', gap: 10, marginBottom: 28, maxWidth: 300, alignSelf: 'center' },
});
