import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { toast } from '@/components/feedback/Toast';
import { Hourglass, Users } from '@/components/icons';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { ChevronRight } from '@/components/ui/DirIcons';
import { IconTile } from '@/components/ui/IconTile';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { useAnswerRequest, useGroupRequests, type GroupWithState } from '@/data/hooks';
import type { GroupRequest } from '@/data/types';
import { countries } from '@/features/profile/types';
import { useT } from '@/i18n';
import { relativeDays } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { useRoleTheme } from '@/theme';
import { leave, reflow, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

import { useJoinGroup } from './GroupCard';

/** Côté mentor, sur la page de son groupe : qui demande à entrer, et deux réponses possibles. */
export function JoinRequests({ groupId }: { groupId: string }) {
  const t = useT();
  const list = useGroupRequests(groupId);
  if (!list.length) return null;
  return (
    <Animated.View entering={rise()} exiting={leave} layout={reflow} style={{ gap: 12 }}>
      <Text variant="h2">{t('community.requests.title', { count: list.length })}</Text>
      {list.map((r) => (
        <Animated.View key={r.id} exiting={leave} layout={reflow}>
          <RequestCard r={r} />
        </Animated.View>
      ))}
    </Animated.View>
  );
}

function RequestCard({ r }: { r: GroupRequest }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const theme = useRoleTheme();
  const answer = useAnswerRequest();
  const name = r.name || t('community.requests.someone');
  const known = countries.find((x) => x.id === r.country);
  // Le nom du pays avant son drapeau : en arabe, un drapeau en tête ferait lire la ligne de gauche à droite.
  const about = [known && known.id !== 'other' ? `${t(`countries.${known.id}`)} ${known.flag}` : null, r.city ? t('community.requests.goingTo', { city: r.city }) : null].filter(Boolean).join(' · ');
  const reply = (accept: boolean) => {
    if (answer.isPending) return;
    if (accept) haptics.success();
    answer.mutate(
      { id: r.id, accept },
      {
        onSuccess: (done) => toast(t(!done ? 'community.requests.gone' : accept ? 'community.requests.accepted' : 'community.requests.refused', { name }), done && accept ? 'success' : 'info'),
        onError: () => toast(t('community.joinFailed'), 'info'),
      },
    );
  };
  return (
    <View style={styles.card}>
      <View style={styles.who}>
        <Avatar name={name} size={44} color={theme.accent} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="h3" numberOfLines={1}>
            {name}
          </Text>
          {about ? (
            <Text variant="small" color={c.subtle} numberOfLines={2}>
              {about}
            </Text>
          ) : null}
        </View>
        <Text variant="caption" color={c.muted}>
          {relativeDays(r.createdAt)}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Button size="md" variant="secondary" label={t('community.requests.refuse')} onPress={() => reply(false)} />
        </View>
        <View style={{ flex: 1 }}>
          <Button size="md" accent={theme.gradient} label={t('community.requests.accept')} onPress={() => reply(true)} />
        </View>
      </View>
    </View>
  );
}

/** Côté mentor, dans l'onglet Communauté : combien de demandes attendent, et le groupe à ouvrir. */
export function RequestsNotice({ groups, onOpen }: { groups: GroupWithState[]; onOpen: (id: string) => void }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const list = useGroupRequests();
  // La demande qui attend depuis le plus longtemps d'abord.
  const first = groups.find((g) => g.id === list[0]?.groupId);
  if (!first) return null;
  return (
    <PressableScale scaleTo={0.985} onPress={() => onOpen(first.id)} style={[styles.card, styles.who]} accessibilityRole="button">
      <IconTile icon={Users} tone="green" size={44} radius={15} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="h3">{t('community.requests.title', { count: list.length })}</Text>
        <Text variant="small" color={c.subtle} numberOfLines={1}>
          {first.name}
        </Text>
      </View>
      <ChevronRight size={16} color={c.muted} />
    </PressableScale>
  );
}

/** Côté étudiant, sur la page d'un groupe sur demande : demander, attendre, ou savoir que c'est non. */
export function AskToJoin({ g }: { g: GroupWithState }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const join = useJoinGroup();
  if (g.request === 'refused')
    return (
      <Text variant="small" color={c.subtle} align="center">
        {t('community.ask.refused')}
      </Text>
    );
  if (g.request === 'pending')
    return (
      <Animated.View key="pending" entering={rise()} style={[styles.card, { gap: 14 }]}>
        <View style={styles.who}>
          <IconTile icon={Hourglass} tone="blue" size={44} radius={15} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="h3">{t('community.ask.sentTitle')}</Text>
            <Text variant="small" color={c.subtle}>
              {t('community.ask.sentText')}
            </Text>
          </View>
        </View>
        <Button size="md" variant="secondary" label={t('community.ask.cancel')} onPress={() => join(g)} />
      </Animated.View>
    );
  return (
    <View style={{ gap: 10 }}>
      <Button label={t('community.ask.cta')} onPress={() => join(g)} />
      <Text variant="small" color={c.subtle} align="center">
        {t('community.ask.seen')}
      </Text>
    </View>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  card: { padding: 14, gap: 14, borderRadius: radius.lg, backgroundColor: c.card, ...shadow.sm },
  who: { flexDirection: 'row', alignItems: 'center', gap: 12 },
}));
