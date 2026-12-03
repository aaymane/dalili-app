import { useIsFocused } from 'expo-router';
import { useEffect, useReducer, useState } from 'react';
import { AppState } from 'react-native';

import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';
import { daysFromToday, formatDayMonth } from '@/lib/date';

import type { TicketData } from './components/Ticket';
import { visaDone } from './path';
import { useJourney, useJourneyStore } from './store';

/** Le billet reste « Bienvenue à … » en haut de l'accueil pendant une semaine après l'arrivée. */
const WELCOME_DAYS = 7;

/**
 * Le billet (docs/VISION.md §3) : verrouillé tant que le visa n'est pas validé, puis compte à rebours,
 * puis « Bienvenue à … » le jour J. `onHome` dit s'il trône en haut de l'accueil.
 */
export function useTicket() {
  const profile = useProfile((s) => s.profile);
  const j = useJourney();
  const t = useT();
  const days = daysFromToday(j.arrival);
  const unlocked = visaDone(j.all);
  const data: TicketData = {
    from: profile.originCity || t('journey.homeCap'),
    to: profile.destinationCity ?? t('common.france'),
    days,
    dateKnown: profile.arrivalDate != null,
    passenger: [profile.firstName, profile.lastName?.charAt(0) ? `${profile.lastName.charAt(0)}.` : ''].filter(Boolean).join(' ') || t('journey.you'),
    date: formatDayMonth(j.arrival),
  };
  return { unlocked, data, onHome: unlocked && days >= -WELCOME_DAYS };
}

/**
 * Le jour J (ou dans la semaine qui suit, si l'app n'a pas été ouverte ce jour-là) : le tableau des arrivées s'ouvre
 * une fois. Il faut une vraie date (pas celle supposée), un compte étudiant, et pas de billet en train de se débloquer.
 * L'app restée ouverte passe minuit : au retour au premier plan, on recompte.
 */
export function useArrivalDue() {
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const arrivalDate = useProfile((s) => s.profile.arrivalDate);
  const student = useProfile((s) => s.profile.activeRole !== 'mentor' && s.profile.roles.includes('student'));
  const seen = useJourneyStore((s) => s.arrivalSeen);
  const ticketPending = useJourneyStore((s) => s.ticketPending);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, []);
  if (!arrivalDate || !student || ticketPending) return null;
  const day = arrivalDate.slice(0, 10);
  const days = daysFromToday(arrivalDate);
  return days <= 0 && days >= -WELCOME_DAYS && seen !== day ? day : null;
}

/** Le temps que l'accueil se pose (fin de l'écran de lancement, entrée en fondu) avant que le volet tombe. */
const FLIP_DELAY = 1100;

/**
 * Les volets du matin. Au premier passage d'un nouveau jour, le billet de l'accueil s'affiche avec le compte à
 * rebours d'hier (J-13), puis le volet tombe sur celui d'aujourd'hui (J-12) : un rituel de deux secondes, une
 * fois par jour. Les visites suivantes du jour, il est immobile. Renvoie la valeur à afficher.
 * Ni la veille relue à temps (stockage pas encore prêt), ni le même nombre de chiffres (J-10 → J-9) : pas de volet.
 * Une app restée ouverte la nuit : au retour au premier plan, l'accueil se recalcule et le volet tombe aussi.
 * Il ne tombe que sous les yeux : si l'app s'ouvre sur un autre écran, il attend le retour sur l'accueil.
 */
export function useMorningCountdown(days: number, active: boolean) {
  const focused = useIsFocused();
  const [, refresh] = useReducer((n: number) => n + 1, 0);
  const [shown, setShown] = useState(() => {
    if (!active || !useJourneyStore.persist.hasHydrated()) return days;
    const seen = useJourneyStore.getState().countdownSeen;
    return seen != null && seen !== days && String(seen).length === String(days).length ? seen : days;
  });

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => state === 'active' && refresh());
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!active) return;
    const mark = () => useJourneyStore.getState().markCountdownSeen(days);
    if (useJourneyStore.persist.hasHydrated()) mark();
    else return useJourneyStore.persist.onFinishHydration(mark);
  }, [active, days]);

  // Pas le même nombre de chiffres (J-10 → J-9, ou une date déplacée de J-12 à J-140) : une tuile apparaîtrait
  // ou disparaîtrait au lieu de tomber. On pose directement le nouveau nombre.
  const sameWidth = String(shown).length === String(days).length;

  useEffect(() => {
    if (shown === days || !focused) return;
    const t = setTimeout(() => setShown(days), sameWidth ? FLIP_DELAY : 0);
    return () => clearTimeout(t);
  }, [days, shown, focused, sameWidth]);

  return active && sameWidth ? shown : days;
}
