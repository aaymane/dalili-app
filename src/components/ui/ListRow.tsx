import type { Icon } from '@/components/icons';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';

import { ChevronRight } from './DirIcons';
import { IconGlass } from './IconGlass';
import { ListGroup } from './ListGroup';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

/**
 * Une ligne de liste (réglages, raccourcis) : une icône maison dans son rond de nuit, le libellé, une précision,
 * et une flèche, un interrupteur ou rien. `danger` : action qui sort ou supprime (rouge).
 */
export function ListRow({ icon: Icon, label, sub, onPress, right, danger }: { icon: Icon; label: string; sub?: string; onPress?: () => void; right?: ReactNode; danger?: boolean }) {
  const { c } = useTheme();
  const styles = useStyles();
  return (
    <PressableScale onPress={onPress} disabled={!onPress && !right} scaleTo={0.985} style={styles.row} accessibilityRole={onPress ? 'button' : undefined}>
      <ListIcon icon={Icon} danger={danger} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="bodyStrong" color={danger ? c.danger : c.navy}>
          {label}
        </Text>
        {sub ? (
          <Text variant="caption" color={c.muted} numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
      </View>
      {right ?? (onPress ? <ChevronRight size={16} color={c.muted} /> : null)}
    </PressableScale>
  );
}

/** L'icône d'une ligne, seule (pour une ligne au contenu particulier, comme « Apparence »). */
export function ListIcon({ icon, danger }: { icon: Icon; danger?: boolean }) {
  return <IconGlass icon={icon} size={40} tone={danger ? 'red' : undefined} />;
}

/** Une section de lignes : un titre discret (facultatif) au-dessus d'une liste. Elle monte avec `delay`. */
export function ListSection({ title, children, delay = 0 }: { title?: string; children: ReactNode; delay?: number }) {
  const { c } = useTheme();
  return (
    <Animated.View entering={rise(delay)} style={{ gap: 8 }}>
      {title ? (
        <Text variant="smallStrong" color={c.muted} style={{ paddingStart: 4 }}>
          {title}
        </Text>
      ) : null}
      <ListGroup>{children}</ListGroup>
    </Animated.View>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 14, paddingVertical: 12, minHeight: 60 },
}));
