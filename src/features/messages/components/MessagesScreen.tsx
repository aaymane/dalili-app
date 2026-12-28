import { router } from 'expo-router';
import { Lock } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { MessagesIcon } from '@/components/icons';
import { EmptyState } from '@/components/feedback/EmptyState';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { PressableScale } from '@/components/ui/PressableScale';
import { Text } from '@/components/ui/Text';
import { MentorIdeas } from '@/features/mentors/components/MentorIdeas';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { useRoleTheme } from '@/theme';
import { enter, rise } from '@/theme/motion';
import { makeStyles, useTheme } from '@/theme/scheme';
import { radius } from '@/theme/tokens';

import { useConversations } from '../hooks';
import { ConversationRow } from './ConversationRow';

/**
 * Messages : tes conversations dans le rôle actif (étudiant ou mentor), la plus récente en haut.
 * Page (depuis l'en-tête, avec retour) ou onglet de l'espace mentor (`tab`).
 */
export function MessagesScreen({ tab }: { tab?: boolean }) {
  const { c } = useTheme();
  const t = useT();
  const styles = useStyles();
  const role = useProfile((s) => s.profile.activeRole);
  const theme = useRoleTheme();
  const q = useConversations();
  const list = (q.data ?? []).filter((c) => c.asRole === role);

  return (
    <Screen sky={theme.role} tabBar={tab} padded={false} header={tab ? <AppHeader /> : <AppHeader back hideActions />}>
      <View style={{ paddingHorizontal: 20, gap: 14 }}>
        <Animated.View entering={rise()} style={{ gap: 4 }}>
          <Text variant="hero">{t('messages.title')}</Text>
          <Text variant="body" color={c.subtle}>
            {role === 'mentor' ? t('messages.subMentor') : t('messages.subStudent')}
          </Text>
        </Animated.View>
        {q.isError ? (
          <Animated.View entering={rise()} style={[styles.card, styles.state]}>
            <Text variant="small" color={c.subtle} style={{ flex: 1 }}>
              {t('messages.loadError')}
            </Text>
            <PressableScale onPress={() => void q.refetch()} hitSlop={6} style={styles.retry} accessibilityLabel={t('common.retry')}>
              <Text variant="smallStrong" color={theme.accent}>
                {t('common.retry')}
              </Text>
            </PressableScale>
          </Animated.View>
        ) : !q.isPending && !list.length ? (
          <>
            <EmptyState icon={MessagesIcon} tone={role === 'mentor' ? 'green' : 'blue'} title={t('messages.emptyTitle')} text={role === 'mentor' ? t('messages.emptyMentor') : t('messages.emptyStudent')}>
              {role === 'mentor' ? <Button label={t('messages.openSlots')} size="md" variant="secondary" onPress={() => router.push('/(app)/creneaux')} /> : null}
            </EmptyState>
            {role === 'mentor' ? null : <MentorIdeas />}
          </>
        ) : !list.length ? null : (
          <>
            <View style={styles.card}>
              {list.map((c, i) => (
                <Animated.View key={c.id} entering={enter(i + 1)} style={i > 0 && styles.sep}>
                  <ConversationRow c={c} />
                </Animated.View>
              ))}
            </View>
            <Animated.View entering={rise(200)} style={styles.privacy}>
              <Lock size={12} color={c.muted} />
              <Text variant="caption" color={c.muted}>
                {t('messages.private')}
              </Text>
            </Animated.View>
          </>
        )}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles(({ c, shadow }) => ({
  card: { borderRadius: radius.xl, backgroundColor: c.surface, overflow: 'hidden', ...shadow.sm },
  state: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
  retry: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 },
  privacy: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  sep: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
}));
