import { View } from 'react-native';

import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { daysFromToday, formatLong, formatTime, relativeDays, weekdayName } from '@/lib/date';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

import { bookMentor } from '../book';

const capital = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
/** « demain », « mer. 30 » : le plus court qui reste clair. */
export const shortDay = (d: Date) => (daysFromToday(d) <= 1 ? relativeDays(d) : `${weekdayName(d.getDay(), true)} ${d.getDate()}`);

/** Les prochains moments libres : un appui ouvre la demande, déjà remplie. */
export function Moments({ mentor, dates, topic }: { mentor: { id: string; firstName: string }; dates: Date[]; topic?: string }) {
  const { c, scheme } = useTheme();
  const t = useT();
  const styles = useStyles();
  return (
    <View style={styles.row}>
      {dates.map((d) => (
        <PressableScale
          key={d.toISOString()}
          haptic="select"
          onPress={() => bookMentor(mentor.id, { at: d, topic })}
          style={[styles.moment, scheme === 'dark' && styles.night]}
          accessibilityRole="button"
          accessibilityLabel={t('choose.momentA11y', { name: mentor.firstName, when: `${formatLong(d)}, ${formatTime(d)}` })}>
          <Text variant="caption" color={scheme === 'dark' ? 'rgba(255,255,255,0.84)' : c.subtle} numberOfLines={1}>
            {capital(shortDay(d))}
          </Text>
          <Text variant="h3" color={scheme === 'dark' ? '#fff' : c.navy}>
            {formatTime(d)}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
}

const useStyles = makeStyles(({ c }) => ({
  row: { flexDirection: 'row', gap: 8 },
  moment: { flex: 1, minHeight: 62, alignItems: 'center', justifyContent: 'center', gap: 1, borderRadius: radius.lg, borderWidth: 1, borderColor: c.line, backgroundColor: c.card },
  night: { borderColor: 'rgba(168,199,255,0.28)', backgroundColor: 'rgba(168,199,255,0.12)' },
}));
