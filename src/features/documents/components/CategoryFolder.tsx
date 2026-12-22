import { Plus } from 'lucide-react-native';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { GlassFolder } from '@/components/material/SoftGlass';
import { FOLDER_TOP } from '@/components/material/soft-glass-shapes';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { enter } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { motion } from '@/theme/tokens';

import { CATEGORY_LOOK, CATEGORY_MATTER, type Category } from '../categories';

type Props = {
  category: Category;
  /** Les noms des papiers rangés dedans, les plus récents d'abord. */
  papers: string[];
  width: number;
  height?: number;
  index?: number;
  onPress?: () => void;
  onAdd?: () => void;
  big?: boolean;
};

/** Une rubrique du coffre : un dossier en verre dépoli. Ses papiers en sortent, et montent encore sous le doigt. */
export function CategoryFolder({ category, papers, width, height = 192, index = 0, onPress, onAdd, big }: Props) {
  const { c, tones } = useTheme();
  const t = useT();
  const styles = useStyles();
  const reduce = useReducedMotion();
  const open = useSharedValue(reduce ? 1 : 0);
  const Icon = CATEGORY_LOOK[category].icon;
  const name = t(`vault.categories.${category}`);
  const countLabel = papers.length ? t('vault.count', { count: papers.length }) : t('vault.empty');
  // Les papiers sortent du dossier à l'ouverture de l'écran (et quand on en range un premier).
  useEffect(() => {
    if (!reduce) open.set(withDelay(220 + index * 70, withSpring(1, motion.springSoft)));
  }, [open, reduce, index]);
  const lift = (to: number) => {
    if (!reduce && papers.length) open.set(withSpring(to, motion.springSoft));
  };
  const top = big ? 96 : undefined;
  const words = (
    <>
      <Icon size={big ? 26 : 20} color={tones[CATEGORY_LOOK[category].tone].ink} style={{ marginTop: (top ?? FOLDER_TOP) + 13 }} />
      <View style={{ flex: 1 }} />
      <Text variant={big ? 'title' : 'h3'} numberOfLines={big ? 1 : 2} style={{ paddingEnd: onAdd ? 46 : 0 }}>
        {name}
      </Text>
      <Text variant={big ? 'small' : 'caption'} color={c.subtle}>
        {countLabel}
      </Text>
    </>
  );
  return (
    <Animated.View entering={enter(index)}>
      <GlassFolder id={category} colors={CATEGORY_MATTER[category]} width={width} height={height} top={top} papers={papers} open={open}>
        {onPress ? (
          <PressableScale onPress={onPress} onPressIn={() => lift(1.22)} onPressOut={() => lift(1)} scaleTo={0.98} style={styles.face} accessibilityLabel={`${name}, ${countLabel}`}>
            {words}
          </PressableScale>
        ) : (
          <View style={styles.face} accessible accessibilityRole="header" accessibilityLabel={`${name}, ${countLabel}`}>
            {words}
          </View>
        )}
        {onAdd ? (
          <View style={styles.add}>
            <PressableScale onPress={onAdd} haptic="press" scaleTo={0.9} style={styles.hit} accessibilityLabel={t('vault.addIn', { category: name })}>
              <View style={styles.plus}>
                <Plus size={18} color="#fff" strokeWidth={2.4} />
              </View>
            </PressableScale>
          </View>
        ) : null}
      </GlassFolder>
    </Animated.View>
  );
}

const useStyles = makeStyles(({ c, scheme }) => ({
  face: { flex: 1, paddingHorizontal: 14, paddingBottom: 13 },
  add: { position: 'absolute', end: 6, bottom: 6 },
  hit: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: scheme === 'dark' ? c.electric : c.navyInk, boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.35), 0px 5px 10px rgba(8,18,60,0.28)' },
}));
