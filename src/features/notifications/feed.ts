import type { Booking, CommunityEvent } from '@/data/types';
import type { JourneyItem } from '@/features/journey/store';
import { appointmentState, splitMentorAgenda } from '@/features/mentors/appointments';
import type { MentorRequest } from '@/features/mentors/api';
import type { Conversation } from '@/features/messages/api';
import type { t as translate } from '@/i18n';
import { DAY_MS, daysFromToday, formatDayMonth, formatTime, relativeDays } from '@/lib/date';

/**
 * Le fil des notifications : seulement ce qui demande un geste ou ce qui vient de changer. La liste des étapes vit dans
 * le Parcours, elle n'est pas recopiée ici. Fonctions pures : l'écran, la pastille et les tests lisent la même liste.
 */
export type FeedSection = 'now' | 'news' | 'waiting';
export type FeedKind = 'step' | 'catchUp' | 'paper' | 'call' | 'event' | 'message' | 'accepted' | 'cancelled' | 'request' | 'waiting' | 'welcome';
export type FeedItem = {
  /** Contient l'état (`booking:12:confirmed`) : s'il change, c'est une nouvelle, de nouveau non vue. */
  id: string;
  section: FeedSection;
  kind: FeedKind;
  title: string;
  sub: string;
  href: string;
};

type T = typeof translate;

const upper = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);
const when = (iso: string) => `${upper(relativeDays(iso))} · ${formatTime(iso)}`;

/** Les événements de ta ville annoncés dans les deux semaines : au-delà, ce n'est pas encore une nouvelle. */
const EVENT_DAYS = 14;
const EVENT_MAX = 3;

const messageItems = (conversations: Conversation[], role: 'student' | 'mentor', t: T): FeedItem[] =>
  conversations
    .filter((c) => c.asRole === role && c.unread > 0)
    .map((c) => ({
      id: `message:${c.id}:${c.lastMessageAt ?? ''}`,
      section: 'news',
      kind: 'message',
      title: t('notifications.wrote', { name: c.otherName ?? t('notifications.someone') }),
      sub: c.lastBody?.trim() || t('notifications.openMessage'),
      href: `/(app)/messages/${c.id}`,
    }));

export type StudentFeedInput = {
  items: JourneyItem[];
  bookings: Booking[];
  mentorName: (id: string) => string | undefined;
  conversations: Conversation[];
  events: (CommunityEvent & { isGoing: boolean })[];
  city: string | null;
  /** Les papiers du coffre qui expirent dans le mois (jamais leur nom : le coffre est fermé par Face ID). */
  papersExpiring: number;
  now: number;
  t: T;
};

export function studentFeed({ items, bookings, mentorName, conversations, events, city, papersExpiring, now, t }: StudentFeedInput): FeedItem[] {
  const out: FeedItem[] = [];
  const name = (b: Booking) => mentorName(b.mentorId) ?? t('notifications.yourMentor');
  const ahead = (iso: string) => new Date(iso).getTime() > now - 3_600_000;

  for (const b of bookings.filter((x) => ahead(x.startsAt)).sort((a, z) => a.startsAt.localeCompare(z.startsAt))) {
    const soon = new Date(b.startsAt).getTime() - now < DAY_MS;
    if (b.status === 'confirmed' && soon) out.push({ id: `booking:${b.id}:soon`, section: 'now', kind: 'call', title: t('notifications.callWith', { name: name(b) }), sub: `${when(b.startsAt)} · ${b.topic}`, href: '/(app)/rendez-vous' });
    else if (b.status === 'confirmed') out.push({ id: `booking:${b.id}:confirmed`, section: 'news', kind: 'accepted', title: t('notifications.accepted', { name: name(b) }), sub: when(b.startsAt), href: '/(app)/rendez-vous' });
    else if (b.status === 'cancelled') out.push({ id: `booking:${b.id}:cancelled`, section: 'news', kind: 'cancelled', title: t('notifications.callCancelled', { name: name(b) }), sub: t('notifications.pickAnother'), href: `/(app)/mentor/${b.mentorId}` });
    else if (b.status === 'pending') out.push({ id: `booking:${b.id}:pending`, section: 'waiting', kind: 'waiting', title: t('notifications.requestSent', { name: name(b) }), sub: when(b.startsAt), href: '/(app)/rendez-vous' });
  }

  const coming = events.filter((e) => new Date(e.startsAt).getTime() > now);
  for (const e of coming.filter((x) => x.isGoing && daysFromToday(x.startsAt) <= 1)) {
    out.push({ id: `event:${e.id}:soon`, section: 'now', kind: 'event', title: e.title, sub: `${when(e.startsAt)} · ${e.place}`, href: `/(app)/evenement/${e.id}` });
  }

  // Une seule étape à la fois : celle du jour, si sa date approche. Les autres sont comptées, pas récitées.
  const late = items.filter((i) => !i.done && i.kind === 'official' && daysFromToday(i.date) < 0);
  const current = items.find((i) => i.current);
  if (current?.kind === 'official' && daysFromToday(current.date) <= 3) {
    const d = daysFromToday(current.date);
    out.push({
      id: `step:${current.step.id}`,
      section: 'now',
      kind: 'step',
      title: current.step.title,
      sub: d < 0 ? t('step.lateOn', { date: formatDayMonth(current.date) }) : d === 0 ? t('notifications.today') : t('notifications.dueIn', { count: d }),
      href: `/(app)/etape/${current.step.id}`,
    });
  }
  if (late.length > 1) out.push({ id: 'catch-up', section: 'now', kind: 'catchUp', title: t('journey.lateCount', { count: late.length }), sub: t('notifications.catchUpText'), href: '/(app)/parcours?replan=1' });
  if (papersExpiring > 0) out.push({ id: `papers:${papersExpiring}`, section: 'now', kind: 'paper', title: t('notifications.paper'), sub: t('notifications.paperText'), href: '/(app)/outils/documents' });

  out.push(...messageItems(conversations, 'student', t));
  coming
    .filter((e) => !e.isGoing && e.city === city && daysFromToday(e.startsAt) <= EVENT_DAYS && e.attendees < e.capacity)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .slice(0, EVENT_MAX)
    .forEach((e) => out.push({ id: `event:${e.id}`, section: 'news', kind: 'event', title: e.title, sub: `${when(e.startsAt)} · ${e.city}`, href: `/(app)/evenement/${e.id}` }));
  out.push({ id: 'welcome', section: 'news', kind: 'welcome', title: t('notifications.welcomeTitle'), sub: t('notifications.welcomeText'), href: '/(app)/parcours' });
  return out;
}

export function mentorFeed({ requests, conversations, t }: { requests: MentorRequest[]; conversations: Conversation[]; t: T }): FeedItem[] {
  const agenda = splitMentorAgenda(requests);
  const who = (r: { student?: string | null }) => r.student ?? t('mentorHome.aStudent');
  return [
    ...agenda.toHandle.map((r): FeedItem => ({ id: `request:${r.id}`, section: 'now', kind: 'request', title: t('notifications.newRequest', { name: who(r) }), sub: `${when(r.startsAt)} · ${r.topic}`, href: '/(app)/(tabs)/agenda' })),
    ...agenda.upcoming
      .filter((r) => daysFromToday(r.startsAt) <= 1)
      .map((r): FeedItem => ({ id: `call:${r.id}`, section: 'now', kind: 'call', title: t('notifications.callWith', { name: who(r) }), sub: `${when(r.startsAt)} · ${r.topic}`, href: appointmentState(r) === 'live' ? `/(app)/appel/${r.id}` : '/(app)/(tabs)/agenda' })),
    ...messageItems(conversations, 'mentor', t),
    { id: 'welcome-mentor', section: 'news', kind: 'welcome', title: t('notifications.welcomeMentorTitle'), sub: t('notifications.welcomeMentorText'), href: '/(app)/(tabs)/agenda' },
  ];
}
