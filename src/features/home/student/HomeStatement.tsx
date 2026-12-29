import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Trans } from 'react-i18next';

import { Text } from '@/components/ui/Text';
import { useMorph } from '@/features/journey/morph/state';
import { useJourney } from '@/features/journey/store';
import { useTicket } from '@/features/journey/ticket';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { aurora } from '@/theme/tokens';

import { useEarthWindow } from './StudentSky';

/** Les trois premières secondes : un seul énoncé, en grand (« Salma, une seule chose à faire. »), puis la Terre (voir StudentSky). */
export function HomeStatement() {
  // `t` est donné à Trans : sans lui, le titre restait dans l'ancienne langue après un changement dans le Profil.
  const t = useT();
  const ticket = useTicket();
  const j = useJourney();
  const name = useProfile((s) => s.profile.firstName.trim());
  const transitioning = useMorph((s) => (s.open !== null && s.open.upcomingIndex === undefined) || s.advance !== null);
  const done = !j.current && !transitioning;
  const key = done ? (name ? 'thread.statementDone' : 'thread.statementDoneAnon') : name ? 'thread.statement' : 'thread.statementAnon';
  const gap = useEarthWindow();

  return (
    <View style={{ paddingHorizontal: 20 }}>
      <Animated.View entering={rise(0)}>
        <Text variant="display" accessibilityRole="header">
          <Trans t={t} i18nKey={key} values={{ name, city: ticket.data.to }} components={{ em: <Text variant="display" color={aurora.glacier} /> }} />
        </Text>
      </Animated.View>
      <View style={{ height: gap }} />
    </View>
  );
}
