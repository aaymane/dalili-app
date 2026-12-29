import { router, useLocalSearchParams } from 'expo-router';
import { Check } from '@/components/icons';
import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Trans } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import Animated, { ReduceMotion, useAnimatedStyle, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';

import { CrystalLogo } from '@/components/brand/CrystalLogo';
import { toast } from '@/components/feedback/Toast';
import { Screen } from '@/components/layout/Screen';
import { NightSky } from '@/components/material/NightSky';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { isDemoMode, useAuth } from '@/features/auth/store';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { makeStyles, SchemeContext, useTheme } from '@/theme/scheme';
import { aurora, nightGlass, radius, studentNight } from '@/theme/tokens';
import { pop, rise } from '@/theme/motion';

const LEN = 6;

/** Vérification de l'email par code à 6 chiffres. */
export default function Verify() {
  return (
    <SchemeContext value="dark">
      <VerifyNight />
    </SchemeContext>
  );
}

function VerifyNight() {
  const { c } = useTheme();
  const styles = useStyles();
  const { email = '' } = useLocalSearchParams<{ email: string }>();
  const t = useT();
  const verifyOtp = useAuth((s) => s.verifyOtp);
  const resendOtp = useAuth((s) => s.resendOtp);
  const [code, setCode] = useState('');
  const [seconds, setSeconds] = useState(42);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const sending = useRef(false);
  const shake = useSharedValue(0);
  const shakeStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }));

  useEffect(() => {
    if (seconds <= 0) return;
    const timer = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [seconds]);

  const submit = async (value = code) => {
    // Le clavier peut remplir le champ deux fois : le code ne part qu'une fois.
    if (value.length !== LEN || sending.current) return;
    sending.current = true;
    setLoading(true);
    const res = await verifyOtp(email, value);
    sending.current = false;
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      haptics.warning();
      shake.set(withSequence(...[10, -10, 7, -7, 0].map((v) => withTiming(v, { duration: 55 }))));
      return;
    }
    setOk(true);
    haptics.success();
  };

  const resend = async () => {
    const res = await resendOtp(email);
    if (res.ok) {
      setSeconds(42);
      toast(t('auth.verify.resent'));
    } else toast(res.error, 'info');
  };

  return (
    <Screen
      backdrop={<NightSky part={1} />}
      bg={studentNight[0]}
      keyboard
      footer={<Button label={t('auth.verify.cta')} icon={<Check size={18} color="#fff" strokeWidth={3} />} loading={loading} disabled={code.length !== LEN} onPress={() => submit()} />}>
      <View style={styles.wrap}>
        <Animated.View entering={pop()}>
          <CrystalLogo size={150} />
        </Animated.View>
        <Animated.View entering={rise(120)} style={{ alignItems: 'center', gap: 8 }}>
          <Text variant="hero" align="center">
            {t('auth.verify.title')}
          </Text>
          <Text variant="body" color={c.subtle} align="center">
            <Trans t={t} i18nKey="auth.verify.sent" values={{ email }} components={{ strong: <Text variant="bodyStrong" /> }} />
          </Text>
        </Animated.View>

        <Animated.View entering={rise(220)} style={[styles.boxes, shakeStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => input.current?.focus()} />
          {Array.from({ length: LEN }, (_, i) => {
            const ch = code[i];
            const active = i === code.length;
            return (
              <DigitBox key={i} index={i} state={error ? 'error' : ok ? 'ok' : ch ? 'filled' : active ? 'active' : 'idle'}>
                {ch ? (
                  <Animated.View entering={pop()}>
                    <Text variant="h1">{ch}</Text>
                  </Animated.View>
                ) : active ? (
                  <View style={styles.caret} />
                ) : null}
              </DigitBox>
            );
          })}
          <TextInput
            ref={input}
            value={code}
            onChangeText={(raw) => {
              const v = raw.replace(/\D/g, '').slice(0, LEN);
              setError(null);
              setCode(v);
              if (v.length > code.length) haptics.select();
              if (v.length === LEN) submit(v);
            }}
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            autoFocus
            maxLength={LEN}
            style={styles.hidden}
            accessibilityLabel={t('auth.verify.title').replace('\n', ' ')}
          />
        </Animated.View>
        {error ? (
          <Text variant="small" color={c.danger}>
            {error}
          </Text>
        ) : null}

        <PressableScale disabled={seconds > 0} dim={false} onPress={resend} style={styles.link}>
          <Text variant="small" color={c.muted}>
            {t('auth.verify.notReceived')}{' '}
            <Text variant="smallStrong" color={seconds > 0 ? c.subtle : aurora.glacier}>
              {seconds > 0 ? t('auth.verify.resendIn', { s: String(seconds).padStart(2, '0') }) : t('auth.verify.resend')}
            </Text>
          </Text>
        </PressableScale>
        {isDemoMode ? (
          <Text variant="caption" color={c.muted} align="center">
            {t('auth.verify.demo')}
          </Text>
        ) : null}
        <PressableScale onPress={() => router.back()} style={styles.link}>
          <Text variant="smallStrong" color={c.subtle}>
            {t('auth.verify.changeEmail')}
          </Text>
        </PressableScale>
      </View>
    </Screen>
  );
}

type BoxState = 'idle' | 'active' | 'filled' | 'ok' | 'error';

/** Une case du code. Validé, le vert passe de case en case ; faux, elles rougissent ensemble. */
function DigitBox({ index, state, children }: { index: number; state: BoxState; children: ReactNode }) {
  const { c } = useTheme();
  const styles = useStyles();
  const box = useAnimatedStyle(() => {
    const border = { idle: 'rgba(168,199,255,0.22)', active: c.electric, filled: c.electricLight, ok: c.success, error: c.danger }[state];
    const wait = state === 'ok' ? index * 55 : 0;
    return {
      borderColor: withDelay(wait, withTiming(border, { duration: 180 })),
      backgroundColor: withDelay(wait, withTiming(state === 'ok' ? c.successSoft : state === 'filled' ? 'rgba(92,134,255,0.42)' : nightGlass.backgroundColor, { duration: 180 })),
      transform: [{ translateY: withDelay(wait, withTiming(state === 'active' || state === 'ok' ? -3 : 0, { duration: 200, reduceMotion: ReduceMotion.System })) }],
    };
  });
  return (
    <Animated.View pointerEvents="none" style={[styles.box, state === 'active' && { boxShadow: `0px 0px 0px 4px ${c.electric}2E, ${nightGlass.boxShadow}` }, box]}>
      {children}
    </Animated.View>
  );
}

const useStyles = makeStyles(({ c }) => ({
  wrap: { alignItems: 'center', gap: 20, paddingTop: 12 },
  boxes: { flexDirection: 'row', direction: 'ltr', gap: 9, marginTop: 8 },
  box: { width: 48, height: 60, ...nightGlass, borderRadius: radius.lg, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  caret: { width: 2, height: 24, backgroundColor: c.electric, borderRadius: 1 },
  link: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  hidden: { position: 'absolute', opacity: 0, width: 1, height: 1 },
}));
