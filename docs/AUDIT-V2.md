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

## 1. À régler d'abord
- [ ] **Communauté** : une étudiante qui part à Lyon voit d'abord Nantes et Paris ; le groupe de Lyon est dernier.
      Sa ville d'abord, puis son pays, puis le reste (événements et groupes).
- [ ] **Page école** : écran vide sans bouton retour tant que la fiche n'est pas trouvée (`ecole/[slug].tsx`).
- [ ] **Notifications** : c'est la liste des étapes recopiée, le point rouge ne veut donc plus rien dire. Garder ce qui
      est nouveau ou en retard, et permettre d'agir sur place.
- [ ] **Une étape en retard, trois tons** : « dès que possible » (accueil), « on s'y met ? » (parcours), « En retard de
      1 jour » en rouge (notifications). Garder le ton doux partout.

## 2. Direction à changer
- [ ] **Choisir un mentor** : croix rouge, coche verte, cartes à balayer : cela rappelle une app de rencontre. Et
      « 38 % en commun » pour le meilleur mentor décourage. Proposer 3 mentors avec la raison en clair (« Même pays »,
      « T'aide sur la CAF », « Libre mercredi »), et « Réserver » comme action principale. Plus de pourcentage.
- [ ] **Matière marbrée** : présente sur les mentors, groupes, événements et dossiers, elle n'a plus de sens et les groupes
      se ressemblent. La garder pour les dossiers et les billets. Groupes : une image de leur ville.
- [ ] **En-têtes pastel** bleu, vert, rose, orange : décor sans signification. Une seule aube, qui suit le parcours.
- [ ] **Interrupteur vert** pour « garder ce mentor » : on dirait un réglage. Un signet, comme pour les guides.

## 3. Finitions
- [ ] Accueil : le billet et le compte à rebours sont sous la ligne de flottaison ; les monter près de la Terre.
- [ ] Dalili : les trois questions proposées parlent toutes de la CVEC ; varier (étape, inquiétude, ville).
- [ ] Inscription : retirer « Confirmer le mot de passe » (un œil suffit) ; des points gris font croire que le champ est rempli.
- [ ] Bienvenue : carré vert après « Compte créé » ; prénom en capitales.
- [ ] Connexion : « Ton arrivée commence ici » pour quelqu'un qui revient.
- [ ] Créer un groupe, un événement, un post : le titre ressemble à un bouton.
- [ ] Fiche mentor : « Visa étudiant » et « Le visa » en double.
- [ ] Mentor : Messages est à la fois dans la barre du bas et en haut.
- [ ] Mentor : cases des jours vides dans « Mes créneaux » ; « 1 étudiants aidés ».
- [ ] Étape déjà faite : « Site officiel » reste le bouton principal.
- [ ] Coffre : « dans 730 jours » → « dans 2 ans ».
- [ ] Guide CVEC : « 105 » et « € » séparés en fin de ligne (à corriger sur le site).
- [ ] Budget : « Chez l'habitant » touche le bord du sélecteur.
- [ ] Arabe : titres et textes des étapes encore en français.
- [ ] Messages et Rendez-vous : grands vides ; proposer la suite.

## Pas encore vérifié
iPhone réel, petit écran, Android, VoiceOver, fluidité au doigt, appel vidéo, réponse de Dalili, onglets Guides, Écoles et
Hôtes, vues Chemin et Calendrier, page « Découvrir » d'une école, tableau du jour J, page d'un étudiant (mentor).
Mémoire : 1,1 à 1,3 Go en développement ; à mesurer sur une version de production avant de conclure.
