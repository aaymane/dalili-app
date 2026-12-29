import type { ReactNode } from 'react';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useColors } from '@/theme/scheme';

/** Hauteur de la courbe en haut de la feuille. */
export const ARC = 34;

/** Ce qu'une feuille longue déborde sous l'écran : la nuit ne réapparaît pas en bas de page. */
const UNDER = 600;

/** La feuille courbe : elle se lève sur la nuit comme un horizon, et porte tout ce qui se lit. `deep` : jusqu'en bas de page ; `fill` : tout l'espace restant (une liste qui défile dedans). */
export function ArcSheet({ children, style, deep, fill }: { children: ReactNode; style?: StyleProp<ViewStyle>; deep?: boolean; fill?: boolean }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  return (
    <View style={fill && { flex: 1 }}>
      <Svg width={width} height={ARC + 1} style={{ marginBottom: -1 }}>
        <Path d={`M0 ${ARC + 1} V${ARC} Q${width / 2} ${-ARC} ${width} ${ARC} V${ARC + 1} Z`} fill={c.bg} />
      </Svg>
      <View style={[{ backgroundColor: c.bg }, fill && { flex: 1 }, style, deep && { paddingBottom: UNDER, marginBottom: -UNDER }]}>{children}</View>
    </View>
  );
}
