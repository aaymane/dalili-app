import { fetchGroupRequests, fetchMyJoinRequests, remoteAnswerRequest, remoteAskToJoin } from '../api';

const mockRpc = jest.fn();
const mockSelect = jest.fn();
jest.mock('@/lib/supabase', () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }) },
    from: () => ({ select: (...a: unknown[]) => mockSelect(...a) }),
    rpc: (...a: unknown[]) => mockRpc(...a),
  },
}));

describe('groupes sur demande', () => {
  beforeEach(() => jest.clearAllMocks());

  it('base pas encore à jour : l’app ne propose pas de groupe sur demande', async () => {
    mockSelect.mockResolvedValue({ data: null, error: { code: 'PGRST205' } });
    expect(await fetchMyJoinRequests()).toEqual({ available: false, status: {} });
    mockRpc.mockResolvedValue({ data: null, error: { code: 'PGRST202' } });
    expect(await fetchGroupRequests()).toEqual([]);
  });

  it('une panne n’est pas prise pour une base ancienne', async () => {
    mockSelect.mockResolvedValue({ data: null, error: { code: '500' } });
    await expect(fetchMyJoinRequests()).rejects.toBeTruthy();
  });

  it('demander passe par la base, qui rend l’état', async () => {
    mockSelect.mockResolvedValue({ data: [{ group_id: 'g1', status: 'refused' }], error: null });
    expect(await fetchMyJoinRequests()).toEqual({ available: true, status: { g1: 'refused' } });
    mockRpc.mockResolvedValue({ data: 'pending', error: null });
    expect(await remoteAskToJoin('g1', true)).toBe('pending');
    expect(mockRpc).toHaveBeenCalledWith('ask_to_join', { p_group: 'g1' });
  });

  it('répondre : `false` si la demande a été retirée', async () => {
    mockRpc.mockResolvedValue({ data: false, error: null });
    expect(await remoteAnswerRequest('r1', true)).toBe(false);
    expect(mockRpc).toHaveBeenCalledWith('answer_group_request', { p_request: 'r1', p_accept: true });
  });
});
