import { Pencil } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { SpatialCard } from '@/components/material/SpatialCard';
import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth, relativeDays } from '@/lib/date';
import { aurora } from '@/theme/tokens';

import { useJourney } from '../store';

/** En tête du Parcours : où tu en es, combien d'étapes ont glissé, et ta date d'arrivée (modifiable). */
export function JourneySummary({ onEditArrival }: { onEditArrival: () => void }) {
  const t = useT();
  const j = useJourney();
  const late = j.all.filter((i) => !i.done && daysFromToday(i.date) < 0).length;
  return (
    <SpatialCard dawn={j.progress} contentStyle={styles.card}>
      <ProgressRing progress={j.progress} size={64} stroke={5} color={aurora.glacier} colorTo={aurora.dawn} track="rgba(143,208,255,0.22)" textColor="#fff" />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="h3" color="#fff">{t('journey.doneOf', { done: j.doneCount, total: j.total })}</Text>
        {late ? (
          <Text variant="small" color={aurora.dawnSoft}>
            {t('journey.lateCount', { count: late })}
          </Text>
        ) : null}
        <Text variant="small" color="rgba(255,255,255,0.8)">
          {t('journey.arrivalOn', { date: formatDayMonth(j.arrival), rel: relativeDays(j.arrival) })}
        </Text>
      </View>
      <PressableScale onPress={onEditArrival} style={styles.edit} accessibilityLabel={t('journey.editArrival')}>
        <Pencil size={17} color="#fff" />
      </PressableScale>
    </SpatialCard>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18, minHeight: 118 },
  edit: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(143,208,255,0.20)', alignItems: 'center', justifyContent: 'center' },
});
