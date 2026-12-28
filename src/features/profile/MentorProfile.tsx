import { router, type Href } from 'expo-router';
import { CalendarCheck2, CalendarClock, Eye, HandHeart, PenLine, Star } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { ListRow, ListSection } from '@/components/ui/ListRow';
import { splitMentorAgenda } from '@/features/mentors/appointments';
import { useMentorRequests, useMentorSlots, useMyMentor } from '@/features/mentors/hooks';
import { formatDecimal, useT } from '@/i18n';
import { useRoleTheme } from '@/theme';
import { rise } from '@/theme/motion';
import { useTheme } from '@/theme/scheme';

import { AvatarSheet } from './components/AvatarSheet';
import { IdentityCard } from './components/IdentityCard';
import { NameCard } from './components/NameCard';
import { Settings } from './components/Settings';
import { useProfile } from './store';

/** Le profil du mentor : sa carte, son activité, ses réglages. */
export function MentorProfile() {
  const { c } = useTheme();
  const t = useT();
  const { accent } = useRoleTheme();
  const profile = useProfile((s) => s.profile);
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [since] = useState(() => Date.now());
  const mentor = useMyMentor().data;
  const requests = useMentorRequests().data ?? [];
  const slots = useMentorSlots(mentor?.id).data ?? [];
  const agenda = splitMentorAgenda(requests);
  const helped = new Set(requests.filter((r) => r.status === 'confirmed' || r.status === 'done').map((r) => r.student ?? r.id)).size;
  const calls = requests.filter((r) => r.status === 'done' || (r.status === 'confirmed' && new Date(r.startsAt).getTime() < since)).length;
  const go = (h: Href) => () => router.push(h);
  const city = mentor?.city ?? profile.mentorCity ?? t('common.france');
  const stats = [
    {
      value: mentor && mentor.sessions > 0 ? formatDecimal(mentor.rating) : '—',
      label: mentor && mentor.sessions > 0 ? t('profile.mentorRating') : t('mentorHome.notRated'),
      icon: <Star size={14} color={c.mentorGlow} fill={mentor && mentor.sessions > 0 ? c.mentorGlow : 'transparent'} />,
    },
    { value: String(calls), label: t('mentorHome.calls') },
    { value: String(helped), label: t('profile.studentsHelped', { count: helped }) },
  ];

  return (
    <Screen sky="mentor" tabBar padded={false} header={<AppHeader />}>
      <View style={{ paddingHorizontal: 20, gap: 26 }}>
        <Animated.View entering={rise()}>
          <IdentityCard
            name={`${profile.firstName} ${profile.lastName}`.trim()}
            avatarUri={profile.avatarUri}
            line={t('profile.mentorIn', { city })}
            role={t('roles.mentor')}
            verified
            stats={stats}
            accent={accent}
            onAvatar={() => setAvatarOpen(true)}
            avatarA11y={profile.avatarUri ? t('profile.changePhoto') : t('profile.addPhoto')}
          />
        </Animated.View>
        {!profile.firstName.trim() ? <NameCard /> : null}
        <ListSection title={t('profile.sectionMentor')} delay={60}>
          <ListRow
            icon={CalendarCheck2}
            label={t('agenda.title')}
            sub={agenda.toHandle.length ? t('profile.toHandle', { count: agenda.toHandle.length }) : agenda.upcoming.length ? t('profile.upcomingCalls', { count: agenda.upcoming.length }) : t('profile.agendaClear')}
            onPress={() => router.navigate('/(app)/(tabs)/agenda')}
          />
          <ListRow icon={CalendarClock} label={t('mentorHome.slots')} sub={slots.length ? t('mentorHome.slotsCount', { count: slots.length }) : t('mentorHome.slotsNone')} onPress={go('/(app)/creneaux')} />
          <ListRow icon={PenLine} label={t('mentorHome.editSheet')} sub={t('mentorHome.editSheetSub')} onPress={go('/(app)/ma-fiche')} />
          <ListRow icon={Eye} label={t('mentorHome.publicProfile')} sub={t('mentorHome.publicProfileSub')} onPress={mentor ? () => router.push({ pathname: '/(app)/mentor/[id]', params: { id: mentor.id } }) : undefined} />
          <ListRow icon={HandHeart} label={t('profile.charter')} sub={mentor?.charterOk === false ? t('profile.charterToAccept') : t('profile.charterOk')} onPress={go('/(app)/charte-mentor')} />
        </ListSection>
        <Settings />
      </View>
      <AvatarSheet visible={avatarOpen} onClose={() => setAvatarOpen(false)} />
    </Screen>
  );
}
