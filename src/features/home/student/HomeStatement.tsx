import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Trans } from 'react-i18next';

import { ArrowRight } from '@/components/ui/DirIcons';
import { Text } from '@/components/ui/Text';
import { useMorph } from '@/features/journey/morph/state';
import { useJourney } from '@/features/journey/store';
import { useTicket } from '@/features/journey/ticket';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

import { useEarthWindow } from './StudentSky';

/**
 * Les trois premières secondes : un seul énoncé, en grand (« Salma, une seule chose à faire. »), la Terre dessous
 * (voir StudentSky), et ta route au bas de la fenêtre. Le compte à rebours s'efface quand le billet est sur
 * l'accueil : il porte déjà le sien.
 */
export function HomeStatement({ days, countdown = true }: { days: number; countdown?: boolean }) {
  const t = useT();
  const ticket = useTicket();
  const j = useJourney();
  const name = useProfile((s) => s.profile.firstName.trim());
  const { from, to, dateKnown } = ticket.data;
  const transitioning = useMorph((s) => (s.open !== null && s.open.upcomingIndex === undefined) || s.advance !== null);
  const done = !j.current && !transitioning;
  const key = done ? (name ? 'thread.statementDone' : 'thread.statementDoneAnon') : name ? 'thread.statement' : 'thread.statementAnon';
  const gap = useEarthWindow();

  return (
    <View style={{ paddingHorizontal: 20 }}>
      <Animated.View entering={rise(0)}>
        <Text variant="display" accessibilityRole="header">
          <Trans i18nKey={key} values={{ name, city: to }} components={{ em: <Text variant="display" color={aurora.glacier} /> }} />
        </Text>
      </Animated.View>
      <View style={{ height: gap }} />
      <Animated.View entering={rise(120)} style={styles.route}>
        <Text variant="smallStrong" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
          {from}
        </Text>
        <ArrowRight size={14} color={aurora.dawn} />
        <Text variant="smallStrong" color="#fff" numberOfLines={1} style={{ flexShrink: 1 }}>
          {to}
        </Text>
        {countdown && dateKnown && days > 0 ? (
          <>
            <View style={styles.dot} />
            <Text variant="smallStrong" color={aurora.glacier}>
              {t('ticket.countdown', { n: days })}
            </Text>
          </>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  route: {
    alignSelf: 'center', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, minHeight: 38, borderRadius: 999, marginBottom: 6,
    backgroundColor: 'rgba(8,15,32,0.72)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.28)', boxShadow: 'inset 0px 1px 1px rgba(255,255,255,0.18), 0px 10px 24px rgba(0,0,0,0.35)',
  },
  dot: { width: 4, height: 4, borderRadius: 2, backgroundColor: 'rgba(168,199,255,0.6)' },
});
