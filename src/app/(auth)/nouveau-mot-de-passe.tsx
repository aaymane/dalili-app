import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { TextInput, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { toast } from '@/components/feedback/Toast';
import { KeyRound, Lock } from '@/components/icons';
import { Screen } from '@/components/layout/Screen';
import { NightSky } from '@/components/material/NightSky';
import { BackOrb } from '@/components/ui/BackOrb';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAuth } from '@/features/auth/store';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { rise } from '@/theme/motion';
import { SchemeContext, useTheme } from '@/theme/scheme';
import { aurora, studentNight } from '@/theme/tokens';

/** Mot de passe oublié : le code reçu par email et le nouveau mot de passe, sur un seul écran. */
export default function NewPassword() {
  return (
    <SchemeContext value="dark">
      <NewPasswordNight />
    </SchemeContext>
  );
}

function NewPasswordNight() {
  const { c } = useTheme();
  const t = useT();
  const { email = '' } = useLocalSearchParams<{ email: string }>();
  const requestReset = useAuth((s) => s.requestReset);
  const resetPassword = useAuth((s) => s.resetPassword);
  const [code, setCode] = useState('');
  const [pw, setPw] = useState('');
  const [errors, setErrors] = useState<{ code?: string; pw?: string }>({});
  const [loading, setLoading] = useState(false);
  const pass = useRef<ComponentRef<typeof TextInput>>(null);

  const submit = async () => {
    const e = { code: code.length === 6 ? undefined : t('auth.errors.codeDigits'), pw: pw.length >= 8 ? undefined : t('auth.register.pwMin') };
    setErrors(e);
    if (e.code || e.pw) return haptics.warning();
    setLoading(true);
    const res = await resetPassword(email, code, pw);
    setLoading(false);
    if (res.ok) {
      haptics.success();
      return toast(t('auth.reset.done'));
    }
    haptics.warning();
    setErrors({ code: res.error });
    // Le code connecte tout de suite : si seul le mot de passe est refusé, cet écran a déjà disparu.
    if (useAuth.getState().status === 'signedIn') toast(res.error, 'info');
  };

  const resend = async () => {
    const res = await requestReset(email);
    if (res.ok) toast(t('auth.verify.resent'));
    else toast(res.error, 'info');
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
      footer={<Button label={t('auth.reset.cta')} loading={loading} onPress={submit} />}>
      <Animated.View entering={rise()} style={{ gap: 10, marginTop: 12, marginBottom: 28 }}>
        <Text variant="hero">{t('auth.reset.title')}</Text>
        <Text variant="body" color={c.subtle}>
          {t('auth.reset.text', { email })}
        </Text>
      </Animated.View>
      <Animated.View entering={rise(120)} style={{ gap: 12 }}>
        <Input
          glass
          label={t('auth.reset.code')}
          icon={<KeyRound size={16} color={aurora.glacier} />}
          value={code}
          onChangeText={(v) => {
            const digits = v.replace(/\D/g, '').slice(0, 6);
            setCode(digits);
            if (digits.length === 6) pass.current?.focus();
          }}
          keyboardType="number-pad"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
          placeholder="123456"
          error={errors.code}
        />
        <Input
          glass
          ref={pass}
          label={t('auth.reset.password')}
          icon={<Lock size={16} color={aurora.glacier} />}
          value={pw}
          onChangeText={setPw}
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
          placeholder={t('auth.register.pwPlaceholder')}
          returnKeyType="go"
          onSubmitEditing={submit}
          error={errors.pw}
        />
        <PressableScale onPress={resend} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-end', paddingHorizontal: 8 }}>
          <Text variant="smallStrong" color={aurora.glacier}>
            {t('auth.verify.resend')}
          </Text>
        </PressableScale>
      </Animated.View>
    </Screen>
  );
}
