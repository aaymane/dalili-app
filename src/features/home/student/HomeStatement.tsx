import { Plane } from 'lucide-react-native';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Trans } from 'react-i18next';

import { IconTile } from '@/components/ui/IconTile';
import { Text } from '@/components/ui/Text';
import { SplitFlap } from '@/features/home/mentor/SplitFlap';
import { useMorph } from '@/features/journey/morph/state';
import { useJourney } from '@/features/journey/store';
import { useTicket } from '@/features/journey/ticket';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';

/** Repère du nombre dans la traduction du compte à rebours (« J-{{n}} », « {{n}} يومًا »). */
const SLOT = '\u0001';

/**
 * Les trois premières secondes, en haut de l'accueil : la route (« ALGER → LYON » et le compte à rebours en
 * volets, qui tombent chaque matin — sauf quand le billet est sur l'accueil : il porte déjà le sien), puis un seul
 * énoncé, en grand — « Salma, une seule chose à faire. » — qui annonce la carte juste dessous.
 */
export function HomeStatement({ days, countdown = true }: { days: number; countdown?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const ticket = useTicket();
  const j = useJourney();
  const name = useProfile((s) => s.profile.firstName.trim());
  const { from, to, dateKnown } = ticket.data;
  const transitioning = useMorph((s) => (s.open !== null && s.open.upcomingIndex === undefined) || s.advance !== null);
  const done = !j.current && !transitioning;
  const key = done ? (name ? 'thread.statementDone' : 'thread.statementDoneAnon') : name ? 'thread.statement' : 'thread.statementAnon';
  const [pre = '', post = ''] = t('ticket.countdown', { n: SLOT }).split(SLOT).map((x) => x.trim());

  return (
    <View style={{ gap: 12 }}>
      <Animated.View entering={rise(0)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 28 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
          <Text variant="smallStrong" color={c.subtle} numberOfLines={1} style={{ flexShrink: 1 }}>
            {from}
          </Text>
          <IconTile icon={Plane} size={26} />
          <Text variant="smallStrong" color={c.subtle} numberOfLines={1} style={{ flexShrink: 1 }}>
            {to}
          </Text>
        </View>
        {countdown && dateKnown && days > 0 ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3, marginStart: 'auto' }} accessible accessibilityLabel={t('ticket.countdown', { n: days })}>
            {pre ? (
              <Text variant="overline" color={c.navy}>
                {pre}
              </Text>
            ) : null}
            <SplitFlap value={String(days)} label={t('ticket.countdown', { n: days })} size="ticketSm" mode="counter" tick />
            {post ? (
              <Text variant="overline" color={c.navy}>
                {post}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Animated.View>
      <Animated.View entering={rise(70)}>
        <Text variant="display" accessibilityRole="header">
          <Trans i18nKey={key} values={{ name, city: to }} components={{ em: <Text variant="display" color={c.electric} /> }} />
        </Text>
      </Animated.View>
    </View>
  );
}
