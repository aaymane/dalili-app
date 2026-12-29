import { StyleSheet, View } from 'react-native';

import { TouchLight, useTouchLight } from '@/components/motion/TouchLight';
import { useT } from '@/i18n';

import { ChevronLeft } from './DirIcons';
import { PressableScale } from './PressableScale';

/** Le retour, une bille de verre posée sur la nuit. */
export function BackOrb({ onPress }: { onPress: () => void }) {
  const t = useT();
  const { light, handlers } = useTouchLight();
  return (
    <PressableScale onPress={onPress} accessibilityLabel={t('common.back')} scaleTo={0.92} {...handlers} style={styles.orb}>
      <TouchLight light={light} />
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rim]} />
      <ChevronLeft size={20} color="#fff" />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  orb: { width: 44, height: 44, borderRadius: 22, overflow: 'hidden', backgroundColor: 'rgba(22,38,88,0.62)', alignItems: 'center', justifyContent: 'center' },
  rim: { borderRadius: 22, boxShadow: 'inset 0px 1px 1px rgba(221,241,255,0.6), inset 0px -5px 8px -5px rgba(168,199,255,0.5), inset 0px 0px 0px 1px rgba(168,199,255,0.2)' },
});
