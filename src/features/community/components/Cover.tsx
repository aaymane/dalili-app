import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/Text';

import { Artwork, Emblem } from './Artwork';

/** L'affiche telle qu'elle sera (création d'un groupe ou d'un événement) : sa ville apparaît dès qu'on l'écrit. */
export function Cover({ city, at, colors, emoji, height = 150, label, labelColor = '#5C86FF', radius = 22 }: { city: string; at?: string; colors: readonly [string, string]; emoji: string; height?: number; label?: string; labelColor?: string; radius?: number }) {
  return (
    <View style={{ height, borderRadius: radius, overflow: 'hidden', justifyContent: 'flex-end' }}>
      <Artwork city={city} at={at} />
      <View style={{ position: 'absolute', end: 12, bottom: 12 }}>
        <Emblem colors={colors} emoji={emoji} size={52} onMatter />
      </View>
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
