import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { AppHeader } from '@/components/layout/AppHeader';
import { ArcSheet } from '@/components/material/ArcSheet';
import { Reveal } from '@/components/motion/Reveal';
import { Screen } from '@/components/layout/Screen';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { useGroups, useMentors, useMyBookings } from '@/data/hooks';
import { ArrivalSheet } from '@/features/journey/components/ArrivalSheet';
import { Ticket } from '@/features/journey/components/Ticket';
import { useMorph } from '@/features/journey/morph/state';
import { useMorningCountdown, useTicket } from '@/features/journey/ticket';
import { splitAppointments } from '@/features/mentors/appointments';
import { BookingCard } from '@/features/mentors/components/BookingCard';
import { ListGroup } from '@/components/ui/ListGroup';
import { GroupRow } from '@/features/community/components/GroupCard';
import { MentorTile } from '@/features/mentors/components/MentorCard';
import { rankMentors } from '@/features/mentors/match';
import { MentorsSoon } from '@/features/mentors/components/MentorsSoon';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { rise } from '@/theme/motion';
import { SchemeContext } from '@/theme/scheme';

import { AskField } from './AskField';
import { HomeStatement } from './student/HomeStatement';
import { useSyncDawn } from '@/components/material/dawn';
import { useJourney } from '@/features/journey/store';

import { JourneyThread } from './student/JourneyThread';
import { StudentSky } from './student/StudentSky';
import { ToolsGrid } from './ToolsGrid';

/**
 * Accueil Étudiant, composé autour d'un seul point focal. En haut, la route et un énoncé en grand ; dessous, le
 * fil du parcours qui descend jusqu'à « Ta prochaine démarche » (la carte qui s'ouvre en fiche), puis continue
 * vers l'arrivée — la ville, ou le billet une fois débloqué. Ensuite seulement : demander à Dalili, ton appel,
 * les mentors, les outils et les communautés.
 */
export function StudentHome() {
  const profile = useProfile((s) => s.profile);
  const { data: mentors = [] } = useMentors();
  const { data: groups } = useGroups();
  const { data: allBookings } = useMyBookings();
  // Prochaine demande en attente ou prochain appel (le plus proche d'abord) ; un appel terminé disparaît d'ici.
  const bookings = splitAppointments(allBookings).upcoming;
  const morphOpen = useMorph((s) => s.open !== null);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const ticket = useTicket();
  // Le jour se lève avec le parcours : la même lumière sur tous les écrans.
  const { progress } = useJourney();
  useSyncDawn(progress);
  // Les volets du matin : le compte à rebours d'hier, puis le volet tombe sur celui d'aujourd'hui (une fois par jour).
  // Il est en haut de l'accueil dès que la date d'arrivée est connue, billet débloqué ou non.
  const days = useMorningCountdown(ticket.data.days, ticket.data.dateKnown && ticket.data.days > 0);
  const t = useT();

  const city = profile.destinationCity;
  const suggested = rankMentors(mentors, profile).slice(0, 6);
  const cityGroups = groups.filter((g) => !city || g.city === city).slice(0, 3);
  const booking = bookings[0];
  const bookingMentor = booking ? mentors.find((m) => m.id === booking.mentorId) : null;

  return (
    <Screen
      backdrop={<StudentSky country={profile.country} from={ticket.data.from} to={city} progress={progress} />}
      tabBar
      padded={false}
      scrollProps={{ scrollEnabled: !morphOpen }}
      header={
        <SchemeContext value="dark">
          <AppHeader />
        </SchemeContext>
      }>
      <SchemeContext value="dark">
        <HomeStatement days={days} countdown={!ticket.onHome} />
      </SchemeContext>
      <ArcSheet>
      <View style={{ paddingHorizontal: 20, paddingTop: 4, gap: 22 }}>
        <JourneyThread
          onArrival={() => setArrivalOpen(true)}
          destination={ticket.onHome ? <Ticket data={{ ...ticket.data, days }} onPress={() => setArrivalOpen(true)} /> : undefined}
        />
        <Animated.View entering={rise(240)}>
          <AskField />
        </Animated.View>
      </View>

      <View style={{ paddingHorizontal: 20, gap: 28, marginTop: 28 }}>
        {booking && bookingMentor ? <BookingCard booking={booking} mentor={bookingMentor} /> : null}

        <Reveal>
          <SectionHeader
            title={t('home.mentors')}
            subtitle={city ? t('home.mentorsCity', { city }) : t('home.mentorsAny')}
            action={suggested.length ? t('common.all') : undefined}
            onAction={() => router.navigate('/(app)/(tabs)/explorer')}
          />
          {suggested.length ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -20, overflow: 'visible' }} contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 8, gap: 12 }}>
              {suggested.map(({ m, match }) => (
                <MentorTile key={m.id} m={m} match={match} />
              ))}
            </ScrollView>
          ) : (
            <MentorsSoon />
          )}
        </Reveal>

        <Reveal>
          <SectionHeader title={t('home.tools')} subtitle={t('home.toolsSub')} />
          <ToolsGrid />
        </Reveal>

        <Reveal>
          <SectionHeader title={city ? t('home.communitiesCity', { city }) : t('home.communities')} subtitle={t('home.communitiesSub')} action={t('common.see')} onAction={() => router.navigate('/(app)/(tabs)/communaute')} />
          <ListGroup>
            {cityGroups.map((g) => (
              <GroupRow key={g.id} g={g} />
            ))}
          </ListGroup>
        </Reveal>
      </View>
      </ArcSheet>
      <ArrivalSheet visible={arrivalOpen} onClose={() => setArrivalOpen(false)} />
    </Screen>
  );
}
