# Avant l'App Store

État au 29/12. Coché = fait dans le code. Le reste dit qui doit agir.

## Dans l'app
- [x] Mot de passe oublié : code par email et nouveau mot de passe dans l'app
- [x] Accord avant la première question à Dalili IA (Anthropic, Voyage AI), retirable dans Confidentialité (règle 5.1.2)
- [x] Conditions d'utilisation (fr, en, ar) : accueil, inscription, réglages
- [x] Filtre des mots blessants : publications, commentaires, messages, groupes, événements, avis (règle 1.2). Il est dans l'app seulement, pas dans la base
- [x] Onglet Hôtes caché tant qu'il est vide (règle 2.1)
- [x] Écran de secours si l'app plante
- [x] Suppression du compte : explique comment retirer DALILI du compte Apple
- [x] Vrai numéro de version en bas du profil
- [x] Profil `production` dans `eas.json`
- [x] Inscription avec un email déjà utilisé : l'app le dit, au lieu d'annoncer un code qui n'arrive jamais

## Supabase (Aymane)
- [x] Authentication › Emails › Reset password : le message contient le code (29/12). Reste à essayer avec un vrai email
- [ ] URL Configuration › Site URL : encore `http://localhost:3000`, à remplacer par `https://dalili.study`
- [x] Serveur d'envoi branché (Resend, noreply@dalili.study)
- [ ] Activer la protection contre les mots de passe volés, si l'offre le permet

## Décisions (équipe)
- [ ] Âge minimum (15, 16 ou 18 ans)
- [ ] Qui édite l'app : personne ou association
- [ ] Délai de traitement d'un signalement, et qui les lit
- [ ] Relecture des conditions par un juriste, et de l'arabe par une personne arabophone

## Contenu réel
Un testeur d'Apple ne doit pas voir une app vide. Au 29/12 en ligne : 1 mentor, 0 créneau, 2 groupes, 4 événements.
- [ ] Plusieurs mentors vérifiés, avec photo et créneaux ouverts
- [ ] Un groupe actif dans les grandes villes, des événements à venir

## Build final (natif, donc nouveau build)
- [ ] Version `1.0.0` dans `app.json`
- [ ] Permission d'ajout aux photos, pour enregistrer le passeport
- [ ] Copier les variables de l'environnement EAS `preview` vers `production` : elle est vide, et le build partirait en mode démo
- [ ] Rafraîchir le contenu hors ligne : `npm run content:snapshot`

## App Store Connect (Aymane)
- [ ] Fiche : textes prêts dans `APP-STORE-FICHE.md`, captures à faire
- [ ] Assistance : `https://dalili.study/contact` ; confidentialité : `https://dalili.study/confidentialite`
- [ ] Confidentialité de l'app, classification par âge, statut de professionnel (DSA)
- [ ] Deux comptes de test pour Apple, étudiant et mentor, avec un mot de passe. Jamais dans le dépôt
- [ ] TestFlight, puis le test à deux iPhones, puis l'envoi
