import type { ReactNode } from 'react';
import { useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useColors } from '@/theme/scheme';

/** Hauteur de la courbe en haut de la feuille. */
export const ARC = 34;

/** La feuille courbe : elle se lève sur la nuit comme un horizon, et porte tout ce qui se lit. */
export function ArcSheet({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  return (
    <View>
      <Svg width={width} height={ARC + 1} style={{ marginBottom: -1 }}>
        <Path d={`M0 ${ARC + 1} V${ARC} Q${width / 2} ${-ARC} ${width} ${ARC} V${ARC + 1} Z`} fill={c.bg} />
      </Svg>
      <View style={[{ backgroundColor: c.bg }, style]}>{children}</View>
    </View>
  );
}
