import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { haptics } from '@/lib/haptics';
import { rise } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

import { useCallMe } from '../hooks';
import { CallLine } from './CallLine';
import { CallBackdrop, CallControls, CallTop, duration, type Face } from './CallParts';

/**
 * Aperçu sans vraie vidéo : en mode démo, ou dans Expo Go (pas de code natif pour la vidéo).
 * L'appel « décroche » au bout de 2 secondes pour montrer l'écran tel qu'il sera.
 */
export function CallPreview({ name, color, face, city, topic, note, onFlag }: { name: string; color?: string; face?: Face; city?: string | null; topic?: string; note: string; onFlag?: () => void }) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const me = useCallMe();
  const [mic, setMic] = useState(true);
  const [cam, setCam] = useState(true);
  const [secs, setSecs] = useState(0);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setConnected(true);
      haptics.success();
    }, 2200);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (!connected) return;
    const timer = setInterval(() => setSecs((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [connected]);

  return (
    <View style={styles.root}>
      <CallBackdrop />
      <CallTop name={name} color={color} face={face} status={connected ? duration(secs) : t('call.connecting')} onFlag={onFlag} />
      <View style={styles.center}>
        <CallLine me={me} peer={{ name, label: name, color, face, city }} state={connected ? 'linked' : 'searching'} micOn={mic} camOn={cam} />
        <Animated.View key={String(connected)} entering={rise()} style={{ alignItems: 'center', gap: 6, paddingHorizontal: 24 }}>
          <Text variant="h1" color="#fff" align="center">
            {connected ? t('call.inCall', { name }) : t('call.calling', { name })}
          </Text>
          <Text variant="body" color="rgba(255,255,255,0.78)" align="center">
            {t('call.topic', { topic: topic ?? t('call.defaultTopic') })}
          </Text>
        </Animated.View>
      </View>
      <View style={{ marginBottom: 12 }}>
        <CallControls micOn={mic} camOn={cam} onMic={() => setMic((v) => !v)} onCam={() => setCam((v) => !v)} onHangUp={() => router.back()} onFlip={() => {}} />
      </View>
      <Text variant="caption" color="rgba(255,255,255,0.7)" align="center" style={{ marginBottom: insets.bottom + 8, paddingHorizontal: 24 }}>
        {note}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: aurora.abyss },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 22 },
});
