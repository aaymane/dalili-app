# La refonte : « le fil » et le geste signature

Étape 1 (02/12) : les deux accueils et l'ouverture d'une démarche. Les écrans suivants reprendront la même direction.

## L'idée

- **Étudiant : le fil.** Le chemin vers la France est un trait bleu continu. Il part des étapes faites (plein), descend jusqu'au repère de la carte « Ta prochaine démarche » (le seul point focal de l'écran), puis continue en pointillés vers les deux étapes suivantes et l'arrivée (la ville, ou le billet une fois débloqué).
- **Mentor : la personne et l'action à égalité.** Un énoncé en grand dit qui compte sur toi (« Amine compte sur toi, Salma. ») ; dans le tableau des arrivées, l'heure en volets, puis l'étudiant en grand (visage, prénom, sujet, ville) avec l'action du moment : « Écrire à Amine », « Démarrer l'appel » quand la salle est ouverte, « Ajouter des créneaux » s'il n'y a ni rendez-vous ni créneau.
- **Les trois premières secondes.** Un seul énoncé par écran, en Montserrat Black serré (`type.display`, 33/37). Le titre d'une démarche a son propre style (`type.title`, 26/31), le même sur la carte et dans la fiche.

## Le geste signature : une carte devient sa fiche

Code : `features/journey/morph/` (état, géométrie, scène, fiche) et `features/journey/components/StepDetail.tsx` (le contenu de la fiche, partagé avec la route `etape/[id]` des liens et des notifications).

1. **Toucher.** La carte s'enfonce (ressort, retour haptique) et se mesure dès le contact, avant de bouger.
2. **Ouvrir (540 ms, courbe des feuilles).** Le fond de la carte grandit jusqu'à la fiche. L'accueil recule (×0,94, coins arrondis) et se floute sous un voile. Le titre garde sa police, sa largeur et ses coupures de ligne, et glisse seulement de la carte à la tête de la fiche. Le contenu arrive à mi-course, en cascade.
3. **Fermer** (croix, glisser vers le bas, toucher l'accueil, retour Android, ou aller vers un guide, l'IA ou les mentors). Le contenu s'efface en 120 ms, puis tout rentre en 430 ms. La carte est remesurée : la fiche retombe exactement à sa place, sous le doigt. En glissant, le haut de la fiche suit le doigt ; lâchée assez loin ou d'un coup sec, elle rentre, sinon elle remonte.
4. **Valider** (« C'est fait ! »). Le tampon « FAIT » s'abat sur la fiche, puis la fiche se referme sur la carte. Le repère devient une coche (220 ms). La coche remonte le fil (420 ms) jusqu'aux étapes faites : le nœud bat une fois, le compteur tombe d'un volet (9 → 10), la démarche suivante monte dans la carte et la liste se décale. Tant que la fiche revient, la carte ne change ni de phrase ni d'échéance.
5. **Mouvement réduit.** Un fondu de 200 ms, sans déplacement ; le chemin avance sans la coche qui voyage.

Une seule fiche s'ouvre même si un lien a empilé un second jeu d'onglets : seuls les onglets au premier plan l'affichent.

## Vérifié

- `npm run typecheck`, `npm run lint`, jest 95/95.
- Dans le simulateur (iPhone 15 Pro Max), en données de démo : l'ouverture, la fermeture et la validation complète. Chaque phase est photographiée au ralenti (×5 et ×6) : carte qui grandit, titre qui voyage, cascade, tampon, retour sur la carte, coche qui remonte, compteur 9 → 10, démarche suivante.
- Les deux accueils : prénom long (« Abdelkader-Mohammed »), parcours pas commencé (« Départ · Casablanca »), parcours tout coché, billet débloqué, arabe (le fil passe à droite), accueil mentor avec un prochain appel.

## Pas encore vérifié

- **Au doigt.** Le toucher était rejoué par un script de développement : l'outil de clic ne fonctionne pas sur ce Mac (macOS 13). Le chemin du code est le même ; le glisser vers le bas n'a pas été essayé.
- La fluidité sur un vrai iPhone (pas de mesure d'images par seconde), les vibrations, le mode « réduire les animations », Android, le mode sombre, la connexion lente.
- Côté mentor : le tableau sans rendez-vous ni créneau, et le bouton « Écrire à… » jusqu'à la conversation.

## Outils de développement (avec `dev-profil`, à retirer ensemble)

- `/dev-profil?p=salma&nom=Abdelkader-Mohammed` : prénom long. `faites=tout` : parcours tout coché.
- `exp://127.0.0.1:8081/--/?geste=ouvrir&n=1` rejoue le geste sans doigt : `ouvrir`, `fermer` (ouvre puis referme) ou `valider` (ouvre puis coche). `&lent=6` ralentit le geste six fois, pour photographier chaque phase. Changer `n` à chaque essai.

## Suite

Appliquer la direction aux gestes de tous les jours (changement d'onglet, clavier, sélection, chargement, retour arrière qui garde la position), puis à tous les écrans. `features/home/NextStep.tsx` n'est plus utilisé : à supprimer à l'étape suivante.
