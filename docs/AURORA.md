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
