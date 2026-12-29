import * as Apple from 'expo-apple-authentication';

import { useProfile } from '@/features/profile/store';
import { emptyProfile } from '@/features/profile/types';

import { signInWithApple } from '../apple';

const mockIdToken = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signInWithIdToken: (x: unknown) => mockIdToken(x) } } }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'original', digestStringAsync: async (_: string, v: string) => `empreinte-${v}`, CryptoDigestAlgorithm: { SHA256: 'SHA-256' } }));
jest.mock('expo-apple-authentication', () => ({ signInAsync: jest.fn(), AppleAuthenticationScope: { FULL_NAME: 0, EMAIL: 1 } }));
const apple = Apple.signInAsync as jest.Mock;

describe('connexion avec Apple', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockIdToken.mockResolvedValue({ error: null });
    useProfile.setState({ profile: { ...emptyProfile } });
  });

  it('première fois : garde le prénom donné par Apple, et envoie l’original dont Apple a signé l’empreinte', async () => {
    apple.mockResolvedValue({ identityToken: 'jeton', email: 'a@b.fr', fullName: { givenName: 'Lina', familyName: 'B.' } });
    expect(await signInWithApple()).toEqual({ status: 'ok' });
    expect(apple.mock.calls[0][0].nonce).toBe('empreinte-original');
    expect(mockIdToken).toHaveBeenCalledWith({ provider: 'apple', token: 'jeton', nonce: 'original' });
    expect(useProfile.getState().profile).toMatchObject({ firstName: 'Lina', email: 'a@b.fr' });
  });

  it('fois suivantes : Apple ne redonne pas le nom, le prénom déjà connu reste', async () => {
    useProfile.getState().update({ firstName: 'Lina' });
    apple.mockResolvedValue({ identityToken: 'jeton', email: null, fullName: null });
    expect(await signInWithApple()).toEqual({ status: 'ok' });
    expect(useProfile.getState().profile.firstName).toBe('Lina');
  });

  it('fenêtre refermée : rien n’est envoyé, et ce n’est pas une panne', async () => {
    apple.mockRejectedValue(Object.assign(new Error('x'), { code: 'ERR_REQUEST_CANCELED' }));
    expect(await signInWithApple()).toEqual({ status: 'cancelled' });
    expect(mockIdToken).not.toHaveBeenCalled();
  });
});
