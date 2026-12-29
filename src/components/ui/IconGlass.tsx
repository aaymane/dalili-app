import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import type { Icon } from '@/components/icons';
import { pop } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';
import { iconDisc, type Tone } from '@/theme/tokens';

type Props = {
  icon?: Icon;
  /** À la place d'une icône (une coche, par exemple). */
  children?: ReactNode;
  size?: number;
  /** Posée sur une plaque allumée : le rond s'éclaircit. */
  lit?: boolean;
  /** Toujours sur la nuit, quel que soit le thème. */
  night?: boolean;
  /** Seul le rouge (danger, urgence) colore le trait. Le reste est blanc. */
  tone?: Tone;
  /** Arrivée de l'icône dans son rond (ms). Sans valeur : elle est déjà là. */
  delay?: number;
};

/**
 * L'habillage unique des icônes, celui de l'en-tête : un trait blanc dans un rond de nuit au bord fin. Sur la nuit, le
 * rond est translucide ; sur une page claire, il garde sa nuit pour que l'icône reste nette.
 */
export function IconGlass({ icon: Icon, children, size = 52, lit, night, tone, delay }: Props) {
  const { scheme } = useTheme();
  const face = lit ? iconDisc.lit : night || scheme === 'dark' ? iconDisc.night : iconDisc.day;
  const ink = tone === 'red' ? iconDisc.danger : iconDisc.ink;
  return (
    <View style={[{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', borderWidth: 1 }, face]}>
      <Animated.View entering={delay === undefined ? undefined : pop(delay)}>{Icon ? <Icon size={Math.round(size * 0.48)} color={ink} /> : children}</Animated.View>
    </View>
  );
}
