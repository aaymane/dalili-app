import { requireOptionalNativeModule } from 'expo';
import * as Apple from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import { supabase } from '@/lib/supabase';
import { useProfile } from '@/features/profile/store';

/** La fenêtre Apple (Face ID) existe-t-elle dans cette app ? Une app installée avant son arrivée ne montre pas le bouton. */
export const appleAvailable = Platform.OS === 'ios' && !!requireOptionalNativeModule('ExpoAppleAuthentication');

type AppleResult = { status: 'ok' } | { status: 'cancelled' } | { status: 'failed'; message?: string };

/**
 * Connexion avec Apple, sans page web : Apple signe un jeton, Supabase le vérifie. Le `nonce` empêche de rejouer
 * un jeton volé : Apple en signe l'empreinte, Supabase compare avec l'original.
 */
export async function signInWithApple(): Promise<AppleResult> {
  if (!supabase) return { status: 'failed' };
  let credential: Apple.AppleAuthenticationCredential;
  const nonce = Crypto.randomUUID();
  try {
    credential = await Apple.signInAsync({
      requestedScopes: [Apple.AppleAuthenticationScope.FULL_NAME, Apple.AppleAuthenticationScope.EMAIL],
      nonce: await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, nonce),
    });
  } catch (e) {
    return (e as { code?: string }).code === 'ERR_REQUEST_CANCELED' ? { status: 'cancelled' } : { status: 'failed' };
  }
  if (!credential.identityToken) return { status: 'failed' };

  // Apple ne donne le nom et l'email qu'à la toute première connexion. On les pose avant d'ouvrir la session :
  // elle garde l'identité tapée sur ce téléphone quand l'email est le même.
  const { email, fullName } = credential;
  if (email && fullName?.givenName) {
    useProfile.getState().update({ email, firstName: fullName.givenName, lastName: fullName.familyName ?? '' });
  }
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken, nonce });
  return error ? { status: 'failed', message: error.message } : { status: 'ok' };
}
