# Labo V2 — trois directions pour l'accueil étudiant

> 3 décembre 2026, branche `redesign/dalili-v2`. Labo de développement isolé : aucune modification des écrans existants, du backend, de la V1 ni du site. Rien n'est remplacé tant qu'une direction n'est pas choisie.

## Ouvrir le labo

1. `npx expo start --dev-client --port 8082` dans `dalili-app-v2` (sans `.env` : mode démo, aucune clé).
2. Ouvrir la build de dev DALILI déjà installée, puis le lien `dalili://labo` (simulateur : `xcrun simctl openurl booted "dalili://labo"`).
3. Le sommaire présente les trois directions ; toucher une carte ouvre le prototype. La pastille **LAB · A** (en haut à gauche, à la place de l'heure) permet de passer d'une direction à l'autre, de changer de langue, d'afficher le moniteur d'images et de remettre la situation à zéro.
4. Liens directs : `dalili://labo?d=a` (ou `b`, `c`), `&lang=ar` (ou `fr`, `en`), `&fps=1`.

La route `/labo` n'existe qu'en développement : en production, `__DEV__` vaut `false`, le `require` du labo est retiré par le minifieur et la route redirige vers l'accueil. **Vérifié** sur un export iOS de production : zéro chaîne et zéro police du labo dans le bytecode (contrôle positif : « dalili.study » et « Montserrat_900Black » y sont bien trouvés).

## La situation commune

Yasmine, Casablanca → Lyon, Master, Campus France accepté, pas encore de logement, arrivée dans 74 jours. Tout le contenu administratif vient de l'instantané embarqué du site (`assets/content/core.json`) : titres, « pourquoi », pièces, chiffres, lexique. Seuls la personne, ses villes et sa date sont inventés. La mentore Nour vient des données du mode démo.

Ce que les trois prototypes calculent (et que l'accueil actuel ne montre pas) :
- **L'étape en cours** : le visa, 7ᵉ sur 23, date conseillée dans 14 jours (arrivée − 60 j, fenêtre « 2 à 3 mois avant » du site), présentée comme conseillée, jamais comme une obligation.
- **Ce qui risque de bloquer**, déduit du contenu : le visa demande une « Attestation de logement », et l'étape Logement n'est pas faite. Pas d'alerte inventée : un lien réel entre deux étapes du site.
- **Les papiers** : prêts si l'étape qui les fournit est faite (Campus France, ressources), bloquants sinon, « à vérifier » quand c'est à la personne de regarder (passeport).
- **Qui peut aider** : la mentore qui connaît précisément le point bloquant (logement).
- **Dalili IA en contexte** : on l'ouvre depuis un élément précis (une étape, un papier, ce qui bloque) et elle propose des questions liées. Les seules réponses affichées sont déterministes et sourcées (lexique et parcours du site). Une question ouverte n'est jamais « répondue » : le labo dit que l'envoi est coupé. L'app réelle continuera d'appeler le cerveau du site.

## Synthèse du benchmark

Sources lues dans cette session : developer.apple.com (Design Awards 2026, Behind the Design : Flighty, App Store Awards 2026, fiche Raylie), expo.dev (Expo App Awards 2026, article Supernova), flighty.com, structured.app, notbor.ing, linear.app/method.

| Référence | Ce qui est vérifié | Ce qu'on en retient pour Dalili |
|---|---|---|
| Moonlitt (ADA 2026, Interaction) | « best-in-class Liquid Glass integration, and easy onboarding » ; l'équipe : l'interface « respirait » | Le verre sert la respiration de l'interface, pas la décoration (→ B) |
| Tide Guide (ADA 2026, Visuals) | graphiques plein écran, palette qui suit la couleur du ciel dans la journée, couches qu'on découvre avec le temps | La couleur peut dire le moment du parcours (nuit avant le départ, matin après) |
| Structured (ADA 2026, finaliste Inclusivity) | une seule frise visuelle du temps, zoom jour/semaine/mois | Le temps comme un axe continu qu'on zoome (→ lentille de B) |
| Not Boring Camera (finaliste ADA Visuals et App of the Year) | « Built like a game, Runs like an app » ; 3D, physique, haptique, son ; « No menus » | Matérialité + physique + haptique sur un geste utile (→ talon de A, papier de C) |
| Flighty (Behind the Design) | signalétique d'aéroport, « une ligne par vol », barres de progression et compteurs près du départ, vue « Passport » partageable | Une ligne par étape, un statut lisible d'un coup d'œil (→ tableau des départs de A) |
| Raylie (finaliste iPhone App of the Year) | « transforme ta carte d'embarquement en frise de tout ce que tu verras par le hublot » ; qualité de rendu adaptée à l'appareil pour éviter la chauffe | Transformer un objet familier en frise ; budget de rendu par appareil |
| Chime (Expo App of the Year) | système de design, OTA, télémétrie partagée de performance et de stabilité | Mesurer la fluidité en continu, pas une fois (→ moniteur d'images du labo) |
| Supernova (Expo Community's Choice) | un personnage qui guide l'onboarding | L'Âme de Dalili pourrait guider l'onboarding de la direction choisie |
| Doodle Brawl (Expo Most Creative) | traits d'encre dessinés en code dans un seul Canvas Skia | L'encre vivante est faisable en React Native (→ C) |

**Limites honnêtes du benchmark** : je n'ai visionné aucune vidéo (pas d'outil vidéo dans cette session) ; Mobbin, 60fps.design et Refero demandent un compte ; les pages Material 3 Expressive et Liquid Glass (Human Interface Guidelines) sont rendues en JavaScript et n'ont pas pu être lues : ce que je dis d'elles (ressorts « spatiaux » et « d'effets » de M3 Expressive ; verre réservé à la couche de navigation) relève de connaissances générales, non revérifiées ici. Les pages de Linear lues portent sur la méthode de travail, pas sur le détail des interactions.

## Les trois directions

### A — Beyond Borders · « Le terminal »

- **Direction artistique** : un terminal à 5 h du matin, en plan de cinéma. Le compte à rebours en titre de film (« 74 jours avant ton départ »), le trajet CMN → LYS en barre de vol, l'étape en cours en vraie carte d'embarquement en papier.
- **Palette** : nuit `#05070F`, panneaux `#0D1329`, papier chaud `#F2EEE4`, ambre des tableaux `#FFB547` (information), menthe `#7DE3B9` (fait), rose `#FF8C9A` (bloquant), un seul bleu d'action `#2F6BFF`.
- **Typographie** : Barlow Condensed (signalétique, grands chiffres), IBM Plex Mono (codes, données), Open Sans pour les phrases (la voix humaine).
- **Composition** : titre → trajet → carte d'embarquement → « ce qui peut te bloquer » en annonce de porte → bagage cabine (papiers) → prochains départs → qui peut aider. Barre compacte floutée au défilement (CMN → LYS · J-74).
- **Iconographie** : Lucide au trait fin, avion, code-barres dérivé de l'étape.
- **Navigation** : 4 « portes » en capitales de signalétique, comptoir Dalili (IA) au centre.
- **Geste signature (fonctionnel)** : **détacher le talon** pour marquer l'étape faite. Un déclic haptique par trou de perforation, le talon pivote sur son attache, le papier se déchire en dents ; lâché après 62 % (ou d'un coup sec) il tombe avec la gravité, le tampon « EMBARQUÉ » s'abat, la carte part, le tableau des départs bascule ses volets, l'étape suivante arrive, « Annuler » pendant 5 s. En deçà, il se recolle en ressort qui garde la vitesse du doigt. Le lecteur d'écran a une action équivalente.
- **Contenus** : statuts d'aéroport (EN COURS, À FAIRE, REQUIS · VISA) ; une ligne du tableau se déplie (phrase du site, fenêtre conseillée, Dalili sur cette étape).
- **Émotion** : la gravité et l'excitation du départ ; chaque étape est un embarquement.
- **Faisabilité** : vues, SVG et Reanimated ; Skia pour le grain et le halo statiques ; le flou ne sert qu'à la barre compacte. Android sans risque particulier.

### B — Liquid Intelligence · « La lentille »

- **Direction artistique** : une seule surface nette (« Maintenant ») au-dessus d'un champ de lumière ; tout le reste en verre. L'intelligence est ambiante : pas d'onglet IA, une goutte qu'on pose sur ce qui inquiète.
- **Palette** : fond `#F3F5FC`, halos bleu, violet, menthe et ciel ; encre `#0B1233` ; action `#014DF8` ; dégradé indigo → violet réservé à l'IA (la goutte).
- **Typographie** : la police du système (SF Pro, Roboto), graisses 600 à 800, approche serrée sur les titres. Zéro chargement.
- **Composition** : en-tête (date, prénom, CMN → LYS · J-74) → carte « Maintenant » (titre, pourquoi, 14 j · 15 min · 2/4 papiers, action) → ce qui bloque → papiers en tuiles → lentille du temps → qui peut aider.
- **Navigation** : barre de verre flottante, l'onglet actif en pastille ; la goutte posée au bout, à part (à gauche en arabe).
- **Geste signature (fonctionnel)** : **glisser la goutte Dalili** sur n'importe quelle carte. Elle s'étire (pont liquide avec le dock, deux gouttelettes de traîne, effet « gooey » Skia), s'aimante vers le centre de la cible qui s'allume (déclic), fond dedans et ouvre Dalili IA sur ce sujet précis ; lâchée ailleurs, elle revient en ressort avec la vitesse du doigt. Toucher simple : Dalili sur l'étape en cours.
- **Visualisation du parcours** : **la lentille du temps**. 23 étapes sur 22 mois, illisibles… sauf sous la lentille (« fisheye » : le temps s'étire autour d'elle, les mois apparaissent, déclic à chaque étape, aimantation à l'étape la plus proche). La fiche au-dessus change en fondu, à hauteur fixe, sans flash.
- **Émotion** : le calme, la clarté, « quelqu'un a déjà trié pour toi ».
- **Faisabilité** : verre réel sur iPhone (`expo-blur`) ; sur Android, voile opaque (le flou demanderait `blurMethod` + `BlurTargetView`, non fait). C'est la direction la plus coûteuse en rendu (voir mesures).

### C — A New Chapter · « Le carnet »

- **Direction artistique** : le carnet de voyage du grand frère. Papier crème, encre bleu nuit (le navy de Dalili devient l'encre), stylo bleu pour agir, vert du tampon pour ce qui est fait, rouge du correcteur pour ce qui bloque, rubans de masquage et post-it.
- **Typographie** : Fraunces (titres éditoriaux, italique pour l'émotion), Caveat (notes manuscrites), Open Sans pour tout ce qui doit être lu sans effort.
- **Composition** : trois pages qui tiennent chacune dans l'écran. « Aujourd'hui » : chapitre 7, le titre, le pourquoi, l'échéance en post-it, les papiers à cocher, ce qui manque entouré au stylo rouge (« il te manque ça · ton chemin, p. 2 »), l'action, un mot à Dalili. « Ton chemin » : le trajet dessiné à l'encre de Casablanca à Lyon, plein jusqu'à « tu es ici », pointillés ensuite. « Ton entourage » : Nour en polaroïd scotché, sa phrase, écrire à Dalili.
- **Navigation** : des mots soulignés à main levée, un stylo pour Dalili ; dans le carnet, trois onglets colorés et le coin corné.
- **Geste signature (fonctionnel)** : **tourner la page au doigt avec une vraie pliure** : un shader Skia enroule la page photographiée autour d'un cylindre (recto qui se courbe, verso qui revient en transparence, ombre portée sur la page suivante). Retour en arrière, onglets, coin corné ; en arabe, le carnet se lit et tourne dans l'autre sens. Cocher un papier trace la coche à l'encre.
- **Émotion** : la plus humaine des trois : « tu écris ton histoire, chapitre par chapitre ».
- **Faisabilité** : l'encre est en SVG (pas en Skia) car les surfaces Metal ne sont pas capturées par `makeImageFromView`. Chaque photo de page pèse ≈ 10 Mo en mémoire (×3 pixels) ; à surveiller sur Android d'entrée de gamme.

## Système de mouvement commun

- **Un doigt est en jeu → ressort qui reprend sa vitesse** (talon qui se recolle, goutte qui revient, page qui retombe). **Sinon → durée et courbe** : `EASE_OUT` pour ce qui entre, `EASE_IN_OUT` pour ce qui se déplace (page tournée par un onglet, 760 ms), `Easing.in` pour ce qui tombe (talon, gravité).
- **Tout sur le thread de l'interface** (Reanimated 4.7 + worklets 0.13) : le JS ne reçoit que les fins de geste.
- **Interruptible** : chaque geste peut être repris ou annulé en cours de route ; rien ne bloque la main.
- **Haptique dosée** : `select` pour chaque trou, chaque étape franchie par la lentille, chaque cible survolée, le milieu de la page ; `press` au contact ; `success` quand c'est fait.
- **Sans flash** : fiche de la lentille à hauteur fixe ; la vraie page n'est masquée qu'une fois la page pliée dessinée ; carte d'embarquement remplacée par clé.
- **Réduire les animations** : entrées en `ReduceMotion.System` ; page changée sans pliure ; chute du talon raccourcie ; bulle d'aide de la goutte masquée ; lentille et goutte restent pilotées par le doigt (manipulation directe).
- **Une seule boucle par écran** : le voyant « en cours » de A ; aucune en B et C (le champ de lumière de B a été figé, voir mesures).

### Capacités réelles évaluées (versions du projet)

| Bibliothèque | Version | Usage dans le labo |
|---|---|---|
| Reanimated | 4.7.1 (+ worklets 0.13.0) | toutes les animations et gestes, `useFrameCallback` du moniteur |
| Gesture Handler | 3.3.0 | API `Gesture.Pan()` / `Tap()` / `Exclusive` (comme le code existant) |
| React Native Skia | 2.14.0 | shaders (pliure, grain), effet « gooey » (flou + seuil d'alpha), `makeImageFromView` |
| expo-blur | 58.0.5 | verre de B et barre compacte de A (iOS) |
| expo-haptics | 58.0.7 | via `src/lib/haptics.ts` uniquement |
| Expo Router | 58.0.28 | route `/labo` réservée au développement |

Ajoutés : 4 paquets de polices Google (JS + fichiers de police, aucun code natif, aucune nouvelle build nécessaire), chargés seulement à l'ouverture du labo. Non ajoutés : Rive, Lottie, moteur 3D.

## Mesures (simulateur iPhone 15 Pro Max, iOS 17.2)

Mesurées avec le moniteur du labo (UI = thread de l'interface, JS, pire image). **Un simulateur ne dit rien d'un vrai téléphone** : ces chiffres servent à trouver des problèmes, pas à promettre 60 images/s.

| Moment | Avant correction | Après correction |
|---|---|---|
| B au repos | UI ≈ 30 (champ de lumière animé → flou recalculé à chaque image) | UI 60 · JS 60 (champ figé, parallaxe au défilement) |
| B, glisser la goutte / ouverture de la feuille | UI 39–48, pire ≈ 40–90 ms | non corrigé : coût du flou système, à mesurer sur iPhone |
| C, premier tour de page | flash de la page suivante + pire 130–170 ms | UI 60 · JS 60, pire 16,7 ms (photos prises à l'avance, shader préchauffé) |
| C, tour de page au doigt (avant / arrière) | — | UI 60 · JS 60 pendant le geste |
| A, déchirure du talon | pire 46 ms au début du geste | non corrigé |
| A, impact du tampon | pire 158 ms | pire ≈ 40 ms (shader du tampon préchauffé) ; mise à jour du tableau décalée après l'impact (non re-mesuré) |

## Évaluation critique

Notes sur 5, à challenger. Le jugement final t'appartient.

| Critère | A · Terminal | B · Lentille | C · Carnet |
|---|---|---|---|
| Originalité | 3,5 — fort, mais prolonge la V1 (billet, volets, tampon) et frôle Flighty | 3 — le verre + halos est la tendance 2026 ; la goutte et la lentille, elles, sont neuves | 4,5 — rare en EdTech, identité propre |
| Qualité visuelle | 4 — la plus spectaculaire au premier regard | 3,5 — propre mais encore proche d'un « Liquid Glass générique » | 4 — chaleureuse ; titre sur 4 lignes lourd, polaroïd sans vraie photo |
| Hiérarchie | 3,5 — le titre « 74 » concurrence l'action | 4,5 — une seule surface nette, la meilleure | 3,5 — page 1 claire, mais le chemin et l'entourage sont cachés derrière un geste |
| Fluidité / interactions | 4 — geste très tactile ; petits à-coups mesurés | 3,5 — gestes justes, rendu le plus coûteux | 4,5 — pliure réelle à 60 i/s dans le simulateur |
| Utilité réelle | 4 — tout est là, un peu dense | 4,5 — l'IA posée sur le problème est la meilleure idée produit | 3,5 — moins « coup d'œil », plus « moment » |
| Personnalisation | 4 | 4 | 4 (même logique de situation pour les trois) |
| Accessibilité | 3 — libellés mono de 9–10,5 pt trop petits ; contraste bon | 3 — contraste du verre fragile ; « Réduire la transparence » pas géré | 3 — l'écriture manuscrite se lit moins bien (lecteurs non natifs) ; l'essentiel reste en Open Sans |
| Faisabilité iOS / Android | 4,5 | 3 — pas de flou sur Android sans travail en plus | 3,5 — mémoire des photos de pages |
| Cohérence avec Dalili | 4,5 — continuité directe de la V1 | 3,5 | 4 — le « grand frère » devient littéral |

Mon avis, pour nourrir ta décision : **C** a l'identité la plus forte et la plus juste pour un « grand frère numérique » ; **B** porte la meilleure idée produit (l'IA posée sur ce qui inquiète). Si tu choisis C, je proposerais d'y transposer le *principe* de B (pas son esthétique) : écrire à Dalili dans la marge d'un élément précis du carnet. A est le plus spectaculaire mais le moins neuf par rapport à la V1.

## Limites rencontrées

- **Tests au doigt** : l'outil computer-use exige une capture d'écran impossible sous macOS 13 (ScreenCaptureKit). Les gestes ont été joués par de vrais événements souris (CoreGraphics via JXA) envoyés à la fenêtre du simulateur : UIKit les reçoit comme un toucher, mais à un seul doigt, sans pression, à vitesse scriptée.
- **Un seul appareil** : iPhone 15 Pro Max simulé, à 60 Hz. Pas d'iPhone réel, pas de ProMotion 120 Hz, pas d'Android, pas d'haptique ressentie. Le simulateur iPhone SE n'a pas fini l'installation de la build en plusieurs minutes : petit écran **non vérifié**.
- **Non vérifiés** : mode sombre (les prototypes ont leur propre lumière), « Réduire les animations » activé, arabe au doigt (mise en page vérifiée, gestes non), VoiceOver.
- **Contenu** : les titres d'étapes restent en français en arabe et en anglais (le site n'a que le français). Arabe du labo à faire relire.
- **IA** : volontairement non branchée dans le labo.
- **Incident** : une capture par zone d'écran a pris, par erreur, une fenêtre de navigateur passée devant le simulateur. Le fichier a été supprimé aussitôt ; ensuite, seules les captures internes du simulateur (`simctl`) ont été utilisées.

## Fichiers

```
src/app/labo.tsx                              route de développement
src/features/lab/LabScreen.tsx                sommaire, pastille, réglages
src/features/lab/store.ts                     état du labo (mémoire seulement)
src/features/lab/scenario.ts                  situation fictive, calculée depuis le contenu du site
src/features/lab/copy.ts                      textes FR / AR / EN du labo
src/features/lab/shared/                      AskSheet, ask, FpsMeter, Grain, LText, fonts
src/features/lab/a-terminal/                  A : TerminalHome, BoardingPass, DepartureBoard, RouteStrip, theme
src/features/lab/b-lens/                      B : LensHome, Droplet, TimeLens, Glass, theme
src/features/lab/c-carnet/                    C : CarnetHome, PageCurl, ink, theme
src/features/lab/__tests__/scenario-test.ts   4 tests
package.json, package-lock.json               4 paquets de polices
```

Prochaine étape, après ton choix : appliquer la direction retenue à l'accueil réel (données, Supabase, états vides), puis au reste de l'app, en gardant les gestes signature mesurés sur un vrai iPhone et un Android d'entrée de gamme.
