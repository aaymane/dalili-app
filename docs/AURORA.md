# Projet Aurora : design et mouvement de Dalili V2

**L'idée.** L'horizon vu d'avion juste avant l'arrivée. La nuit est derrière, le jour devant. L'aube avance avec le vrai
parcours de l'étudiant : plus il a coché d'étapes, plus la lumière monte. Ce n'est jamais un décor au hasard.

Laboratoire (développement seulement) : `dalili://design-lab`.

## Couleurs
Tout vit dans `src/theme/tokens.ts`.
- Bleu électrique : la seule couleur d'action. Glacier : l'assistant. Aube (`aurora.dawn`) : le progrès et l'arrivée, jamais un bouton.
- Le mentor garde le vert, l'hôte l'orange. Le violet n'est plus une couleur de marque.
- Sur fond sombre, un petit texte coloré prend `tones.*.ink`, pas la couleur vive.

## Matières
| Matière | Où | Règle |
|---|---|---|
| Aurora (`SpatialCard`) | la carte qui compte le plus | une seule par écran |
| Liquide (`TabBar`) | la navigation | la lumière suit le doigt et le défilement, jamais en boucle |
| Givrée | boutons ronds d'en-tête | petites surfaces |
| Cristal (`CrystalLogo`) | connexion, code, accueil du questionnaire, page introuvable | moments de marque seulement |
| Pleine | listes, formulaires, textes | par défaut |

« Réduire la transparence » remplace le verre par un voile opaque (`useReduceTransparency`).

## Mouvement
- Entrées : `enter(i)`, `rise()`, `pop()` de `src/theme/motion.ts`. Durée et courbe, sans rebond.
- Ressorts, seulement quand un doigt est en jeu : `springLiquid` (navigation, sélecteur), `springLight` (cartes), `springHeavy` (globe).
- « Réduire les animations » : l'état final est affiché tout de suite. Une boucle ne vit que pendant une attente.
- Lancement : `SPLASH_BG` doit rester égale à la couleur de l'écran natif (`app.json`). `_layout.tsx` garde l'écran de
  lancement jusqu'au premier rendu, sinon un éclair clair apparaît entre le logo et le globe.

## Composants
| Besoin | Composant |
|---|---|
| Fond de jour / de nuit | `material/Horizon`, `layout/NightBackground` |
| Verre, carte signature | `material/Glass`, `material/SpatialCard` |
| Assistant, globe, logo 3D | `brand/DaliliOrb`, `brand/Globe`, `brand/CrystalLogo` |
| Icônes signature | `components/icons` (13 icônes, variante active) |
| Attente, vide | `feedback/Skeleton`, `feedback/EmptyState` |
| Avancement d'un formulaire | `motion/FlightPath` |
| Chemin du parcours | `features/journey/components/JourneyPath` |

Les composants Skia ont une version `.web.tsx` plus simple : modifier les deux.

## Refaire le logo 3D
Sources : `design/aurora/blend/crystal_logo.blend` et `design/aurora/scripts/`.
1. `crystal_logo.py` (Blender) calcule 24 angles en PNG.
2. `crystal_sheet.sh <dossier png> assets/aurora/crystal-logo.webp` les assemble en planche 6 × 4.
3. `land_mask.py` régénère les terres du globe (`assets/aurora/land.png`).

## Vérifier un écran
`LOG=<journal Metro> scripts/relance.sh`, puis `scripts/captures.sh <dossier> nom=lien` et `scripts/film.sh sortie.mp4 8`.
Écrire les captures hors du projet : sinon Metro recharge l'app en boucle.
Filmer les ouvertures : une capture fixe ne montre ni les éclairs ni les trous.

## Vague 2 (22/12/2026) : la vraie Terre, l'IA, l'espace mentor

- **La Terre** (`components/brand/Globe.tsx`) : images de la NASA (service GIBS, domaine public) : Blue Marble pour le
  jour, Black Marble pour les villes la nuit, nuages du satellite NOAA-20 du 22/09/2026. `view.sun` place le soleil : sur
  l'accueil de connexion, il fait nuit puis le jour se lève pendant que les trajets se tracent. Textures refaites avec
  `design/aurora/scripts/terre.cjs`. Piège : Reanimated ne voit pas une valeur partagée lue dans une fonction appelée ;
  la caméra passe donc par `cam`, sinon les trajets restent figés pendant la rotation.
- **Dalili IA** : toujours nuit (`SchemeContext`, barre d'onglets comprise). L'orbe a un regard qui dit son état réel ;
  l'onde ne bouge que pendant une réponse (`AiSky`).
- **Relief** : `tactile` (tokens), `Knob`, `RingPortrait`, `ArcSheet`. Un bouton en relief = une action, jamais un décor.
- **Espace mentor** : les personnes d'abord (`PeopleStage`), puis la semaine, les choses à faire, les étudiants et les
  réponses prêtes. Le tableau des arrivées a disparu de l'accueil mentor.
- **Carnet** (`features/mentors/notebook`) : notes privées, tâches, réponses. Sur le téléphone d'abord, puis copie dans
  `mentor_notebook` (migration `20261222100000_carnet_mentor.sql`, lue par le mentor seul). À appliquer AVANT la mise à
  jour : sans elle, le carnet marche mais reste sur le téléphone.

## Vague 3 (22/12/2026) : nouvelle identité et accueil étudiant

- **Nouvelle charte** (choix du porteur du projet) : Manrope (titres) et Geist (texte) remplacent Montserrat et Open
  Sans ; bleu `#245BFF`, nuit `#080F20`, brume `#F4F6FA`, glacier `#A8C7FF`. Tout est dans `src/theme/tokens.ts`.
  Le symbole du logo, l'icône de l'app et l'écran de lancement gardent l'ancien bleu (ils demandent un nouveau build).
- **Accueil étudiant** (refait le 28/12, voir `AUDIT-V2.md`, vague 6 ; à l'époque) : la vraie Terre se lève derrière la feuille courbe, avec
  le trajet de l'étudiant. Elle s'éclaire quand le parcours avance et tourne un peu au défilement. Aucune boucle au repos.
- **Verre électrique** (`Glass`, matière `electric`) : la prochaine action, une seule par écran. Une couleur pleine est
  posée sous le verre peint : le texte blanc se lit même avant la première image.
- **Piège** : `dev-profil` doit OUBLIER la fiche mentor (`resetQueries`), sinon `useMentorRoleSync` navigue pendant
  l'ouverture de l'écran et iOS plante (« pushing the same view controller instance more than once »).

## Vague 4 : choisir son mentor, groupes, événements

- **Choisir son mentor** (Explorer) : une pile de cartes sur la nuit (`MentorDeck`). Le visage est posé sur l'arc de sa fiche. Glisser ou toucher : garder, passer, revenir, réserver. En arabe, les côtés s'inversent avec les boutons. La recherche, les villes et la liste complète restent dessous, avec un interrupteur en relief (`PickSwitch`).
- **« 72 % en commun » n'est jamais inventé** (`features/mentors/match.ts`, testé) : même ville (2), même pays d'origine (2), sujets qui t'inquiètent (3), disponible (1), rapporté à ce qu'on peut comparer. Moins de deux réponses dans le profil : aucun chiffre. Sous 30 % : on dit seulement qu'il peut aider en vidéo.
- **Ma sélection** (`features/mentors/shortlist.ts`) : sur ce téléphone seulement, effacée au changement de compte. Le mentor n'en sait rien.
- **Fiche du mentor** : le portrait se range dans l'en-tête au défilement (sous le doigt, sans ressort).
- **Affiches** (`features/community/components/Artwork.tsx`) : la photo du créateur, sinon une scène dessinée dans ses couleurs, toujours la même pour un groupe donné. Les emojis de la base deviennent des icônes gravées (`Emblem`) ; un emoji inconnu donne l'icône « groupe ».
- **Billets** : l'événement est un billet à encoches (`EventInvite`) ; sa page et celle du groupe s'ouvrent sur l'affiche en plein écran (`Poster`), la fiche se lève dessus.

## Vague 5 : le verre dépoli

- **La matière** (`components/material/SoftGlass.tsx`) : une encre marbrée calculée dans les couleurs de l'objet, puis une plaque de verre qui floute vraiment ce qu'elle recouvre (`BackdropBlur` de Skia). Formes et couleurs dans `soft-glass-shapes.ts`, repli en dégradés sur le web.
- **`GlassFolder`** : le dossier. Vide, sa matière dépasse derrière l'onglet ; rempli, ses papiers sortent en éventail et montent encore sous le doigt. Réservé au coffre à documents (`CategoryFolder`).
- **`GlassTicket`** : le billet d'un événement, talon en verre, encoches vraiment découpées.
- **Règles** : le voile s'épaissit en bas, là où on lit. « Réduire la transparence » : verre opaque. « Réduire les animations » : papiers déjà sortis. En arabe, l'onglet change de côté. La toile ne se redessine que si les papiers bougent.
- **`GlassCard`** : `arc` (mentors : le verre se lève en horizon, le visage s'y pose) ou `plate` (groupes : une plaque flotte devant leur ville). Chaque objet a sa forme, la matière est commune.
- **Les villes** (`features/community/city-scene.ts`) : groupes et événements montrent leur ville, jamais du marbre, réservé aux dossiers et aux billets.
- **Le ciel** (`Screen sky="student"`) : il dit le rôle et l'avancée du parcours. Jamais une couleur choisie pour décorer un écran.
- **`GlassIcon`** : les icônes des groupes, dessinées pour DALILI (`glass-icon-shapes.ts`) : une forme pleine, une forme de verre qui la floute. L'emoji choisi par le créateur donne l'icône ; inconnu, c'est « des gens ».
- **La pile de mentors** : une seule sorte de carte (`DeckCard`), qui passe de derrière à devant sans être redessinée.
- **Couleurs assorties** (`lib/usePhotoColors.ts`) : la matière prend la couleur de la photo de profil qui va avec (mentor, groupe ; pour un événement, le groupe qui l'organise). Sans photo, celle de l'avatar ou de l'icône. La teinte est lue sur le téléphone, une fois par photo.
- **Par défaut** (`data/cover.ts`) : l'émeraude à veines de cuivre, quand il n'y a ni photo, ni groupe, ni couleur choisie.
