import { Check, Route, type LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';

import { BottomSheet } from '@/components/feedback/BottomSheet';
import { IconTile } from '@/components/ui/IconTile';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import type { Mentor } from '@/data/types';
import { CONCERN_ICON } from '@/features/profile/concern-icons';
import { concernLabel, CONCERNS, type Concern } from '@/features/profile/types';
import { useT } from '@/i18n';
import { makeStyles, useTheme } from '@/theme/scheme';

import { helpersFor } from '../match';

/** Ce pour quoi tu cherches quelqu'un : `step` suit ton parcours, sinon un des huit sujets. */
export type Need = 'step' | Concern;

/** « J'ai besoin d'aide pour… » : on ne propose que ce que nos mentors savent vraiment faire. */
export function NeedSheet({ visible, value, step, mentors, onPick, onClose }: { visible: boolean; value: Need; step?: string; mentors: Mentor[]; onPick: (n: Need) => void; onClose: () => void }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const choose = (n: Need) => {
    onPick(n);
    onClose();
  };
  const row = (key: Need, icon: LucideIcon, title: string, sub: string, off = false) => (
    <PressableScale key={key} haptic="select" scaleTo={0.985} disabled={off} onPress={() => choose(key)} style={[styles.row, off && { opacity: 0.45 }]} accessibilityState={{ selected: value === key, disabled: off }}>
      <IconTile icon={icon} tone="blue" size={40} radius={13} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text variant="bodyStrong" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="small" color={c.subtle} numberOfLines={2}>
          {sub}
        </Text>
      </View>
      {value === key ? <Check size={20} color={c.electric} strokeWidth={2.6} /> : null}
    </PressableScale>
  );
  return (
    <BottomSheet visible={visible} onClose={onClose} scroll>
      <View style={{ gap: 16 }}>
        <Text variant="title">{t('choose.needTitle')}</Text>
        <ListGroup>
          {row('step', Route, t(step ? 'choose.needStep' : 'choose.needAll'), step ?? t('choose.needStepAny'))}
          {CONCERNS.map((k) => {
            const n = helpersFor(mentors, { need: k }).length;
            return row(k, CONCERN_ICON[k], concernLabel(k), n ? t('choose.needCount', { count: n }) : t('choose.needNone'), !n);
          })}
        </ListGroup>
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles(() => ({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, paddingVertical: 10, paddingHorizontal: 14 },
}));
