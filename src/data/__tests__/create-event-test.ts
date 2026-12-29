import type { CommunityEvent } from '../types';

import { remoteCreateEvent } from '../api';

const mockInsert = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: 'u1' } } }) },
    from: () => ({
      insert: (row: Record<string, unknown>) => {
        mockInsert(row);
        return { select: () => ({ single: async () => ({ data: { ...row, id: 'e1' }, error: null }) }) };
      },
    }),
  },
}));

const event: Omit<CommunityEvent, 'id' | 'attendees'> = {
  title: 'Café', city: 'Lyon', place: 'Bellecour', address: 'Bellecour', startsAt: '2027-01-05T19:00:00.000Z', description: '', capacity: 10, price: 'free', cover: ['#000', '#111'], emoji: '🎉',
};

describe('créer un événement', () => {
  beforeEach(() => mockInsert.mockClear());
  it('réservé à un groupe : le choix part vraiment dans la base', async () => {
    await remoteCreateEvent({ ...event, groupId: 'g1', privacy: 'private' });
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ privacy: 'private', group_id: 'g1', capacity: 10 }));
  });
  it('sans choix, il est pour tout le monde', async () => {
    await remoteCreateEvent(event);
    expect(mockInsert).toHaveBeenCalledWith(expect.objectContaining({ privacy: 'public' }));
  });
});
