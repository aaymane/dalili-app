import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useFrameCallback, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/ui/Text';

type Sample = { fps: number; worst: number; peak: number };

/**
 * Moniteur d'images du labo : mesure réelle, pas une estimation.
 * - UI : images dessinées par le thread de l'interface (Reanimated `useFrameCallback`), là où tournent les gestes.
 * - JS : images de la boucle JavaScript (`requestAnimationFrame`), qui ne doit pas bloquer pendant une animation.
 * - Pire : la plus longue image de la dernière demi-seconde (16,7 ms = 60 Hz, 8,3 ms = 120 Hz).
 * - Max : la meilleure cadence vue depuis l'ouverture (dit si l'écran tourne à 60 ou 120 Hz).
 * ⚠️ Dans le simulateur, les chiffres ne disent rien d'un vrai téléphone : mesurer sur un appareil.
 */
export function FpsMeter() {
  const insets = useSafeAreaInsets();
  const [ui, setUi] = useState<Sample>({ fps: 0, worst: 0, peak: 0 });
  const [js, setJs] = useState(0);

  const start = useSharedValue(0);
  const count = useSharedValue(0);
  const worst = useSharedValue(0);
  const peak = useSharedValue(0);
  useFrameCallback((f) => {
    const dt = f.timeSincePreviousFrame ?? 0;
    if (start.get() === 0) start.set(f.timestamp);
    count.set(count.get() + 1);
    if (dt > worst.get()) worst.set(dt);
    const elapsed = f.timestamp - start.get();
    if (elapsed >= 500) {
      const fps = Math.round((count.get() * 1000) / elapsed);
      if (fps > peak.get()) peak.set(fps);
      scheduleOnRN(setUi, { fps, worst: Math.round(worst.get() * 10) / 10, peak: peak.get() });
      start.set(f.timestamp);
      count.set(0);
      worst.set(0);
    }
  });

  const raf = useRef({ start: 0, count: 0 });
  useEffect(() => {
    let id = 0;
    const loop = (t: number) => {
      const r = raf.current;
      if (!r.start) r.start = t;
      r.count += 1;
      if (t - r.start >= 500) {
        setJs(Math.round((r.count * 1000) / (t - r.start)));
        r.start = t;
        r.count = 0;
      }
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const tone = (fps: number) => (fps >= 55 ? '#7DE3B9' : fps >= 45 ? '#FFC867' : '#FF8C9A');
  return (
    <View pointerEvents="none" style={[styles.box, { top: insets.top + 6 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text style={styles.txt}>
        <Text style={[styles.txt, { color: tone(ui.fps) }]}>UI {ui.fps}</Text>
        {'  '}
        <Text style={[styles.txt, { color: tone(js) }]}>JS {js}</Text>
      </Text>
      <Text style={styles.small}>
        pire {ui.worst} ms · max {ui.peak} Hz
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    position: 'absolute',
    right: 10,
    zIndex: 1000,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: 'rgba(5,8,20,0.82)',
  },
  txt: { fontFamily: 'IBMPlexMono_600SemiBold', fontSize: 11, lineHeight: 14, color: '#FFFFFF' },
  small: { fontFamily: 'IBMPlexMono_500Medium', fontSize: 9.5, lineHeight: 12, color: '#AAB2CD' },
});
