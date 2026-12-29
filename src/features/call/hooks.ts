import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useMentors, useMyBookings } from '@/data/hooks';
import { useMentorRequests } from '@/features/mentors/hooks';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';

import { endCall, requestCall } from './api';

/**
 * L'accès à la salle, demandé à l'ouverture de l'écran (jamais relu une fois obtenu : ce serait rejoindre à nouveau).
 * Seule exception : l'étudiant qui attend son mentor redemande toutes les 4 secondes, jusqu'à ce que le salon s'ouvre.
 */
export function useCallAccess(bookingId: string) {
  return useQuery({
    queryKey: ['call', bookingId],
    queryFn: () => requestCall(bookingId),
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: (q) => (q.state.data?.kind === 'waiting' ? 4000 : false),
  });
}

/**
 * Le mentor termine l'appel. Ensuite, l'écran relit l'accès (« terminé ») et les listes de rendez-vous se mettent à
 * jour : plus de bouton « Rejoindre », et l'étudiant peut redemander.
 */
export function useEndCall(bookingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => endCall(bookingId),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ['call', bookingId] });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      void qc.invalidateQueries({ queryKey: ['mentor', 'requests'] });
    },
  });
}

/** L'autre personne du rendez-vous, d'après ce que l'app sait déjà (avant que la salle réponde). */
export function useCallPeer(bookingId: string) {
  const t = useT();
  const role = useProfile((s) => s.profile.activeRole);
  const bookings = useMyBookings().data;
  const { data: mentors = [] } = useMentors();
  const { data: requests = [] } = useMentorRequests();
  if (role === 'mentor') {
    const r = requests.find((x) => x.id === bookingId);
    return { name: r?.student ?? t('call.yourStudent'), color: undefined, face: { uri: r?.studentAvatarUrl, cacheKey: r?.studentAvatarPath }, topic: r?.topic, mentorId: undefined, city: null };
  }
  const booking = bookings.find((b) => b.id === bookingId);
  // Mode démo sans rendez-vous enregistré : le premier mentor d'exemple, pour que l'aperçu ait un visage.
  const m = mentors.find((x) => x.id === booking?.mentorId) ?? (booking ? undefined : mentors[0]);
  return { name: m ? m.firstName : t('call.yourMentor'), color: m?.avatarColor, face: { uri: m?.avatarUrl, cacheKey: m?.avatarPath }, topic: booking?.topic, mentorId: m?.id, city: m?.city ?? null };
}

/** Toi, dans l'appel : ton nom, ta photo, la ville où tu es aujourd'hui. */
export function useCallMe() {
  const t = useT();
  const p = useProfile((s) => s.profile);
  const city = p.activeRole === 'mentor' ? p.mentorCity : p.situation === 'in_france' ? p.destinationCity : p.originCity;
  return { name: `${p.firstName} ${p.lastName}`.trim(), label: t('call.you'), city, face: { uri: p.avatarUri } };
}
