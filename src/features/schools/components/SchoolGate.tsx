import { router } from 'expo-router';
import { GraduationCap } from 'lucide-react-native';
import { View } from 'react-native';

import { EmptyState } from '@/components/feedback/EmptyState';
import { Skeleton } from '@/components/feedback/Skeleton';
import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n';

/** La fiche d'une école n'est pas (encore) là : on montre sa place, puis une issue. Jamais un écran vide sans retour. */
export function SchoolGate({ loading }: { loading: boolean }) {
  const t = useT();
  return (
    <Screen header={<AppHeader back hideActions />}>
      {loading ? (
        <View style={{ gap: 14 }}>
          <Skeleton height={250} label={t('schools.opening')} />
          <Skeleton height={92} index={1} />
          <Skeleton height={140} index={2} />
        </View>
      ) : (
        <EmptyState icon={GraduationCap} title={t('schools.missingTitle')} text={t('schools.missingText')}>
          <Button label={t('schools.seeAll')} onPress={() => router.replace({ pathname: '/(app)/(tabs)/explorer', params: { tab: 'schools' } })} />
        </EmptyState>
      )}
    </Screen>
  );
}
