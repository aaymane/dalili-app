import type { Booking } from '@/data/types';
import type { Step } from '@/features/journey/steps';
import type { JourneyItem } from '@/features/journey/store';
import { t } from '@/i18n';
import { addDays } from '@/lib/date';

import { studentFeed, type StudentFeedInput } from '../feed';
import { useFeedStore } from '../feed-store';
import { planEventReminders } from '../reminders';

const step = (id: string, inDays: number, current = false, done = false): JourneyItem => ({ kind: 'official', step: { id, title: id } as Step, date: addDays(new Date(), inDays), done, current: current as never });
const at = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const booking = (id: string, status: Booking['status'], hours: number): Booking => ({ id, mentorId: 'm1', topic: 'CAF', status, startsAt: at(hours) });
const event = (id: string, city: string, hours: number, isGoing = false) => ({ id, title: id, city, place: 'Café', address: '', startsAt: at(hours), description: '', capacity: 10, attendees: 1, price: 'free' as const, cover: ['#000', '#111'] as const, emoji: '', isGoing });

const feed = (patch: Partial<StudentFeedInput>) =>
  studentFeed({ items: [], bookings: [], mentorName: () => 'Yasmine', conversations: [], events: [], city: 'Lyon', papersExpiring: 0, now: Date.now(), t, ...patch }).map((n) => `${n.section}/${n.id}`);

describe('fil des notifications', () => {
  it('ne recopie pas le parcours : l’étape du jour seulement, et seulement si sa date approche', () => {
    expect(feed({ items: [step('cvec', 2, true), step('caf', 4), step('sim', 6)] })).toEqual(['now/step:cvec', 'news/welcome']);
    expect(feed({ items: [step('cvec', 20, true)] })).toEqual(['news/welcome']);
  });

  it('plusieurs étapes à rattraper : une seule ligne', () => {
    expect(feed({ items: [step('a', -9, true), step('b', -5), step('c', -1), step('d', -3, false, true)] })).toEqual(['now/step:a', 'now/catch-up', 'news/welcome']);
  });

  it('un appel change d’identifiant quand son état change', () => {
    expect(feed({ bookings: [booking('1', 'pending', 60)] })).toContain('waiting/booking:1:pending');
    expect(feed({ bookings: [booking('1', 'confirmed', 60)] })).toContain('news/booking:1:confirmed');
    expect(feed({ bookings: [booking('1', 'confirmed', 5)] })).toContain('now/booking:1:soon');
    expect(feed({ bookings: [booking('1', 'confirmed', -30)] })).toEqual(['news/welcome']);
  });

  it('les événements de ta ville, pas ceux d’ailleurs', () => {
    expect(feed({ events: [event('lyon', 'Lyon', 72), event('paris', 'Paris', 72), event('loin', 'Lyon', 24 * 40)] })).toEqual(['news/event:lyon', 'news/welcome']);
  });

  it('se souvient de ce qui est vu et rangé, et sait le remettre', () => {
    const s = useFeedStore.getState();
    s.markSeen(['a', 'b']);
    s.markSeen(['b']);
    s.hide('a');
    expect(useFeedStore.getState()).toMatchObject({ seen: ['a', 'b'], hidden: ['a'] });
    s.restore('a');
    expect(useFeedStore.getState().hidden).toEqual([]);
  });

  it('rappelle un événement 2 heures avant, jamais dans le passé, 2 au plus', () => {
    const list = planEventReminders([event('tot', 'Lyon', 1), event('a', 'Lyon', 5), event('b', 'Lyon', 30), event('c', 'Lyon', 50)]);
    expect(list.map((r) => r.id)).toEqual(['outing:a', 'outing:b']);
  });
});
