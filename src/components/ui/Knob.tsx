import { LinearGradient } from 'expo-linear-gradient';
import type { LucideIcon } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { tactile, type Tactile } from '@/theme/tokens';

import { PressableScale } from './PressableScale';
import { Text } from './Text';

type Props = {
  icon: LucideIcon;
  tone?: Tactile;
  size?: number;
  onPress?: () => void;
  disabled?: boolean;
  accessibilityLabel: string;
  /** Un mot sous le bouton : une icône seule ne suffit pas toujours. */
  label?: string;
  labelColor?: string;
};

/** Le bouton rond en relief : une face bombée, un reflet sur l'arête du haut, une ombre dans l'arête du bas. */
export function Knob({ icon: Icon, tone = 'pearl', size = 60, onPress, disabled, accessibilityLabel, label, labelColor }: Props) {
  const m = tactile[tone];
  return (
    <PressableScale onPress={onPress} disabled={disabled} haptic="press" scaleTo={0.9} style={styles.wrap} accessibilityLabel={accessibilityLabel}>
      <View style={{ width: size, height: size, borderRadius: size / 2, boxShadow: '0px 10px 20px rgba(3,10,40,0.38), 0px 2px 4px rgba(3,10,40,0.30)' }}>
        {/* La découpe est faite par le parent : le dégradé natif oublie parfois son arrondi au premier affichage. */}
        <View style={[styles.face, { borderRadius: size / 2, overflow: 'hidden' }]}>
          <LinearGradient colors={m.face} style={StyleSheet.absoluteFill} />
          <View style={[StyleSheet.absoluteFill, { borderRadius: size / 2, boxShadow: 'inset 0px 2px 2px rgba(255,255,255,0.75), inset 0px -4px 6px rgba(10,24,80,0.20)' }]} />
          <Icon size={Math.round(size * 0.42)} color={m.ink} strokeWidth={2.5} />
        </View>
      </View>
      {label ? (
        <Text variant="caption" color={labelColor} align="center" numberOfLines={1}>
          {label}
        </Text>
      ) : null}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 7, minWidth: 64 },
  face: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
