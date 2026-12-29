import { useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { ChevronLeft } from '@/components/ui/DirIcons';
import { FlightPath } from '@/components/motion/FlightPath';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';
import { aurora, materials } from '@/theme/tokens';
import { rise } from '@/theme/motion';

type Props = {
  overline: string;
  title: string;
  subtitle?: string;
  step: number;
  total: number;
  onBack?: () => void;
  accent?: string;
  /** Change la clé pour rejouer l'animation d'entrée du titre. */
  animKey?: string | number;
};

/** En-tête des écrans à étapes : retour, « ÉTAPE 1/4 · DALILI », titre, et le trajet qui avance. */
export function StepHeader({ overline, title, subtitle, step, total, onBack, accent, animKey }: Props) {
  const { c } = useTheme();
  const styles = useStyles();
  const t = useT();
  const { width } = useWindowDimensions();
  accent ??= c.electric;
  return (
    <View style={{ paddingHorizontal: 22 }}>
      {onBack ? (
        <PressableScale onPress={onBack} style={styles.back} accessibilityLabel={t('common.back')}>
          <ChevronLeft size={18} color={c.navy} />
        </PressableScale>
      ) : (
        <View style={{ height: 44 }} />
      )}
      <Animated.View key={animKey} entering={rise()}>
        <Text variant="overline" color={aurora.glacier} style={{ marginTop: 18 }}>
          {overline}
        </Text>
        <Text variant="hero" style={{ marginTop: 8, fontSize: 31, lineHeight: 37, letterSpacing: -0.6 }}>
          {title}
        </Text>
        {subtitle ? (
          <Text variant="small" color={c.subtle} style={{ marginTop: 10, maxWidth: 320 }}>
            {subtitle}
          </Text>
        ) : null}
      </Animated.View>
      <View style={styles.path}>
        <FlightPath width={Math.min(width, 560) - 44} progress={(step + 1) / total} stops={total} color={accent} />
      </View>
    </View>
  );
}

const useStyles = makeStyles(({ scheme }) => ({
  back: { width: 44, height: 44, borderRadius: 22, backgroundColor: materials[scheme].frosted, borderWidth: 1, borderColor: materials[scheme].edge, alignItems: 'center', justifyContent: 'center' },
  path: { alignSelf: 'center', marginTop: 14, marginBottom: 14 },
}));
