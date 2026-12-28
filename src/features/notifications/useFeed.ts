import { useEffect, useState } from 'react';

import { useEvents, useMentors, useMyBookings } from '@/data/hooks';
import { needingAttention } from '@/features/documents/expiry';
import { useVaultDocuments } from '@/features/documents/hooks';
import { useJourney } from '@/features/journey/store';
import { useMentorRequests } from '@/features/mentors/hooks';
import { useConversations } from '@/features/messages/hooks';
import { useProfile } from '@/features/profile/store';
import { useT } from '@/i18n';

import { mentorFeed, studentFeed, type FeedItem } from './feed';
import { useFeedStore, useUnseen } from './feed-store';

/** Le fil du rôle actif, sans ce que tu as écarté. */
export function useFeed(): FeedItem[] {
  const t = useT();
  const isMentor = useProfile((s) => s.profile.activeRole === 'mentor');
  const city = useProfile((s) => s.profile.destinationCity);
  const j = useJourney();
  const bookings = useMyBookings({ enabled: !isMentor }).data;
  const requests = useMentorRequests({ enabled: isMentor }).data;
  const { data: mentors } = useMentors();
  const { data: conversations } = useConversations();
  const { data: events } = useEvents();
  const { data: docs } = useVaultDocuments({ enabled: !isMentor });
  const hidden = useFeedStore((s) => s.hidden);
  // L'heure avance pendant que l'app reste ouverte : un appel proche passe dans « À faire » sans rouvrir l'écran.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const feed = isMentor
    ? mentorFeed({ requests: requests ?? [], conversations: conversations ?? [], t })
    : studentFeed({
        items: j.all,
        bookings,
        mentorName: (id) => mentors?.find((m) => m.id === id)?.firstName,
        conversations: conversations ?? [],
        events,
        city,
        papersExpiring: needingAttention(docs ?? []).filter((x) => x.expiry.days <= 30).length,
        now,
        t,
      });
  return feed.filter((n) => !hidden.includes(n.id));
}

/** Tient la pastille de la cloche à jour. Posé une fois, dans la mise en page de l'app : il n'affiche rien. */
export function FeedWatcher() {
  const feed = useFeed();
  const seen = useFeedStore((s) => s.seen);
  const count = feed.filter((n) => n.section !== 'waiting' && !seen.includes(n.id)).length;
  useEffect(() => useUnseen.setState({ count }), [count]);
  return null;
}
