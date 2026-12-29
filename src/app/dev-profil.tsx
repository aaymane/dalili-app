import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';

import { useLocalDb } from '@/data/local-db';
import { useAuth } from '@/features/auth/store';
import type { Category } from '@/features/documents/categories';
import { VAULT_KEY } from '@/features/documents/hooks';
import { unlockVault } from '@/features/documents/lock';
import { useVaultDemo } from '@/features/documents/store';
import { snapshotSteps } from '@/features/journey/steps';
import { useJourneyStore } from '@/features/journey/store';
import { effectiveArrival, useProfile } from '@/features/profile/store';
import { emptyProfile, type Profile } from '@/features/profile/types';
import { useLanguage, type LanguagePreference } from '@/i18n';
import { useFeedStore } from '@/features/notifications/feed-store';
import { addDays, daysFromToday, toISODate } from '@/lib/date';
import { queryClient } from '@/lib/query';
import { useAppearance, type Preference } from '@/theme/scheme';

/**
 * ⚠️ Écran TEMPORAIRE, mode développement uniquement : charge un profil de test pour les captures.
 * /dev-profil?p=aymen → Casablanca → Paris, rien commencé.
 * /dev-profil?p=salma → Alger → Lyon, visa obtenu, logement trouvé, arrivée dans 12 jours.
 * /dev-profil?p=yassine → Rabat, L3, sept choix envoyés sur Campus France, réponses attendues : aucune ville.
 * /dev-profil?p=yassine&pays=SN → même profil, d'un autre pays.
 * /dev-profil?p=aymen&onboarding=1 → même profil, mais ouvre le questionnaire d'onboarding.
 * /dev-profil?p=aymen&onboarding=1&ici=1 → même questionnaire, pour un étudiant qui vient d'arriver en France.
 * /dev-profil?p=salma&role=mentor → même profil, en mode Mentor.
 * /dev-profil?p=salma&jours=0 → même profil, arrivée dans 0 jour (billet « Bienvenue à … »).
 * /dev-profil?p=salma&langue=ar → même profil, app en arabe (fr, ar, en ou system).
 * /dev-profil?p=aymen&faites=bourses,tcf → même profil, avec ces étapes en plus déjà faites.
 * /dev-profil?p=salma&deblocage=1 → même profil, et l'écran de déblocage du billet s'ouvre comme si le visa venait d'être coché.
 * /dev-profil?p=salma&veille=1 → même profil, l'accueil a été vu hier : les volets du billet tombent de J-13 à J-12.
 * /dev-profil?p=salma&jours=0&arrivee=1 → même profil, c'est le jour J : le tableau des arrivées s'ouvre.
 * /dev-profil?p=salma&nom=Abdelkader-Mohammed → même profil, avec un prénom long (composition des écrans).
 * /dev-profil?p=salma&faites=tout → même profil, tout le parcours coché (écran « tout est fait »).
 * /dev-profil?p=salma&coffre=1 → même profil, coffre de démo rempli (titre de séjour qui expire dans 20 jours, passeport
 *   dans 2 ans, attestation sans date) et déjà ouvert pour cette visite.
 * /dev-profil?p=salma&demandes=1 → étudiante : sa demande attend sur « Tech Étudiants Lyon ». Avec role=mentor : son groupe
 *   sur demande `g-dev`, et deux demandes à lire.
 * /dev-profil?p=salma&gestes=2 → même profil, les 2 premiers gestes de la CVEC déjà cochés dans sa fiche.
 * /dev-profil?sortie=1 → déconnecte (écran de bienvenue). `theme=light|dark|system` → apparence, avec n'importe quel profil.
 * /dev-profil?p=salma&depuis=30 → même profil, parcours commencé il y a 30 jours (pour voir une étape en retard).
 * Gardé pour les captures de chaque jalon (désactivé hors mode dev). À supprimer après M5.
 */
// `__DEV__` vaut false dans le build de production : le minifieur retire ces profils de test.
const PROFILES: Record<string, { profile: Partial<Profile>; done: string[] }> = !__DEV__
  ? {}
  : {
      yassine: {
        profile: { firstName: 'Yassine', country: 'MA', originCity: 'Rabat', situation: 'abroad', studyLevel: 'licence', campusStatus: 'in_progress', concerns: ['housing'], roles: ['student'], activeRole: 'student' },
        done: ['tcf', 'ecole', 'documents'],
      },
      aymen: {
        profile: {
          firstName: 'Aymen',
          lastName: 'B.',
          email: 'aymen@demo.dalili.study',
          country: 'MA',
          originCity: 'Casablanca',
          situation: 'abroad',
          studyLevel: 'bac',
          campusStatus: 'not_started',
          destinationCity: 'Paris',
          arrivalDate: null,
          housing: 'none',
          concerns: ['language', 'visa'],
        },
        done: [],
      },
      salma: {
        profile: {
          firstName: 'Salma',
          lastName: 'K.',
          email: 'salma@demo.dalili.study',
          country: 'DZ',
          originCity: 'Alger',
          situation: 'abroad',
          studyLevel: 'master',
          campusStatus: 'accepted',
          destinationCity: 'Lyon',
          arrivalDate: toISODate(addDays(new Date(), 12)),
          housing: 'found',
          concerns: ['money', 'loneliness'],
        },
        done: ['ressources', 'visa'],
      },
    };

export default function DevProfil() {
  const { p, onboarding, role, jours, deblocage, faites, langue, coffre, veille, arrivee, nom, theme, sortie, depuis, appel, demandes, gestes, ici, pays } = useLocalSearchParams<{
    p?: string;
    onboarding?: string;
    role?: string;
    jours?: string;
    deblocage?: string;
    faites?: string;
    langue?: LanguagePreference;
    coffre?: string;
    veille?: string;
    arrivee?: string;
    nom?: string;
    theme?: Preference;
    sortie?: string;
    depuis?: string;
    appel?: string;
    demandes?: string;
    gestes?: string;
    ici?: string;
    pays?: NonNullable<Profile['country']>;
  }>();
  useEffect(() => {
    const preset = PROFILES[p ?? 'aymen'];
    if (!__DEV__ || !preset) return;
    if (theme) useAppearance.getState().setPreference(theme);
    if (sortie) {
      void useAuth.getState().signOut().then(() => router.replace('/(auth)'));
      return;
    }
    // Un compte est étudiant OU mentor : en mode Mentor, la candidature de démo est déjà validée.
    const mentor: Partial<Profile> =
      role === 'mentor' ? { roles: ['mentor'], activeRole: 'mentor', situation: 'in_france', mentorCity: preset.profile.destinationCity ?? null } : {};
    useLocalDb.getState().setMentorApplication(role === 'mentor' ? { documents: ['titre_sejour', 'certificat_scolarite'], sent: true, approved: true } : { documents: [], sent: false, approved: false });
    // Oubliée, pas seulement périmée : sinon la fiche du profil précédent rebascule l'app en mentor pendant l'ouverture.
    void queryClient.resetQueries({ queryKey: ['mentor'] });
    const arrival: Partial<Profile> = jours != null ? { arrivalDate: toISODate(addDays(new Date(), Number(jours))) } : {};
    useProfile.setState({ profile: { ...emptyProfile, ...preset.profile, ...mentor, ...arrival, ...(ici ? { situation: 'in_france' as const, campusStatus: null } : {}), ...(nom ? { firstName: nom } : {}), ...(pays ? { country: pays, originCity: '' } : {}) }, onboardingDone: !onboarding });
    useJourneyStore.getState().reset();
    useFeedStore.getState().reset();
    useJourneyStore.setState({ startedAt: addDays(new Date(), -Number(depuis ?? 0)).toISOString() });
    const all = faites === 'tout' ? snapshotSteps(useProfile.getState().profile).map((s) => s.id) : [];
    const done = [...new Set([...preset.done, ...all, ...(faites && faites !== 'tout' ? faites.split(',') : [])])];
    done.forEach((id) => useJourneyStore.getState().toggle(id, true));
    // Des tampons datés sur les semaines passées (tous cochés aujourd'hui, le passeport serait d'un seul jour).
    useJourneyStore.setState({ doneAt: Object.fromEntries(done.map((id, i) => [id, addDays(new Date(), -(done.length - i) * 4).toISOString()])) });
    if (gestes) useJourneyStore.setState({ ticks: { cvec: Array.from({ length: Number(gestes) }, (_, i) => i) } });
    // Le profil arrive avec son visa déjà validé : pas de déblocage, sauf si on veut le tester.
    if (!deblocage) useJourneyStore.getState().markTicketSeen();
    // Le jour J déjà fêté, sauf `arrivee=1` (avec `jours=0` : le tableau des arrivées s'ouvre).
    const arrivalDay = useProfile.getState().profile.arrivalDate;
    if (!arrivee && arrivalDay) useJourneyStore.getState().markArrivalSeen(arrivalDay.slice(0, 10));
    // `veille=1` : l'accueil a été vu hier (un jour de plus au compteur), pour voir les volets du matin tomber.
    if (veille) useJourneyStore.setState({ countdownSeen: daysFromToday(effectiveArrival(useProfile.getState().profile)) + 1 });
    // `appel=20` : un appel confirmé avec Adnane dans 20 minutes (à moins de 15, la salle est ouverte).
    useLocalDb.setState((s) => ({
      bookings: [
        ...(appel ? [{ id: 'dev-appel', mentorId: 'm-adnane', startsAt: new Date(Date.now() + Number(appel) * 60_000).toISOString(), topic: 'Visa étudiant', status: 'confirmed' as const }] : []),
        ...s.bookings.filter((b) => b.id !== 'dev-appel'),
      ],
    }));
    useLocalDb.setState((s) => ({
      answeredRequests: [],
      askedGroups: demandes && role !== 'mentor' ? ['g-tech-lyon'] : [],
      joinedGroups: [...s.joinedGroups.filter((id) => id !== 'g-dev'), ...(demandes && role === 'mentor' ? ['g-dev'] : [])],
      createdGroups: [
        ...(demandes && role === 'mentor' ? [{ id: 'g-dev', name: 'Algériens à Lyon', city: 'Lyon', description: 'On s’entraide avant et après l’arrivée.', tags: [], members: 1, privacy: 'private' as const, cover: ['#38BDF8', '#065F46'] as const, emoji: '🌿' }] : []),
        ...s.createdGroups.filter((g) => g.id !== 'g-dev'),
      ],
    }));
    if (langue) useLanguage.getState().setPreference(langue);
    if (coffre) {
      // Des fiches sans fichier (PDF) : assez pour voir la liste, les badges et la date d'expiration.
      const doc = (id: string, title: string, days: number | null, kind: string | null, category: Category = 'identity') => ({
        id: `demo-${id}`,
        category,
        kind,
        title,
        type: 'application/pdf' as const,
        size: 240_000,
        createdAt: new Date().toISOString(),
        path: `${id}.pdf`,
        expiresOn: days == null ? null : toISODate(addDays(new Date(), days)),
      });
      useVaultDemo.setState({ docs: [doc('titre', 'Titre de séjour', 20, null), doc('passeport', 'Passeport', 730, 'passport'), doc('attestation', 'Attestation d’hébergement', null, null), doc('admission', 'Lettre d’admission', null, 'admission', 'studies'), doc('diplome', 'Diplôme de licence', null, 'diplomas', 'studies'), doc('bail', 'Bail signé', null, 'lease', 'housing')] });
      unlockVault();
      void queryClient.invalidateQueries({ queryKey: VAULT_KEY });
    }
    const user = { id: `demo-${p}`, email: preset.profile.email ?? '' };
    useAuth.setState({ demoUser: user, user, status: 'signedIn' });
    setTimeout(() => router.replace(onboarding ? '/(onboarding)' : '/(app)/(tabs)'), 50);
  }, [p, onboarding, role, jours, deblocage, faites, langue, coffre, veille, arrivee, nom, theme, sortie, depuis, appel, demandes, gestes, ici, pays]);
  if (!__DEV__) return <Redirect href="/" />;
  return null;
}
