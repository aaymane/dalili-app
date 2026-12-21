import { StyleSheet, type TextStyle } from 'react-native';

import { Text } from '@/components/ui/Text';

import { useLabContext } from '../store';

type Props = React.ComponentProps<typeof Text> & {
  font?: string;
  size?: number;
  lh?: number;
  tracking?: number;
  weight?: TextStyle['fontWeight'];
  upper?: boolean;
};

/**
 * Texte des prototypes : le `Text` du kit (taille maximale, couleur par défaut) avec la police de la direction.
 * En arabe : pas d'espacement des lettres (il casse les liaisons) et sens de lecture de droite à gauche.
 */
export function LText({ font, size, lh, tracking, weight, upper, style, ...rest }: Props) {
  const { rtl } = useLabContext();
  return (
    <Text
      {...rest}
      style={[
        font !== undefined && { fontFamily: font },
        size !== undefined && { fontSize: size },
        // Sans hauteur de ligne donnée, celle de la taille (sinon le 22 du kit coupe les grands caractères).
        (lh !== undefined || size !== undefined) && { lineHeight: lh ?? Math.round((size ?? 15) * 1.25) },
        tracking !== undefined && { letterSpacing: tracking },
        weight !== undefined && { fontWeight: weight },
        upper && styles.upper,
        style,
        rtl && styles.rtl,
      ]}
    />
  );
}

const styles = StyleSheet.create({
  upper: { textTransform: 'uppercase' },
  rtl: { letterSpacing: 0, writingDirection: 'rtl' },
});
