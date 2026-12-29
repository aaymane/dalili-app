import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { MapPin, Plane } from '@/components/icons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { AppHeader } from '@/components/layout/AppHeader';
import { Screen } from '@/components/layout/Screen';
import { useSyncDawn } from '@/components/material/dawn';
import { Reveal } from '@/components/motion/Reveal';
import { useScrollY } from '@/components/motion/scroll';
import { ChevronRight } from '@/components/ui/DirIcons';
import { ListGroup } from '@/components/ui/ListGroup';
import { PressableScale } from '@/components/ui/PressableScale';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { Text } from '@/components/ui/Text';
import { useEvents, useGroups, useMentors, useMyBookings } from '@/data/hooks';
import { EventRow, GroupRow } from '@/features/community/components/GroupCard';
import { ArrivalSheet } from '@/features/journey/components/ArrivalSheet';
import { Ticket } from '@/features/journey/components/Ticket';
import { useMorph } from '@/features/journey/morph/state';
import { useJourney, useJourneyStore } from '@/features/journey/store';
import { useMorningCountdown, useTicket } from '@/features/journey/ticket';
import { splitAppointments } from '@/features/mentors/appointments';
import { BookingCard } from '@/features/mentors/components/BookingCard';
import { useCampusStage } from '@/features/profile/campus-stage';
import { hasPlace } from '@/features/profile/questions';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { makeStyles, SchemeContext } from '@/theme/scheme';
import { aurora, radius } from '@/theme/tokens';

import { AskField } from './AskField';
import { Guide } from './student/Guide';
import { HomeStatement } from './student/HomeStatement';
import { CITY_SKY, Landing } from './student/Landing';
import { StudentSky, useEarthWindow } from './student/StudentSky';
import { ToolDock } from './student/ToolDock';
import { voyageOf } from './student/voyage';
import { VoyageDeck } from './student/VoyageDeck';

/**
 * Accueil Étudiant : la descente. Une seule page, un seul voyage : en haut l'espace, la Terre et ton avion à sa
 * vraie place ; la réglette de tes étapes, qu'on glisse pour avancer dans le temps ; la carte de l'étape regardée ;
 * puis qui peut t'aider, et tout en bas ta ville, où t'attendent ton billet, les gens et les rendez-vous.
 */
export function StudentHome() {
  // Tout l'accueil est de nuit, quel que soit le thème du téléphone : c'est un seul ciel, du départ à l'arrivée.
  return (
    <SchemeContext value="dark">
      <Home />
    </SchemeContext>
  );
}

function Home() {
  const t = useT();
  const styles = useStyles();
  const profile = useProfile((s) => s.profile);
  const { data: mentors = [] } = useMentors();
  const { data: groups } = useGroups();
  const { data: events } = useEvents();
  const { data: allBookings } = useMyBookings();
  // La nuit monte sur la Terre de cette hauteur ; le ciel du dessous commence là où elle finit (sinon un bord se voit).
  const rise = Math.min(74, useEarthWindow() * 0.36);
  const morphOpen = useMorph((s) => s.open !== null);
  const moving = useMorph((s) => s.open !== null || s.advance !== null);
  const doneAt = useJourneyStore((s) => s.doneAt);
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const [openedAt] = useState(() => new Date().toISOString());
  const ticket = useTicket();
  const j = useJourney();
  // Le jour se lève avec le parcours : la même lumière sur tous les écrans.
  useSyncDawn(j.progress);
  // Les volets du matin : le compte à rebours d'hier, puis le volet tombe sur celui d'aujourd'hui (une fois par jour).
  const days = useMorningCountdown(ticket.data.days, ticket.data.dateKnown && ticket.data.days > 0);
  const arrived = ticket.data.dateKnown && ticket.data.days <= 0;

  // Tant qu'une fiche est ouverte ou qu'une coche s'envole, le voyage ne se range pas : la fiche doit retomber sur
  // sa carte, et l'avion n'avance qu'après.
  const live = voyageOf(j.all, j.current?.step.id ?? null, doneAt, arrived);
  const [held, setHeld] = useState(live);
  const sign = (v: typeof live) => v.items.map((i) => `${i.kind === 'official' ? i.step.id : i.custom.id}${i.done ? '+' : ''}${i.date.getTime()}`).join() + v.flight.join();
  if (!moving && held !== live && sign(held) !== sign(live)) setHeld(live);
  const pos = useSharedValue(held.here);
  const [rest, setRest] = useState(held.here);
  const seen = held.items[Math.min(rest, held.items.length - 1)];

  const city = profile.destinationCity;
  const stage = useCampusStage();
  // Prochaine demande en attente ou prochain appel (le plus proche d'abord) ; un appel terminé disparaît d'ici.
  const booking = splitAppointments(allBookings).upcoming[0];
  const bookingMentor = booking ? mentors.find((m) => m.id === booking.mentorId) : null;
  const cityGroups = groups.filter((g) => !city || g.city === city).slice(0, 2);
  const nextEvent = events.find((e) => (!city || e.city === city) && e.startsAt > openedAt);
  const to = ticket.data.dateKnown && days > 0 ? t('voyage.end', { to: ticket.data.to, n: days }) : ticket.data.to;

  const askFirst = !city && stage === 'waiting';
  const place = (
    <PressableScale onPress={() => (city ? setArrivalOpen(true) : router.push(hasPlace(profile) ? '/(app)/(tabs)/profil' : '/(app)/ma-reponse'))} scaleTo={0.98} style={styles.arrival} accessibilityRole="button" accessibilityHint={city ? t('ticket.hint') : undefined}>
      {city ? <Plane size={18} color={aurora.dawn} /> : <MapPin size={18} color={aurora.dawn} />}
      <Text variant="bodyStrong" color="#fff" style={{ flex: 1 }}>
        {!city ? t(hasPlace(profile) ? 'voyage.chooseCity' : 'voyage.gotAnswer') : ticket.data.dateKnown ? t('thread.arrival', { date: ticket.data.date }) : t('thread.arrivalUnknown')}
      </Text>
      <ChevronRight size={18} color={aurora.glacier} />
    </PressableScale>
  );

  return (
    <Screen
      backdrop={<StudentSky country={profile.country} from={ticket.data.from} to={city} pos={pos} flight={held.flight} light={held.light} />}
      tabBar
      padded={false}
      bg={aurora.abyss}
      scrollProps={{ scrollEnabled: !morphOpen }}
      header={
        <View style={{ zIndex: 1 }}>
          <HeaderFade />
          <AppHeader line={false} />
        </View>
      }>
      <HomeStatement />
      <View>
        {/* La Terre plonge dans la nuit sous la réglette ; ensuite le ciel s'éclaircit jusqu'à la ville. */}
        <LinearGradient colors={[`${aurora.abyss}00`, `${aurora.abyss}D9`, aurora.abyss]} locations={[0, 0.5, 1]} style={[styles.dusk, { top: -rise }]} />
        <LinearGradient colors={[aurora.abyss, aurora.abyss, '#0B2470', CITY_SKY]} locations={[0, 0.3, 0.72, 1]} style={[StyleSheet.absoluteFill, { top: DUSK - rise }]} />
        <View style={{ paddingHorizontal: 20, paddingBottom: 44 }}>
          <VoyageDeck v={held} pos={pos} from={ticket.data.from} to={to} onRest={setRest} />
          <View style={{ gap: 40, marginTop: 32 }}>
            {/* Il attend ses réponses : c'est la première chose qu'il viendra dire. */}
            {askFirst ? place : null}
            {booking && bookingMentor ? <BookingCard booking={booking} mentor={bookingMentor} /> : null}
            <Reveal>
              <Guide stepId={seen?.kind === 'official' ? seen.step.id : undefined} />
            </Reveal>
            <Reveal>
              <AskField />
            </Reveal>
            <Reveal>
              <ToolDock />
            </Reveal>
          </View>
        </View>
      </View>

      <Landing city={city ?? null} arrived={arrived}>
        {ticket.onHome ? (
          <Ticket data={{ ...ticket.data, days }} onPress={() => setArrivalOpen(true)} />
        ) : askFirst ? null : place}
        {nextEvent || cityGroups.length ? (
          <View>
            <SectionHeader title={city ? t('home.communitiesCity', { city }) : t('home.communities')} subtitle={t('home.communitiesSub')} action={t('common.see')} onAction={() => router.navigate('/(app)/(tabs)/communaute')} />
            <ListGroup>
              {nextEvent ? <EventRow e={nextEvent} /> : null}
              {cityGroups.map((g) => (
                <GroupRow key={g.id} g={g} />
              ))}
            </ListGroup>
          </View>
        ) : null}
      </Landing>
      {/* La feuille de date, elle, suit le thème choisi. */}
      <SchemeContext value={null}>
        <ArrivalSheet visible={arrivalOpen} onClose={() => setArrivalOpen(false)} />
      </SchemeContext>
    </Screen>
  );
}

const DUSK = 131;

/** Ce qui passe sous l'en-tête s'y éteint en douceur, au lieu d'être coupé net. */
function HeaderFade() {
  const scrollY = useScrollY();
  const styles = useStyles();
  const shown = useAnimatedStyle(() => ({ opacity: interpolate(scrollY?.get() ?? 0, [0, 40], [0, 1], 'clamp') }));
  return (
    <Animated.View pointerEvents="none" style={[styles.fade, shown]}>
      <View style={{ flex: 1, backgroundColor: aurora.abyss }} />
      <LinearGradient colors={[aurora.abyss, `${aurora.abyss}00`]} style={{ height: 40 }} />
    </Animated.View>
  );
}

const useStyles = makeStyles(() => ({
  dusk: { position: 'absolute', left: 0, right: 0, height: DUSK },
  // Il couvre aussi la barre d'état, au-dessus.
  fade: { position: 'absolute', left: 0, right: 0, top: -80, bottom: -36 },
  arrival: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 18, borderRadius: radius.xl, backgroundColor: 'rgba(12,22,57,0.86)', borderWidth: 1, borderColor: 'rgba(168,199,255,0.26)' },
}));
