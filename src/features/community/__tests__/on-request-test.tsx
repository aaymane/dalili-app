import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { MY_REQUESTS, useAnswerRequest, useGroup, useGroupRequests } from '@/data/hooks';
import { useLocalDb } from '@/data/local-db';

import { useJoinGroup } from '../components/GroupCard';

const mockAsk = jest.fn();
const mockAnswer = jest.fn();
let mockOnline = false;
const mockRequest = { id: 'r1', groupId: 'g1', name: 'Inès B.', country: 'TN', city: 'Lyon', createdAt: '2026-12-29T10:00:00Z' };
// Le dessin (Skia) n'a rien à faire ici : on teste les gestes.
jest.mock('@/components/material/SoftGlass', () => ({}));
jest.mock('@/lib/usePhotoColors', () => ({}));
jest.mock('../components/Artwork', () => ({}));
jest.mock('@/data/api', () => ({
  ...jest.requireActual('@/data/api'),
  fetchGroups: async () => [{ id: 'g1', name: 'Tech', city: 'Lyon', description: '', tags: [], members: 3, privacy: 'private', cover: ['#000', '#111'], emoji: '💻' }],
  fetchMyGroupIds: async () => (mockOnline ? [] : null),
  fetchMyJoinRequests: async () => (mockOnline ? { available: true, status: {} } : null),
  fetchGroupRequests: async () => (mockOnline ? [mockRequest] : null),
  remoteAskToJoin: (...a: unknown[]) => mockAsk(...a),
  remoteAnswerRequest: (...a: unknown[]) => mockAnswer(...a),
}));

const setup = async <T,>(hook: () => T) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity, staleTime: Infinity }, mutations: { gcTime: Infinity } } });
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={qc}>{children}</QueryClientProvider>;
  return { qc, ...(await renderHook(hook, { wrapper })) };
};
const useStudent = () => ({ group: useGroup('g1').data, join: useJoinGroup() });
const useMentor = () => ({ list: useGroupRequests('g1'), answer: useAnswerRequest() });

describe('groupe sur demande : les gestes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useLocalDb.getState().reset();
  });

  it('démo : demander n’ouvre pas le groupe, un second geste retire la demande', async () => {
    mockOnline = false;
    mockAsk.mockResolvedValue(null);
    const { result } = await setup(useStudent);
    await waitFor(() => expect(result.current.group?.onRequest).toBe(true));
    await act(async () => result.current.join(result.current.group!));
    expect(result.current.group).toMatchObject({ request: 'pending', isMember: false });
    await act(async () => result.current.join(result.current.group!));
    expect(result.current.group).toMatchObject({ request: null, isMember: false });
  });

  it('avec un compte : si la base refuse la demande, l’écran revient en arrière', async () => {
    mockOnline = true;
    mockAsk.mockRejectedValue(new Error('non'));
    const { result, qc } = await setup(useStudent);
    await waitFor(() => expect(qc.getQueryData(MY_REQUESTS)).toBeTruthy());
    await waitFor(() => expect(result.current.group).toBeTruthy());
    await act(async () => result.current.join(result.current.group!));
    expect(mockAsk).toHaveBeenCalledWith('g1', true);
    await waitFor(() => expect(result.current.group).toMatchObject({ request: null, isMember: false }));
  });

  it('mentor : répondre retire la demande, une erreur la remet', async () => {
    mockOnline = true;
    mockAnswer.mockRejectedValue(new Error('réseau'));
    const { result } = await setup(useMentor);
    await waitFor(() => expect(result.current.list).toHaveLength(1));
    await act(async () => result.current.answer.mutate({ id: 'r1', accept: true }));
    expect(mockAnswer).toHaveBeenCalledWith('r1', true);
    await waitFor(() => expect(result.current.list).toHaveLength(1));
  });

  it('démo : la demande traitée ne revient pas', async () => {
    mockOnline = false;
    mockAnswer.mockResolvedValue(true);
    useLocalDb.getState().addGroup({ id: 'g1', name: 'Tech', city: 'Lyon', description: '', tags: [], members: 1, privacy: 'private', cover: ['#000', '#111'], emoji: '💻' });
    const { result } = await setup(useMentor);
    await waitFor(() => expect(result.current.list).toHaveLength(2));
    const first = result.current.list[0].id;
    await act(async () => result.current.answer.mutate({ id: first, accept: true }));
    await waitFor(() => expect(result.current.list.map((r) => r.id)).toEqual([expect.not.stringMatching(first)]));
  });
});
