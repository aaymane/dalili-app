import * as Notifications from 'expo-notifications';
import { router, Stack, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { useEvents, useMyBookings } from '@/data/hooks';
import { useAuth } from '@/features/auth/store';
import { useVaultDocuments } from '@/features/documents/hooks';
import { useJourney, useJourneyStore } from '@/features/journey/store';
import { useArrivalDue } from '@/features/journey/ticket';
import { useMentorRequests, useMentorRoleSync } from '@/features/mentors/hooks';
import { AnalyticsConsentSheet, useAnalyticsTracking } from '@/features/profile/components/AnalyticsConsent';
import { openFromNotification, syncNotifications } from '@/features/notifications/push';
import {
  cancelCallReminders,
  cancelEventReminders,
  cancelReminders,
  cancelVaultReminders,
  planCallReminders,
  planEventReminders,
  planReminders,
  planVaultReminders,
  syncCallReminders,
  syncEventReminders,
  syncReminders,
  syncVaultReminders,
  type CallToRemind,
  type Reminder,
} from '@/features/notifications/reminders';
import { FeedWatcher } from '@/features/notifications/useFeed';
import { useProfile } from '@/features/profile/store';
import { useCurrentLanguage } from '@/i18n';
import { useTheme } from '@/theme/scheme';

/** Le visa vient d'être coché : on ouvre le déblocage du billet une fois la fiche de l'étape refermée. */
function useTicketUnlock() {
  const pending = useJourneyStore((s) => s.ticketPending);
  useEffect(() => {
    if (!pending) return;
    // La fiche de l'étape se referme 950 ms après le tampon : on attend qu'elle soit partie.
    const t = setTimeout(() => router.push('/(app)/billet'), 1400);
    return () => clearTimeout(t);
  }, [pending]);
}

/**
 * Le jour J : le tableau des arrivées s'ouvre une fois, depuis l'accueil (jamais par-dessus un appel ou une fiche
 * en cours : si l'app s'ouvre ailleurs, il attend le retour sur l'accueil).
 */
function useArrivalMoment() {
  const due = useArrivalDue();
  const onHome = usePathname() === '/';
  useEffect(() => {
    if (!due || !onHome) return;
    const t = setTimeout(() => router.push('/(app)/arrivee'), 900);
    return () => clearTimeout(t);
  }, [due, onHome]);
}

/**
 * Notifications : à l'ouverture, à la connexion d'un compte et à chaque retour sur l'app, l'interrupteur suit
 * l'autorisation du téléphone et le téléphone est inscrit. Toucher une alerte (app ouverte ou lancée par elle)
 * ouvre le bon écran.
 */
function usePushNotifications() {
  const uid = useAuth((s) => s.user?.id);
  // L'écran affiché au moment du toucher : une fiche d'étape ouverte se referme d'abord.
  const pathname = usePathname();
  const path = useRef(pathname);
  useEffect(() => {
    path.current = pathname;
  }, [pathname]);
  useEffect(() => {
    void syncNotifications();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncNotifications();
    });
    return () => sub.remove();
  }, [uid]);
  useEffect(() => {
    openFromNotification(Notifications.getLastNotificationResponse(), path.current);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => openFromNotification(r, path.current));
    return () => sub.remove();
  }, []);
}

/**
 * Garde planifiée sur le téléphone exactement `list` (null = tout annuler, undefined = pas encore lue : on ne touche
 * à rien). La liste change de forme à chaque rendu : on suit son contenu, pas l'objet.
 */
function usePlanned(list: Reminder[] | null | undefined, sync: (l: Reminder[]) => Promise<void>, cancel: () => Promise<void>) {
  const language = useCurrentLanguage();
  const key =
    list === undefined ? 'wait' : list ? `${language}|${list.map((r) => `${r.id}@${r.date.getTime()}|${r.title}|${r.body}`).join(';')}` : 'off';
  useEffect(() => {
    if (list === undefined) return;
    if (list) void sync(list);
    else void cancel();
    // `list` est décrit par `key`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}

/**
 * Rappels d'échéances (7 jours avant et la veille), replanifiés quand le parcours, la date d'arrivée ou la langue
 * changent, annulés quand les notifications sont coupées. Seulement pour un compte étudiant : un mentor n'a pas de parcours.
 */
function useDeadlineReminders() {
  const enabled = useProfile((s) => s.profile.notificationsEnabled && s.profile.roles.includes('student'));
  const { all } = useJourney();
  usePlanned(enabled ? planReminders(all) : null, syncReminders, cancelReminders);
}

/**
 * Rappels d'appel (1 heure et 10 minutes avant chaque appel confirmé), pour l'étudiant comme pour le mentor.
 * Les rendez-vous sont relus à chaque retour sur l'app : un appel annulé perd ses rappels.
 */
function useCallReminders() {
  const enabled = useProfile((s) => s.profile.notificationsEnabled);
  const isMentor = useProfile((s) => s.profile.activeRole === 'mentor');
  const bookings = useMyBookings({ enabled: enabled && !isMentor });
  const requests = useMentorRequests({ enabled: enabled && isMentor });
  const confirmed: CallToRemind[] = isMentor
    ? (requests.data ?? []).filter((r) => r.status === 'confirmed').map((r) => ({ id: r.id, startsAt: r.startsAt, topic: r.topic, with: r.student }))
    : bookings.data.filter((b) => b.status === 'confirmed').map((b) => ({ id: b.id, startsAt: b.startsAt, topic: b.topic }));
  usePlanned(enabled ? planCallReminders(confirmed, isMentor ? 'mentor' : 'student') : null, syncCallReminders, cancelCallReminders);
}

/**
 * Rappels des papiers du coffre qui expirent (3 mois, 1 mois et 1 semaine avant), pour un compte étudiant.
 * Tant que la liste n'est pas lue, on garde ceux déjà planifiés.
 */
function useVaultReminders() {
  const enabled = useProfile((s) => s.profile.notificationsEnabled && s.profile.roles.includes('student'));
  const { data } = useVaultDocuments({ enabled });
  usePlanned(enabled ? (data ? planVaultReminders(data) : undefined) : null, syncVaultReminders, cancelVaultReminders);
}

/** Rappel 2 heures avant un événement où tu vas. */
function useEventReminders() {
  const enabled = useProfile((s) => s.profile.notificationsEnabled && s.profile.roles.includes('student'));
  const { data } = useEvents();
  usePlanned(enabled ? planEventReminders(data.filter((e) => e.isGoing)) : null, syncEventReminders, cancelEventReminders);
}

/** Le plan part du jour où l'étudiant commence (aussi après une déconnexion, qui efface l'ancien départ). */
function useJourneyStart() {
  const startedAt = useJourneyStore((s) => s.startedAt);
  useEffect(() => {
    if (!startedAt) useJourneyStore.getState().begin();
  }, [startedAt]);
}

export default function AppLayout() {
  const { c } = useTheme();
  useJourneyStart();
  useTicketUnlock();
  useArrivalMoment();
  usePushNotifications();
  useDeadlineReminders();
  useCallReminders();
  useVaultReminders();
  useEventReminders();
  useAnalyticsTracking();
  useMentorRoleSync();
  return (
    <>
      <FeedWatcher />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="etape/[id]"
          options={{ presentation: 'formSheet', sheetAllowedDetents: [0.92], sheetCornerRadius: 30, sheetGrabberVisible: true, contentStyle: { backgroundColor: c.card } }}
        />
        <Stack.Screen name="appel/[id]" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="ecole/decouvrir" options={{ presentation: 'fullScreenModal', animation: 'fade', contentStyle: { backgroundColor: c.navyDeep } }} />
        {/* Écran normal (pas une modale native) : les confettis de la racine passent par-dessus. */}
        <Stack.Screen name="billet" options={{ animation: 'fade', gestureEnabled: false, contentStyle: { backgroundColor: c.navyDeep } }} />
        <Stack.Screen name="arrivee" options={{ animation: 'fade', gestureEnabled: false, contentStyle: { backgroundColor: c.navyDeep } }} />
      </Stack>
      <AnalyticsConsentSheet />
    </>
  );
}
