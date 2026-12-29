import { router } from 'expo-router';
import { Check, IdCard, Lock, Mail, User } from '@/components/icons';
import * as WebBrowser from 'expo-web-browser';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import { Trans } from 'react-i18next';
import { TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

import { Screen } from '@/components/layout/Screen';
import { NightSky } from '@/components/material/NightSky';
import { StepHeader } from '@/components/layout/StepHeader';
import { Button } from '@/components/ui/Button';
import { ArrowRight } from '@/components/ui/DirIcons';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/store';
import { useProfile } from '@/features/profile/store';
import { useIsRTL, useT } from '@/i18n';
import { env } from '@/lib/env';
import { haptics } from '@/lib/haptics';
import { SchemeContext, useTheme } from '@/theme/scheme';
import { aurora, studentNight } from '@/theme/tokens';
import { leave, rise } from '@/theme/motion';

function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw) || pw.length >= 12) s++;
  return s;
}

function StrengthBar({ value }: { value: number }) {
  const { c } = useTheme();
  const t = useT();
  const rtl = useIsRTL();
  const colors = ['#E5484D', '#F59E0B', '#5C86FF', '#16A34A'];
  const labels = t('auth.register.strength').split(',');
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
      {[0, 1, 2, 3].map((i) => (
        <Seg key={i} on={i < value} color={colors[Math.max(0, value - 1)]} />
      ))}
      <Text variant="caption" color={c.muted} style={{ width: 54, textAlign: rtl ? 'left' : 'right' }}>
        {value ? labels[value - 1] : ''}
      </Text>
    </View>
  );
}
function Seg({ on, color }: { on: boolean; color: string }) {
  const { c } = useTheme();
  const s = useAnimatedStyle(() => ({ backgroundColor: withTiming(on ? color : c.lineStrong, { duration: 220 }) }));
  return <Animated.View style={[{ flex: 1, height: 4, borderRadius: 2 }, s]} />;
}

/** Création de compte, sur la même nuit que la connexion. */
export default function Register() {
  return (
    <SchemeContext value="dark">
      <RegisterNight />
    </SchemeContext>
  );
}

/** Création de compte en 2 étapes (identifiants → prénom), puis code OTP. Le reste se demande dans le questionnaire, une question à la fois. */
function RegisterNight() {
  const { c } = useTheme();
  const t = useT();
  const signUp = useAuth((s) => s.signUp);
  const update = useProfile((s) => s.update);
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [first, setFirst] = useState('');
  const [last, setLast] = useState('');
  const [cgu, setCgu] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const pass = useRef<ComponentRef<typeof TextInput>>(null);
  const family = useRef<ComponentRef<typeof TextInput>>(null);
  const pwStrength = useMemo(() => strength(pw), [pw]);

  const next = () => {
    const e: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) e.email = t('auth.errors.invalidEmail');
    if (pw.length < 8) e.pw = t('auth.register.pwMin');
    setErrors(e);
    if (Object.keys(e).length) return haptics.warning();
    setStep(1);
  };

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!first.trim()) e.first = t('auth.register.errFirstName');
    if (!cgu) e.cgu = t('auth.register.errCgu');
    setErrors(e);
    if (Object.keys(e).length) return haptics.warning();
    update({
      email: email.trim(),
      firstName: first.trim(),
      lastName: last.trim(),
    });
    setLoading(true);
    const res = await signUp(email.trim(), pw);
    setLoading(false);
    if (!res.ok) return setErrors({ submit: res.error });
    if (res.needsVerification) router.push({ pathname: '/(auth)/verify', params: { email: email.trim() } });
  };

  return (
    <Screen
      backdrop={<NightSky part={1} />}
      bg={studentNight[0]}
      refreshable={false}
      keyboard
      padded={false}
      header={
        <StepHeader
          overline={t('auth.register.overline')}
          title={!step ? t('auth.register.title') : first.trim() ? t('auth.register.hello', { name: first.trim() }) : t('auth.register.who')}
          animKey={step}
          step={step}
          total={2}
          onBack={() => (step ? setStep(0) : router.back())}
        />
      }
      footer={
        <View style={{ gap: 8 }}>
          {errors.submit ? (
            <Text variant="small" color={c.danger} align="center">
              {errors.submit}
            </Text>
          ) : null}
          <Button label={t('common.continue')} icon={<ArrowRight size={18} color="#fff" />} loading={loading} onPress={step ? submit : next} />
        </View>
      }>
      <View style={{ paddingHorizontal: 22 }}>
        {step === 0 ? (
          <Animated.View key="s0" entering={rise()} exiting={leave} style={{ gap: 12 }}>
            <Input glass label={t('auth.email')} icon={<Mail size={16} color={aurora.glacier} />} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => pass.current?.focus()} placeholder={t('auth.emailPlaceholder')} error={errors.email} />
            <Input glass ref={pass} label={t('auth.password')} icon={<Lock size={16} color={aurora.glacier} />} value={pw} onChangeText={setPw} secureTextEntry placeholder={t('auth.register.pwPlaceholder')} autoComplete="new-password" returnKeyType="next" onSubmitEditing={next} error={errors.pw} />
            <StrengthBar value={pwStrength} />
          </Animated.View>
        ) : (
          <Animated.View key="s1" entering={rise()} exiting={leave} style={{ gap: 12 }}>
            <Input glass label={t('auth.register.firstName')} icon={<User size={16} color={aurora.glacier} />} value={first} onChangeText={setFirst} autoComplete="given-name" returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => family.current?.focus()} placeholder={t('auth.register.firstNamePlaceholder')} error={errors.first} />
            <Input glass ref={family} label={t('auth.register.lastName')} icon={<IdCard size={16} color={aurora.glacier} />} value={last} onChangeText={setLast} autoComplete="family-name" returnKeyType="done" placeholder={t('auth.register.lastNamePlaceholder')} />
            <PressableScale
              onPress={() => setCgu((v) => !v)}
              haptic="select"
              accessibilityRole="checkbox"
              accessibilityState={{ checked: cgu }}
              style={{ flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 4, minHeight: 52 }}>
              <View style={[{ width: 22, height: 22, borderRadius: 7, borderWidth: 1.5, borderColor: c.lineStrong, alignItems: 'center', justifyContent: 'center' }, cgu && { backgroundColor: c.electric, borderColor: c.electric }]}>
                {cgu && <Check size={14} color="#fff" strokeWidth={3} />}
              </View>
              <Text variant="small" color={c.subtle} style={{ flex: 1 }}>
                <Trans t={t}
                  i18nKey="auth.register.cgu"
                  components={{ terms: <Text variant="smallStrong" color={aurora.glacier} accessibilityRole="link" onPress={() => router.push('/conditions')} />, privacy: <Text variant="smallStrong" color={aurora.glacier} accessibilityRole="link" onPress={() => void WebBrowser.openBrowserAsync(`${env.siteUrl}/confidentialite`)} /> }}
                />
              </Text>
            </PressableScale>
            {errors.cgu ? (
              <Text variant="small" color={c.danger}>
                {errors.cgu}
              </Text>
            ) : null}
          </Animated.View>
        )}
      </View>
    </Screen>
  );
}
