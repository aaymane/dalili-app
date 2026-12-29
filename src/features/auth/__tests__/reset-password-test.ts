import { useAuth } from '../store';

const mockVerify = jest.fn();
const mockUpdate = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { verifyOtp: (x: unknown) => mockVerify(x), updateUser: (x: unknown) => mockUpdate(x) } } }));

describe('mot de passe oublié', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockVerify.mockResolvedValue({ error: null });
    mockUpdate.mockResolvedValue({ error: null });
  });
  const go = () => useAuth.getState().resetPassword('a@b.fr', '123456', 'nouveau-mdp');

  it('vérifie le code de récupération, puis change le mot de passe', async () => {
    expect(await go()).toEqual({ ok: true });
    expect(mockVerify).toHaveBeenCalledWith({ email: 'a@b.fr', token: '123456', type: 'recovery' });
    expect(mockUpdate).toHaveBeenCalledWith({ password: 'nouveau-mdp' });
  });

  it('code faux ou expiré : le mot de passe ne bouge pas', async () => {
    mockVerify.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
    expect((await go()).ok).toBe(false);
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('le même mot de passe qu’avant n’est pas un échec', async () => {
    mockUpdate.mockResolvedValue({ error: { message: 'same', code: 'same_password' } });
    expect(await go()).toEqual({ ok: true });
  });
});
