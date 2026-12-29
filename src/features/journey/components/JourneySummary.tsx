import { ListRestart, Pencil } from '@/components/icons';
import { StyleSheet, View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { Text } from '@/components/ui/Text';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth, relativeDays } from '@/lib/date';
import { aurora } from '@/theme/tokens';

import { useJourney } from '../store';

/** En tête du Parcours : où tu en es, combien d'étapes ont glissé, et ta date d'arrivée (modifiable). Posé sur la nuit. */
export function JourneySummary({ onEditArrival, onReplan }: { onEditArrival: () => void; onReplan: () => void }) {
  const t = useT();
  const j = useJourney();
  // Sans date donnée, on ne compte pas les jours : ce serait une fausse certitude.
  const dated = useProfile((s) => !!s.profile.arrivalDate);
  const late = j.all.filter((i) => i.kind === 'official' && !i.done && daysFromToday(i.date) < 0).length;
  return (
    <View style={styles.card}>
      <View style={styles.top}>
      <ProgressRing progress={j.progress} size={76} stroke={6} color={aurora.glacier} colorTo={aurora.dawn} track="rgba(143,208,255,0.22)" textColor="#fff" />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="title" color="#fff">{t('journey.doneOf', { done: j.doneCount, total: j.total })}</Text>
        {late ? (
          <Text variant="small" color={aurora.dawnSoft}>
            {t('journey.lateCount', { count: late })}
          </Text>
        ) : null}
        <Text variant="small" color="rgba(255,255,255,0.8)">
          {dated ? t('journey.arrivalOn', { date: formatDayMonth(j.arrival), rel: relativeDays(j.arrival) }) : t('journey.arrivalGuess', { year: j.arrival.getFullYear() })}
        </Text>
      </View>
      <PressableScale onPress={onEditArrival} style={styles.edit} accessibilityLabel={t('journey.editArrival')}>
        <Pencil size={17} color="#fff" />
      </PressableScale>
      </View>
      {late ? (
        <PressableScale onPress={onReplan} haptic="press" style={styles.replan} accessibilityRole="button">
          <ListRestart size={17} color="#fff" />
          <Text variant="smallStrong" color="#fff">
            {t('journey.replan')}
          </Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 14, paddingTop: 2 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  replan: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 46, borderRadius: 23, backgroundColor: 'rgba(143,208,255,0.20)' },
  edit: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(143,208,255,0.20)', alignItems: 'center', justifyContent: 'center' },
});
