import { ScrollView } from 'react-native';
import Animated from 'react-native-reanimated';

import { MessageCircle, FileText, MapPin, type Icon } from '@/components/icons';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useJourney } from '@/features/journey/store';
import { useTicket } from '@/features/journey/ticket';
import { useT } from '@/i18n';
import { leave, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

/**
 * Pas encore écrit à ton mentor : trois débuts de message. Ils se posent dans le champ, tu les relis, tu les changes ;
 * rien ne part tout seul. « Où j'en suis » est rempli avec ton vrai parcours.
 */
export function Starters({ onPick }: { onPick: (text: string) => void }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const j = useJourney();
  const ticket = useTicket().data;
  const next = j.current?.kind === 'official' ? j.current.step.title : null;
  const status = [
    t('messages.starters.statusDone', { done: j.doneCount, total: j.total }),
    next ? t('messages.starters.statusNext', { step: next }) : null,
    ticket.dateKnown && ticket.days > 0 ? t('messages.starters.statusArrival', { date: ticket.date }) : null,
  ]
    .filter(Boolean)
    .join(' ');
  const items: [string, Icon, string][] = [
    [t('messages.starters.status'), MapPin, status],
    [t('messages.starters.papers'), FileText, t('messages.starters.papersText')],
    [t('messages.starters.stuck'), MessageCircle, t('messages.starters.stuckText')],
  ];
  return (
    <Animated.View entering={rise(240)} exiting={leave}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={styles.scroll} contentContainerStyle={styles.row}>
        {items.map(([label, Icon, text]) => (
          <PressableScale key={label} haptic="select" onPress={() => onPick(text)} style={styles.chip} accessibilityHint={text}>
            <Icon size={16} color={c.electric} />
            <Text variant="smallStrong">{label}</Text>
          </PressableScale>
        ))}
      </ScrollView>
    </Animated.View>
  );
}

const useStyles = makeStyles(({ c }) => ({
  scroll: { marginHorizontal: -20 },
  row: { gap: 8, paddingHorizontal: 20, paddingBottom: 10 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: c.card, borderWidth: 1, borderColor: c.line },
}));
