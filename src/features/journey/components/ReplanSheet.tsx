import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { BottomSheet } from '@/components/feedback/BottomSheet';
import { toast } from '@/components/feedback/Toast';
import { ArrowRight } from '@/components/ui/DirIcons';
import { ListGroup } from '@/components/ui/ListGroup';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { enter } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';

import { planDates } from '../schedule';
import { useJourney, useJourneyStore } from '../store';

/** Combien d'étapes montrer avant de laisser choisir : assez pour comprendre, pas toute la liste. */
const SHOWN = 4;

/** « Refaire mon planning » : les étapes glissées repartent d'aujourd'hui. On voit les nouvelles dates avant de dire oui. */
export function ReplanSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const j = useJourney();
  const replan = useJourneyStore((s) => s.replan);
  const steps = j.all.flatMap((i) => (i.kind === 'official' ? [i] : []));
  const dates = planDates(
    steps.map((i) => i.step),
    j.arrival,
    new Date(),
    new Set(steps.filter((i) => i.done).map((i) => i.step.id)),
  );
  const late = steps.filter((i) => !i.done && daysFromToday(i.date) < 0).sort((a, b) => a.step.offsetDays - b.step.offsetDays);
  const go = () => {
    replan(late.length);
    haptics.success();
    toast(t('journey.replanDone'));
    onClose();
  };
  return (
    <BottomSheet visible={visible} onClose={onClose}>
      <View style={{ gap: 16 }}>
        <View style={{ gap: 6 }}>
          <Text variant="title">{t('journey.replan')}</Text>
          <Text variant="body" color={c.subtle}>
            {t('journey.replanText')}
          </Text>
        </View>
        <ListGroup>
          {late.slice(0, SHOWN).map((i, k) => (
            <Animated.View key={i.step.id} entering={enter(k + 2)} style={styles.row}>
              <Text variant="smallStrong" numberOfLines={2}>
                {i.step.title}
              </Text>
              <View style={styles.dates}>
                <Text variant="small" color={c.muted} style={{ textDecorationLine: 'line-through' }}>
                  {formatDayMonth(i.date)}
                </Text>
                <ArrowRight size={13} color={c.muted} />
                <Text variant="smallStrong" color={c.electric}>
                  {formatDayMonth(dates.get(i.step.id) ?? i.date)}
                </Text>
              </View>
            </Animated.View>
          ))}
        </ListGroup>
        <Text variant="small" color={c.subtle}>
          {t('journey.replanWarn')}
        </Text>
        <Button label={t('journey.replanGo')} onPress={go} disabled={!late.length} />
      </View>
    </BottomSheet>
  );
}

const useStyles = makeStyles(() => ({
  row: { paddingVertical: 12, paddingHorizontal: 14, gap: 4 },
  dates: { flexDirection: 'row', alignItems: 'center', gap: 6 },
}));
