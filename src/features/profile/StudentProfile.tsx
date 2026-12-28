import { router, type Href } from 'expo-router';
import { Bookmark, BrainCircuit, CalendarCheck2, FolderCheck, HeartHandshake } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ArcSheet } from '@/components/material/ArcSheet';
import { NightSky } from '@/components/material/NightSky';
import { GlassDock } from '@/components/ui/GlassDock';
import { ListRow, ListSection } from '@/components/ui/ListRow';
import { useMyBookings } from '@/data/hooks';
import { useLocalDb } from '@/data/local-db';
import { useMyApplication } from '@/features/mentors/hooks';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { SchemeContext } from '@/theme/scheme';

import { AvatarSheet } from './components/AvatarSheet';
import { NameCard } from './components/NameCard';
import { PassportBook } from './components/PassportBook';
import { Settings } from './components/Settings';
import { isInFrance, useProfile } from './store';

/**
 * Le profil de l'étudiant : ton passeport, ouvert sur la nuit. Qui tu es, et une case par étape. Dessous, ce que tu
 * gardes sur toi (rendez-vous, documents, guides, ce que Dalili sait) ; puis, sur la feuille, les réglages.
 */
export function StudentProfile() {
  const t = useT();
  const profile = useProfile((s) => s.profile);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [since] = useState(() => Date.now());
  const calls = useMyBookings().data.filter((b) => (b.status === 'pending' || b.status === 'confirmed') && new Date(b.startsAt).getTime() > since).length;
  const guides = useLocalDb((s) => s.savedGuides).length;
  const application = useMyApplication().data;
  const go = (h: Href) => () => router.push(h);

  return (
    <Screen
      backdrop={<NightSky part={1} />}
      tabBar
      padded={false}
      header={
        <SchemeContext value="dark">
          <AppHeader />
        </SchemeContext>
      }>
      <SchemeContext value="dark">
        <View style={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 18, gap: 18 }}>
          <Animated.View entering={rise()}>
            <PassportBook onPhoto={() => setAvatarOpen(true)} />
          </Animated.View>
          <Animated.View entering={rise(120)}>
            <GlassDock
              items={[
                { key: 'calls', label: t('profile.dockCalls'), icon: CalendarCheck2, onPress: go('/(app)/rendez-vous'), count: calls },
                { key: 'docs', label: t('profile.dockDocs'), icon: FolderCheck, onPress: go('/(app)/outils/documents') },
                { key: 'guides', label: t('profile.dockGuides'), icon: Bookmark, onPress: go('/(app)/(tabs)/explorer?tab=guides'), count: guides },
                { key: 'ai', label: t('profile.dockAi'), icon: BrainCircuit, onPress: go('/(app)/profil-ia') },
              ]}
            />
          </Animated.View>
        </View>
      </SchemeContext>
      <ArcSheet deep>
        <View style={{ paddingHorizontal: 20, paddingTop: 4, gap: 26 }}>
          {!profile.firstName.trim() ? <NameCard /> : null}
          {/* Un compte est étudiant OU mentor : l'étudiant arrivé en France peut candidater, l'équipe vérifie. */}
          <ListSection delay={60}>
            <ListRow icon={HeartHandshake} label={t('mentorApply.row')} sub={t(`mentorApply.rowSub.${isInFrance(profile) ? (application?.status ?? 'none') : 'abroad'}`)} onPress={go('/(app)/devenir-mentor')} />
          </ListSection>
          <Settings />
        </View>
      </ArcSheet>
      <AvatarSheet visible={avatarOpen} onClose={() => setAvatarOpen(false)} />
    </Screen>
  );
}
