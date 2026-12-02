import type { LayoutChangeEvent } from 'react-native';
import { useSharedValue } from 'react-native-reanimated';

/**
 * La taille d'un fond Skia, prise de la mise en page plutôt que de `onSize` du Canvas : `onSize` suit les
 * transformations des parents (carte qui se retourne, billet qui penche), et le dessin rétrécissait une deuxième
 * fois — le ciel se détachait du texte. À poser sur une vue qui enveloppe le Canvas.
 */
export function useLayoutSize() {
  const size = useSharedValue({ width: 0, height: 0 });
  const onLayout = (e: LayoutChangeEvent) => size.set({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height });
  return [size, onLayout] as const;
}
