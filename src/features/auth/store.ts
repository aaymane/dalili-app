import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { t } from '@/i18n';
import { isSupabaseConfigured } from '@/lib/env';
import { persistStorage } from '@/lib/storage';
import { supabase } from '@/lib/supabase';
import { unregisterPush } from '@/features/notifications/push';
import { cancelCallReminders, cancelReminders, cancelVaultReminders } from '@/features/notifications/reminders';
import { useProfile } from '@/features/profile/store';

import { signInWithApple } from './apple';
import { deleteOnlineAccount, forgetAccountQueries, refreshFromServer, resetLocalData, restoreFromServer, watchProfile } from './account';

WebBrowser.maybeCompleteAuthSession();

export type AuthUser = { id: string; email: string; /** Compte ouvert avec Apple. */ apple?: boolean };
type Status = 'loading' | 'signedOut' | 'signedIn';
type Result = { ok: true; needsVerification?: boolean } | { ok: false; error: string };

type AuthState = {
  status: Status;
  user: AuthUser | null;
  /** Session de démo (aucune clé Supabase) — persistée localement. */
  demoUser: AuthUser | null;
  /** Compte à qui appartiennent les données gardées sur le téléphone (profil, parcours). */
  ownerId: string | null;
  init: () => () => void;
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (email: string, password: string) => Promise<Result>;
  verifyOtp: (email: string, token: string) => Promise<Result>;
  resendOtp: (email: string) => Promise<Result>;
  /** Mot de passe oublié : envoie un code par email, puis l'échange contre un nouveau mot de passe. */
  requestReset: (email: string) => Promise<Result>;
  resetPassword: (email: string, token: string, password: string) => Promise<Result>;
  signInWithProvider: (provider: 'google' | 'apple') => Promise<Result>;
  signOut: () => Promise<void>;
  /** Supprime définitivement le compte (en ligne puis sur le téléphone). */
  deleteAccount: () => Promise<Result>;
};

const frError = (message?: string) => {
  if (!message) return t('auth.errors.generic');
  if (/invalid login/i.test(message)) return t('auth.errors.wrongCredentials');
  if (/already registered|already exists/i.test(message)) return t('auth.errors.alreadyExists');
  if (/expired|invalid.*otp|token/i.test(message)) return t('auth.errors.badCode');
  if (/rate|too many/i.test(message)) return t('auth.errors.tooMany');
  if (/fetch|network|timeout/i.test(message)) return t('auth.errors.network');
  if (/not confirmed/i.test(message)) return t('auth.errors.notConfirmed');
  return message;
};

const demoId = () => `demo-${Math.random().toString(36).slice(2, 10)}`;

export const useAuth = create<AuthState>()(
  persist(
    (set, get) => ({
      status: 'loading',
      user: null,
      demoUser: null,
      ownerId: null,

      init: () => {
        if (!supabase) {
          const demo = get().demoUser;
          set({ status: demo ? 'signedIn' : 'signedOut', user: demo });
          return () => {};
        }
        // Un autre compte que le propriétaire des données locales : on efface AVANT d'afficher
        // quoi que ce soit, sinon il hériterait du profil et sauterait l'onboarding. Puis on remet
        // ce qu'il a enregistré en ligne (écran de chargement pendant ce temps).
        let restoring: Promise<void> | null = null;
        // Compte déjà relu depuis ce lancement : une fois par session, pas à chaque rafraîchissement du jeton.
        let pulled: string | null = null;
        let latest = 0;
        const apply = async (u: { id: string; email?: string; app_metadata?: { providers?: string[] } } | undefined) => {
          const call = ++latest;
          if (u && u.id !== get().ownerId) {
            // L'inscription vient de remplir prénom, pays… pour CE compte (même email) : on les garde,
            // sinon le profil en ligne n'aurait jamais de prénom. Rien d'un autre compte n'est conservé.
            const typed = useProfile.getState().profile;
            const sameAccount = !!u.email && typed.email.trim().toLowerCase() === u.email.trim().toLowerCase();
            const identity = sameAccount
              ? {
                  email: typed.email,
                  firstName: typed.firstName,
                  lastName: typed.lastName,
                  gender: typed.gender,
                  country: typed.country,
                  originCity: typed.originCity,
                  birthDate: typed.birthDate,
                }
              : null;
            resetLocalData();
            if (identity) useProfile.getState().update(identity);
            set({ ownerId: u.id, status: 'loading' });
            restoring = restoreFromServer();
            pulled = u.id;
          } else if (u && pulled !== u.id) {
            // Même compte : l'app s'ouvre sans attendre, et le serveur met à jour ce qui a changé ailleurs.
            pulled = u.id;
            refreshFromServer();
          }
          if (!u) pulled = null;
          if (u && restoring) await restoring;
          if (call !== latest) return; // un événement plus récent (déconnexion…) a déjà tranché
          set({ status: u ? 'signedIn' : 'signedOut', user: u ? { id: u.id, email: u.email ?? '', apple: u.app_metadata?.providers?.includes('apple') } : null });
        };
        supabase.auth.getSession().then(({ data }) => apply(data.session?.user));
        // Reporté au tour suivant : appeler supabase.auth dans ce rappel peut bloquer la session.
        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
          setTimeout(() => apply(session?.user), 0);
        });
        const stopWatching = watchProfile();
        return () => {
          data.subscription.unsubscribe();
          stopWatching();
        };
      },

      signIn: async (email, password) => {
        if (!supabase) {
          const user = { id: demoId(), email };
          set({ demoUser: user, user, status: 'signedIn' });
          return { ok: true };
        }
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return error ? { ok: false, error: frError(error.message) } : { ok: true };
      },

      signUp: async (email, password) => {
        if (!supabase) return { ok: true, needsVerification: true };
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) return { ok: false, error: frError(error.message) };
        // Email déjà utilisé : Supabase répond « ok » sans envoyer de code, avec une liste d'identités vide.
        if (!data.session && data.user?.identities?.length === 0) return { ok: false, error: t('auth.errors.alreadyExists') };
        return { ok: true, needsVerification: !data.session };
      },

      verifyOtp: async (email, token) => {
        if (!supabase) {
          if (!/^\d{6}$/.test(token)) return { ok: false, error: t('auth.errors.codeDigits') };
          const user = { id: demoId(), email };
          set({ demoUser: user, user, status: 'signedIn' });
          return { ok: true };
        }
        const { error } = await supabase.auth.verifyOtp({ email, token, type: 'signup' });
        return error ? { ok: false, error: frError(error.message) } : { ok: true };
      },

      resendOtp: async (email) => {
        if (!supabase) return { ok: true };
        const { error } = await supabase.auth.resend({ type: 'signup', email });
        return error ? { ok: false, error: frError(error.message) } : { ok: true };
      },

      requestReset: async (email) => {
        if (!supabase) return { ok: true };
        const { error } = await supabase.auth.resetPasswordForEmail(email);
        return error ? { ok: false, error: frError(error.message) } : { ok: true };
      },

      resetPassword: async (email, token, password) => {
        if (!supabase) return get().verifyOtp(email, token);
        const { error } = await supabase.auth.verifyOtp({ email, token, type: 'recovery' });
        if (error) return { ok: false, error: frError(error.message) };
        const { error: pwError } = await supabase.auth.updateUser({ password });
        // Le même mot de passe qu'avant : il marche déjà, ce n'est pas un échec.
        return pwError && pwError.code !== 'same_password' ? { ok: false, error: frError(pwError.message) } : { ok: true };
      },

      signInWithProvider: async (provider) => {
        if (!supabase) {
          const user = { id: demoId(), email: `${provider}@demo.dalili.study` };
          set({ demoUser: user, user, status: 'signedIn' });
          return { ok: true };
        }
        if (provider === 'apple') {
          const res = await signInWithApple();
          if (res.status === 'ok') return { ok: true };
          // Fenêtre refermée par l'étudiant : rien à lui expliquer.
          return { ok: false, error: res.status === 'cancelled' ? '' : frError(res.message) };
        }
        const redirectTo = Linking.createURL('auth/callback');
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider,
          options: { redirectTo, skipBrowserRedirect: Platform.OS !== 'web' },
        });
        if (error) return { ok: false, error: frError(error.message) };
        if (Platform.OS === 'web') return { ok: true };
        const res = await WebBrowser.openAuthSessionAsync(data.url ?? '', redirectTo);
        if (res.type !== 'success') return { ok: false, error: t('auth.errors.cancelled') };
        const { queryParams } = Linking.parse(res.url);
        const code = typeof queryParams?.code === 'string' ? queryParams.code : null;
        if (!code) return { ok: false, error: t('auth.errors.failedRetry') };
        const { error: exErr } = await supabase.auth.exchangeCodeForSession(code);
        return exErr ? { ok: false, error: frError(exErr.message) } : { ok: true };
      },

      signOut: async () => {
        // Ce téléphone ne doit plus recevoir les alertes ni les rappels de ce compte.
        await Promise.all([unregisterPush().catch(() => {}), cancelReminders(), cancelCallReminders(), cancelVaultReminders()]);
        if (supabase) await supabase.auth.signOut();
        forgetAccountQueries();
        set({ demoUser: null, user: null, status: 'signedOut' });
      },

      deleteAccount: async () => {
        if (supabase) {
          const error = await deleteOnlineAccount();
          if (error) return { ok: false, error };
          // Le compte n'existe plus : on ferme la session sur le téléphone, sans appeler le serveur.
          await supabase.auth.signOut({ scope: 'local' });
        }
        resetLocalData();
        set({ demoUser: null, user: null, ownerId: null, status: 'signedOut' });
        return { ok: true };
      },
    }),
    {
      name: 'dalili.auth',
      storage: persistStorage,
      partialize: (s) => ({ demoUser: s.demoUser, ownerId: s.ownerId }),
    },
  ),
);

export const isDemoMode = !isSupabaseConfigured;
