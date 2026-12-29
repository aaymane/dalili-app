# Audit de la V2 (28/12/2026)

Fait dans le simulateur (iPhone 15 Pro Max, mode démo) : étudiant, mentor, connexion, questionnaire, plus un aperçu du
mode sombre et de l'arabe.

## Corrigé le 28/12
- **Boucles au repos** : le ciel de l'accueil se redessinait à chaque image, et les capteurs d'inclinaison tournaient
  encore une fois l'onglet quitté. `StarField` a une option `still`, `useFrameWhile` coupe toute boucle hors écran.
  Processeur au repos (build de développement, simulateur, une mesure de 6 s par onglet) :

  | Onglet | Avant | Après |
  |---|---|---|
  | Accueil, à l'ouverture | 41 % | 12 % |
  | Accueil, au retour | 102 % | 12 % |
  | Explorer | 77 % | 8 % |
  | Communauté | 13 % | 7 % |
  | Profil | 55 % | 13 % |
  | Dalili | 16 % | 14 % |

- **Heure et batterie illisibles** (blanc sur clair) sur les écrans ouverts par-dessus une page école.

## Vague 1, « Confiance » (faite le 28/12)
- [x] Guides : les liens placés dans un passage en gras s'affichaient en code (`[MesServices](https://…)`).
- [x] Un nouvel inscrit commençait avec des étapes en retard. Une étape dont la date idéale était déjà passée le jour de
  l'inscription est replacée juste après (`journey/schedule.ts`) ; elle ne devient en retard que si on la laisse filer.
  Limite : le jour de départ est gardé sur le téléphone, une réinstallation le remet à zéro.
- [x] « Tu es ici » (chemin) montrait une autre étape que l'accueil : la CVEC a maintenant son jalon, « Ton inscription ».
- [x] Dalili : bande bleue derrière le champ ; guides cités cachés sous le champ ; remonter pour relire n'est plus annulé.
- [x] Page école introuvable : place réservée pendant le chargement, puis une issue.
- [x] Bande de nuit sous la feuille d'un étudiant suivi indisponible.
- [x] « Départ d'Alger », « 1er septembre ».

## Vague 2, « Personnalisation » (faite le 28/12)
- [x] Notifications refaites (`notifications/feed.ts`) : à faire, du nouveau, en attente. La pastille ne s'allume que pour du
  non vu ; une ligne se range d'un glissé, « Annuler » la remet.
- [x] « Refaire mon planning » : les étapes glissées repartent d'aujourd'hui, avec les nouvelles dates montrées avant.
- [x] Un seul ton pour les retards : « À rattraper », « dès que tu peux ».
- [x] Guides : la lecture du moment selon l'étape, la suite, puis la bibliothèque (10 lignes, le reste à la demande).
  « Reprendre où tu en étais ». Un guide est « lu » quand on l'a fait défiler, plus au bout de 8 secondes.
- [x] Communauté : ta ville d'abord, le reste de la France en listes.
- [x] Événements : rappel 2 heures avant ; quitter un événement le retire aussi du calendrier et de ses rappels.
- [x] Chemin : l'avion vole jusqu'à « Tu es ici » à l'ouverture ; les jalons faits se resserrent.
- [x] Explorer : la même nuit pour les quatre onglets ; la rangée ne bouge plus. Hôtes : plus de barre inexpliquée.

## Vague 3, « Mentors » (faite le 28/12)
- [x] Trois mentors posés sur l'horizon (`MentorTrio`) : le doigt les fait tourner, les mots suivent, personne n'est rejeté.
- [x] Une vraie raison pour chacun (`pickThree`), différente si possible. Plus aucun pourcentage ni anneau sur une personne.
- [x] « Pour : … » : ton étape du jour, ou un des huit sujets. On n'annonce que ce qu'un mentor disponible sait faire.
- [x] Prochains moments libres, réservables d'un appui : jour, heure et sujet arrivent déjà remplis.
- [x] Signet au lieu de l'interrupteur ; accueil : les trois mêmes mentors, avec leur prochain moment.
- [x] Fiche et réservation : la nuit de l'app au lieu du marbre et du pastel.
- [x] « Visale » (caution) ne compte plus comme une aide pour le visa. Un sujet écrit deux fois n'apparaît qu'une fois.
- [x] Étoiles absentes à l'ouverture de certains écrans de nuit (`StarField`).

## 1. À régler d'abord
- [x] **Communauté** : une étudiante qui part à Lyon voit d'abord Nantes et Paris ; le groupe de Lyon est dernier.
      Sa ville d'abord, puis son pays, puis le reste (événements et groupes).
- [x] **Page école** : écran vide sans bouton retour tant que la fiche n'est pas trouvée (`ecole/[slug].tsx`).
- [x] **Notifications** : c'est la liste des étapes recopiée, le point rouge ne veut donc plus rien dire. Garder ce qui
      est nouveau ou en retard, et permettre d'agir sur place.
- [x] **Une étape en retard, trois tons** : « dès que possible » (accueil), « on s'y met ? » (parcours), « En retard de
      1 jour » en rouge (notifications). Garder le ton doux partout.

## 2. Direction à changer
- [x] **Choisir un mentor** : croix rouge, coche verte, cartes à balayer : cela rappelle une app de rencontre. Et
      « 38 % en commun » pour le meilleur mentor décourage. Proposer 3 mentors avec la raison en clair (« Même pays »,
      « T'aide sur la CAF », « Libre mercredi »), et « Réserver » comme action principale. Plus de pourcentage.
- [x] **Matière marbrée** : présente sur les mentors, groupes, événements et dossiers, elle n'a plus de sens et les groupes
      se ressemblent. La garder pour les dossiers et les billets. Groupes : une image de leur ville.
- [x] **En-têtes pastel** bleu, vert, rose, orange : décor sans signification. Une seule aube, qui suit le parcours.
- [x] **Interrupteur vert** pour « garder ce mentor » : on dirait un réglage. Un signet, comme pour les guides.

## 3. Finitions
- [x] Accueil : le billet et le compte à rebours sont sous la ligne de flottaison ; les monter près de la Terre.
- [x] Dalili : les trois questions proposées parlent toutes de la CVEC ; varier (étape, inquiétude, ville).
- [x] Inscription : retirer « Confirmer le mot de passe » (un œil suffit) ; des points gris font croire que le champ est rempli.
- [x] Bienvenue : carré vert après « Compte créé » ; prénom en capitales.
- [x] Connexion : « Ton arrivée commence ici » pour quelqu'un qui revient.
- [x] Créer un groupe, un événement, un post : le titre ressemble à un bouton.
- [x] Fiche mentor : « Visa étudiant » et « Le visa » en double.
- [x] Mentor : Messages est à la fois dans la barre du bas et en haut.
- [x] Mentor : cases des jours vides dans « Mes créneaux » ; « 1 étudiants aidés ».
- [ ] Étape déjà faite : « Site officiel » reste le bouton principal.
- [x] Coffre : « dans 730 jours » → « dans 2 ans ».
- [ ] Guide CVEC : « 105 » et « € » séparés en fin de ligne (à corriger sur le site).
- [x] Budget : « Chez l'habitant » touche le bord du sélecteur.
- [ ] Arabe : titres et textes des étapes encore en français.
- [x] Messages et Rendez-vous : grands vides ; proposer la suite.

### Ajouts de la seconde lecture
- [x] Explorer : le premier guide proposé ne correspond pas à l'étape (dates Campus France alors que le visa est obtenu).
- [x] Hôtes : onglet vide, barre de progression inexpliquée, vouvoiement (« Devenez un point d'ancrage »).
- [x] Accueil mentor : la même demande apparaît trois fois.
- [x] Budget : « ≈ 595 € » puis « prévois plutôt ≈ 892 € », sans dire pourquoi.
- [x] Explorer : la rangée d'onglets change de place d'un onglet à l'autre.
- [ ] Arrivée : tampon « ARRIVÉE », statut « ARRIVÉ ».

## Vague 4 : identité (28/12)
- Une image par ville (`assets/villes`, dessinées par `scripts/villes.mjs`, aucune photo) : 15 villes et un village pour
  les autres. À l'aube ; le soir pour un événement à partir de 17 h. La photo choisie par l'utilisateur passe avant.
- Un seul ciel (`skies`, prop `sky` de `Screen`) : couleur du rôle, qui s'éclaircit avec le parcours. Rose : urgences seulement.
- Parcours, guide et « Ce que Dalili sait de toi » : la nuit puis la feuille courbe. L'avancée reste en haut des trois vues.
- « Guide introuvable » : un retour et « Voir tous les guides ».

## Vague 5 : finitions (28/12)
- Accueil mentor : une demande se traite en haut, sur la nuit. La semaine n'en garde que l'heure ; « À faire » ne la répète plus.
- Messages du mentor : dans la barre du bas seulement, avec un point rouge quand il y a du non lu.
- Hôtes : « Tes premières nuits » (`features/hosts/HostsSoon.tsx`), la ville le soir et trois aides qui existent déjà.
- Dalili : trois questions, trois sujets (l'étape, l'inquiétude, la ville).
- Mot de passe : un œil dans le champ, plus de confirmation.
- Messages et rendez-vous vides : trois mentors avec leur prochain moment libre (`MentorIdeas`).

## Vague 6 : l'accueil et le profil refaits (28/12)
- Accueil étudiant, « la descente » (`features/home/student/`) : un seul ciel de la Terre à la ville. L'avion est à sa
  vraie place (étapes d'avant le départ), le soleil suit le parcours. La réglette (`VoyageRuler`) et la carte
  (`VoyageDeck`) partagent une seule valeur, `pos`, que lit aussi la Terre : on parcourt toutes les étapes sans quitter
  l'accueil. Un seul mentor, choisi pour l'étape regardée (`Guide`). En bas, la ville à sa vraie heure (`Landing`).
- Étape validée : la coche s'envole jusqu'à son trait, puis l'avion avance. Remplace le fil (`JourneyThread`).
- Profil étudiant, « ton passeport » (`PassportBook`) : identité en haut, une case par étape en bas (tampon ou pointillés),
  page à tourner, livret qui se referme au défilement, partage de l'image. Remplace le dos de la carte (`PassportPage`).
- Profil mentor : même écran qu'avant, dans son propre fichier (`MentorProfile`). Réglages communs : `Settings`.
- Partage : « Enregistrer l'image » est retiré, l'app installée n'a pas l'autorisation `NSPhotoLibraryAddUsageDescription`.
  À ajouter au prochain build, puis retirer `excludedActivityTypes`. Android : texte seul (pas d'image).
- Captures : `/?pas=14` montre une étape, `/profil?page=2` tourne la page, `/profil?partage=1` ouvre le partage.

### Restent ouverts
- Étape déjà faite : « Site officiel » en premier (fiche protégée, à décider avec Aymane).
- Étapes en arabe : leur texte vient du site, qui est en français. À traduire sur le site.
- « 105 € » coupé en fin de ligne : à corriger sur le site.
- « ARRIVÉ » et « ARRIVÉE » : tableau du jour J protégé.

## Vague 7 : une seule identité partout (28/12)

- **Un seul gabarit** : `Screen sky="…"` pose l'en-tête et le titre (`title`, `text`) sur la nuit, le contenu sur la feuille courbe. Plus aucun écran pastel.
- **Budget** : ton mois est une ville la nuit, chaque dépense un immeuble (`BudgetCity`). Toucher un immeuble l'éclaire et donne sa part.
- **SOS** : la seule nuit rouge. Le 112 est le plus gros bouton de l'app.
- **Guides** : les miniatures du site, embarquées sans leur titre gravé (`node scripts/miniatures.mjs`, à relancer quand le site publie un guide ; sinon l'icône de la catégorie prend la place).
- **Icônes** : 150 icônes à nous à la place de lucide. **Boutons** : l'horizon dans l'épaisseur, une lumière qui suit le doigt, l'avion pendant l'attente.
- **Onglets** : l'icône ouverte fait un seul geste, le sien.
- **Petit iPhone (SE)** : le bouton de la carte principale passait sous la barre du bas ; « Étudiant » touchait le code-barres du billet. Corrigés.
- Espaces insécables dans les textes et les titres de guides.

## Vague 8 : connexion, conversation, appel (29/12)

- **Appel** : une ligne entre vos deux villes (`CallLine`), la même dans tous les états. Pointillés = pas ouvert, lumière qui voyage = on cherche l'autre, ligne allumée = reliés, ligne rompue = réseau coupé. Chaque commande porte son nom, et tes coupures (micro, caméra) se voient sur ton portrait.
- Avant l'heure ou en salle d'attente : « Écrire à … » ouvre la conversation (le texte le proposait sans bouton).
- **Conversation** : tant que tu n'as rien écrit, trois débuts de message à relire ; « Dire où j'en suis » reprend ton vrai parcours. Rien ne part tout seul. Le prochain appel est en haut, et devient « rejoindre » à l'ouverture de la salle.
- **Connexion** : tout sur la nuit ; chaque erreur sous son champ. **Inscription** : l'étape 2 t'accueille par ton prénom ; aucun genre coché d'avance ; « politique de confidentialité » s'ouvre vraiment.
- Pour les captures : `/dev-appel?etat=early|waiting|offline|ended`, et `appel=20` sur `/dev-profil` (appel confirmé dans 20 minutes).

## Vague 9 : créer, sans fausse promesse (29/12)

- **Événement et groupe** : la vraie carte que verront les étudiants se remplit pendant que le mentor écrit. Écrans à la couleur du mentor.
- **Corrigé** : « Privé » n'était jamais envoyé pour un événement (il restait public). Le choix devient « Tout le monde » ou « un de mes groupes », et la base le garantit.
- **Retiré** : « Valider les participants » (sans effet) et le groupe « Privé » (tout étudiant pouvait le rejoindre). De vrais groupes privés demandent une migration (demande, puis accord du mentor).
- Nombre de places au choix (30 imposé avant), ville modifiable, heure passée refusée, un double appui ne publie plus deux fois.
- **Conditions d'utilisation** : brouillon dans `docs/legal/CGU-brouillon.md`. La page n'existe pas encore sur le site.

## Vague 10 : groupes sur demande (29/12)

- **Mentor** : « Qui peut entrer ? » à la création (tout le monde, ou sur demande). Les demandes se lisent dans l'onglet Communauté et sur la page du groupe : prénom, pays, ville, puis Accepter ou Refuser.
- **Étudiant** : « Demander à entrer », avec ce que le mentor verra écrit avant l'envoi. Il peut annuler. Après un refus, il peut redemander au bout de 30 jours.
- **Base** : migration `20261229120000_groupes_sur_demande.sql`, testée dans une base jetable, puis appliquée en ligne le 29/12.
- **Alertes sur le téléphone** (demande reçue, demande acceptée) : migration `20261229180000_alertes_groupes.sql` appliquée le 29/12. Reste à fusionner la branche `feat/alertes-groupes` du site.

## Vague 11 : les écrans jamais vus (29/12)

Vus en français clair : onglets Guides, Écoles et Hôtes, vues Chemin et Calendrier, « Découvrir » et fiche d'une école, documents, lexique, agenda, fiche publique, créneaux, profil et page d'un étudiant (mentor).

- **Corrigé** : après un changement de langue, le titre de l'accueil restait dans l'ancienne langue (même protection ajoutée aux 4 autres textes du même type).
- **Corrigé** : badge « École partenaire » illisible sur une photo claire ; écoles présentées pour « le Maghreb » seulement ; heures « 08:00 » au lieu de « 08h00 » ; note « 5.0 » au lieu de « 5,0 ».

## Vague 12 : petit iPhone et animations réduites (29/12)

- **Animations réduites** : 5 écrans mesurés (accueil, Dalili, Chemin, école, attente d'appel), aucun pixel ne bouge entre deux captures.
- **iPhone SE, corrigé** : le ciel de l'accueil mentor s'arrêtait au milieu des boutons « Décliner / Accepter » ; le trait du Chemin traversait les titres ; l'aperçu d'un PDF poussait « Ouvrir » trop bas.
- **Corrigé** : mentor, groupe ou événement disparu = page blanche sans retour. Écran commun `Missing` (chargement, panne de réseau, introuvable).
- **À surveiller** : une fois, juste après le premier démarrage du simulateur SE (machine très chargée), le Chemin est resté sans trait. Pas reproduit ensuite.

## Vague 13 : la fiche d'étape (29/12)

Aymane a donné son accord pour la faire évoluer. Les deux formes (née de la carte, feuille) partagent `StepDetail.tsx`.

- **Gestes à cocher** (`HowTo.tsx`) : le trait se remplit, l'avancée reste sur le téléphone (`ticks` dans le store, jamais envoyé à la base).
- **Le bouton bleu suit la situation** : aller sur le site (« Payer la CVEC » au lieu de « Site officiel »), puis « C'est fait ! » quand tout est coché, puis « Étape suivante » quand l'étape est faite.
- **Plus court** : points clés et questions restent dans le guide ; ici, ses affiches et les sources. L'alerte arnaques passe avant les guides.
- « Fait le 25 décembre » au lieu de la date prévue ; étape inconnue : un message et « Voir mon parcours ».
- En anglais et en arabe, le bouton garde « Site officiel » : le site ne fournit ses libellés qu'en français.

## Vague 14 : l'entrée dans l'app (29/12)

- **Une question par écran**, sur la Terre : elle tourne vers le pays, l'avion avance à chaque réponse. Un choix suffit, la suite arrive seule.
- **La ville n'est demandée qu'à ceux qui ont une réponse.** « Je me renseigne », « Dossier en cours » et « J'attends » : 5 questions, ni ville, ni date, ni logement. « J'attends » coche TCF, choix d'école et documents. Pas de nouvelle valeur en base : c'est `in_progress`.
- **« Tu as une réponse ? »** en bas de l'accueil ouvre `/ma-reponse` : ville, date, logement.
- **Inscription en deux étapes** : genre, date de naissance et pays ne sont plus demandés.
- **Matière** : les icônes au trait de l'accueil dans leur carré de verre (`IconGlass`, choix d'Aymane : elles sont préférées aux objets colorés `GlassIcon`), plaques `GlassChoice`, champs `glass`, bouton à lentille. L'espace mentor suit le même gabarit (`QuestionScreen`).
- **Corrigé** : sur petit iPhone, les trajets passaient derrière le titre de bienvenue.

### Oublis réparés ensuite

- Sans date donnée, on écrit « Rentrée 2027, date à confirmer » (parcours, « Ce que Dalili sait de toi ») au lieu d'un compte à rebours inventé.
- `campus-stage.ts` : un seul endroit pour les 4 stades du dossier. « J'attends » existe aussi dans le profil, et une correction décoche ce qu'il avait coché.
- Pour celui qui attend, « Une réponse ? » passe juste sous sa démarche ; dans la fiche Campus France, il ne reste que l'entretien.

## Pas encore vérifié
iPhone réel, Android, VoiceOver, fluidité au doigt, appel vidéo, réponse de Dalili, tableau du jour J,
document ouvert dans la visionneuse, panne de réseau de l'écran `Missing`.
Mémoire : 1,1 à 1,3 Go en développement ; à mesurer sur une version de production avant de conclure.
