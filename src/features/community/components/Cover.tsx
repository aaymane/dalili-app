import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';

import { Artwork, Emblem } from './Artwork';

/** L'affiche telle qu'elle sera (création d'un groupe ou d'un événement) : la même scène que sur sa page. */
export function Cover({ colors, emoji, height = 150, label, labelColor = '#5C86FF', radius = 22 }: { colors: readonly [string, string]; emoji: string; height?: number; label?: string; labelColor?: string; radius?: number }) {
  const icon = Math.round(height * (height < 60 ? 0.72 : 0.5));
  return (
    <View style={{ height, borderRadius: radius, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      <Artwork id={`${colors[0]}${emoji}`} colors={colors} />
      <Emblem colors={colors} emoji={emoji} size={icon} onMatter />
      {label ? (
        <View style={[styles.label, { backgroundColor: labelColor }]}>
          <Text variant="caption" color="#fff" style={{ fontSize: 9, letterSpacing: 0.6 }}>
            {label}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  label: { position: 'absolute', start: 12, bottom: 12, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
});
