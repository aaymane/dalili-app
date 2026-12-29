import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { Text } from '@/components/ui/Text';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';

type Props = {
  what: 'mentor' | 'group' | 'event';
  /** L'état de la liste où on cherche : encore en route, en panne, ou lue sans rien trouver. */
  query: { isFetching: boolean; isError: boolean; refetch: () => unknown };
};

const LIST = { mentor: '/(app)/(tabs)/explorer', group: '/(app)/(tabs)/communaute', event: '/(app)/(tabs)/communaute' } as const;

/** Une fiche ouverte par un lien ou une alerte, mais qui n'est pas (ou plus) là : jamais une page blanche, toujours une sortie. */
export function Missing({ what, query }: Props) {
  const t = useT();
  const { c } = useTheme();
  return (
    <Screen sky="student" header={<AppHeader back hideActions />}>
      {query.isFetching ? (
        <ActivityIndicator color={c.electric} style={{ marginTop: 56 }} accessibilityLabel={t('missing.loading')} />
      ) : (
        <Animated.View entering={rise()} style={{ gap: 20, paddingTop: 32 }}>
          <View style={{ gap: 8 }}>
            <Text variant="h2" align="center" accessibilityRole="header">
              {t(query.isError ? 'missing.offline' : `missing.${what}`)}
            </Text>
            <Text variant="body" color={c.muted} align="center">
              {t(query.isError ? 'missing.offlineText' : 'missing.text')}
            </Text>
          </View>
          {query.isError ? (
            <Button label={t('missing.retry')} onPress={() => void query.refetch()} />
          ) : (
            <Button label={t(what === 'mentor' ? 'missing.seeMentors' : 'missing.seeCommunity')} onPress={() => router.replace(LIST[what])} />
          )}
        </Animated.View>
      )}
    </Screen>
  );
}
