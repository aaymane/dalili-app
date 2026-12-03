import { DoorClosed, DoorOpen } from 'lucide-react-native';
import { Trans } from 'react-i18next';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { IconTile } from '@/components/ui/IconTile';
import { Text } from '@/components/ui/Text';
import type { MentorRequest } from '@/features/mentors/api';
import { displayName, useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';

/** « Amine D. » → « Amine » : dans une phrase, on appelle quelqu'un par son prénom. */
const firstName = (s: string | null) => (s ?? '').trim().split(/\s+/)[0] ?? '';

/**
 * Les trois premières secondes de l'accueil mentor, comme côté étudiant : un énoncé en grand qui dit QUI compte sur
 * toi (le prénom de l'étudiant, en vert), puis le tableau des arrivées dit QUAND et QUOI faire. Sans appel ni
 * demande, il parle de ta porte (ouverte ou en pause).
 */
export function MentorStatement({ next, pending, open }: { next?: MentorRequest; pending: MentorRequest[]; open: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const name = useProfile((s) => displayName(s.profile));
  const evening = (() => {
    const h = new Date().getHours();
    return h >= 18 || h < 5;
  })();

  const student = firstName(next?.student ?? pending[0]?.student ?? null) || t('mentorHome.aStudent');
  const [key, values] = next
    ? (['mentorThread.next', { name, student }] as const)
    : pending.length === 1
      ? (['mentorThread.waitingOne', { name, student }] as const)
      : pending.length
        ? (['mentorThread.waitingMany', { name, count: pending.length }] as const)
        : open
          ? (['mentorThread.open', { name }] as const)
          : (['mentorThread.paused', { name }] as const);

  return (
    <View style={{ gap: 10 }}>
      <Animated.View entering={rise(0)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <IconTile icon={open ? DoorOpen : DoorClosed} tone={open ? "green" : "slate"} size={28} />
        <Text variant="smallStrong" color={c.subtle}>
          {t(evening ? 'mentorThread.evening' : 'mentorThread.morning')}
        </Text>
      </Animated.View>
      <Animated.View entering={rise(70)}>
        <Text variant="display" accessibilityRole="header">
          <Trans i18nKey={key} values={values} components={{ em: <Text variant="display" color={c.mentorInk} /> }} />
        </Text>
      </Animated.View>
    </View>
  );
}
