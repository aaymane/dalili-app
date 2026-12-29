import { useAuth } from '../store';

const mockSignUp = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signUp: (x: unknown) => mockSignUp(x) } } }));

describe('inscription par email', () => {
  it('nouvel email : on passe au code', async () => {
    mockSignUp.mockResolvedValue({ data: { session: null, user: { identities: [{ id: '1' }] } }, error: null });
    expect(await useAuth.getState().signUp('a@b.fr', 'motdepasse')).toEqual({ ok: true, needsVerification: true });
  });
  it('email déjà utilisé : on le dit, au lieu d’attendre un code qui n’arrivera jamais', async () => {
    mockSignUp.mockResolvedValue({ data: { session: null, user: { identities: [] } }, error: null });
    expect((await useAuth.getState().signUp('a@b.fr', 'motdepasse')).ok).toBe(false);
  });
});
