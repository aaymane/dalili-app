/**
 * DALILI — Design tokens
 * Direction « Beyond Borders » (22/12/2026) : Manrope + Geist, bleu #245BFF, nuit #080F20, brume #F4F6FA.
 * Elle remplace la charte d'origine (Montserrat, Open Sans, #014DF8), à la demande du porteur du projet.
 * Ne jamais écrire une couleur / taille en dur dans un écran : toujours passer par ces tokens.
 */

/**
 * Couleurs, en deux thèmes (clair et sombre) aux MÊMES noms : un écran écrit `c.navy` et reçoit la bonne teinte.
 * Couleurs « de sens » à préférer dans le code neuf :
 * - `card` : fond d'une carte ou d'une feuille (blanc en clair, bleu nuit relevé en sombre) ;
 * - `onAccent` : texte et icônes posés sur une couleur d'action (toujours blanc) ;
 * - `white` : un VRAI blanc, qui ne change pas avec le thème (logos, texte sur photo).
 * `navy` est la couleur du texte principal : il devient clair en mode sombre. Pour un FOND toujours sombre
 * (écrans nuit, cartes « hero »), utiliser `navyDeep` / `navyInk`, qui restent sombres dans les deux thèmes.
 */
export const lightPalette = {
  // Marque
  navy: '#0B1533', // Encre — couleur dominante, textes & structures
  navyDeep: '#080F20', // fonds sombres (splash, hero cards)
  navyInk: '#0F1739',
  electric: '#245BFF', // Bleu Électrique — unique couleur d'action + rôle Étudiant
  electricLight: '#5C86FF',
  electricSoft: '#E6EDFF',

  // Rôles
  mentor: '#1FB17C',
  mentorSoft: '#E3F7EF',
  /** Vert du mentor sur fond nuit (étoile, icônes de la carte d'impact). */
  mentorGlow: '#7DE3B9',
  /** Texte vert du mentor sur fond clair (contraste AA) : « Mentor vérifié ». */
  mentorInk: '#0F7A55',
  host: '#EA580C',
  hostSoft: '#FDEDE3',

  // Couleurs additionnelles (Design System)
  lilac: '#E9DDFF',
  blush: '#FFE1E1',
  cream: '#FFF3D6',

  // États
  success: '#16A34A',
  successSoft: '#E5F6EC',
  danger: '#E5484D',
  dangerSoft: '#FDE8E8',
  warning: '#F59E0B',
  warningSoft: '#FEF3DC',
  /** Texte sur warningSoft (contraste AA) : « À vérifier ». */
  warningInk: '#92600A',

  // Neutres
  white: '#FFFFFF',
  bg: '#F4F6FA',
  surface: '#FFFFFF',
  card: '#FFFFFF',
  /** Carte choisie (option cochée). */
  cardSelected: '#FBFCFF',
  onAccent: '#FFFFFF',
  /** Fond neutre d'une piste, d'un compteur, d'une pastille au repos. */
  fill: '#EBEFF6',
  line: '#E3E8F1',
  /** Contour appuyé (case à cocher, bouton radio). */
  lineStrong: '#CBD1E1',
  muted: '#69719A',
  subtle: '#4C557D',
  black: '#0A0D1F',
  /** Dalili IA : le bleu glacier (la lumière de l'horizon). Texte AA sur blanc. */
  aiIndigo: '#0A62B5',
  aiSoft: '#DCEEFC',
} as const;

export type Palette = { [K in keyof typeof lightPalette]: string };

/** Mode sombre : bleu nuit profond, cartes légèrement relevées, bleu d'action éclairci pour rester lisible (AA). */
export const darkPalette: Palette = {
  navy: '#EDF0FA',
  navyDeep: '#040817',
  navyInk: '#0B1230',
  electric: '#3D7BFF',
  electricLight: '#6E9BFF',
  electricSoft: '#15244F',

  mentor: '#2BC78F',
  mentorSoft: '#0E2C22',
  mentorGlow: '#7DE3B9',
  mentorInk: '#7DE3B9',
  host: '#FB7F3F',
  hostSoft: '#3A1F12',

  lilac: '#2A2252',
  blush: '#3A1D24',
  cream: '#372D16',

  success: '#2FD27A',
  successSoft: '#0F2C1C',
  danger: '#FF6B6F',
  dangerSoft: '#3A161A',
  warning: '#FBBF24',
  warningSoft: '#372B0D',
  warningInk: '#FCD47D',

  white: '#FFFFFF',
  bg: '#080F20',
  surface: '#0F1731',
  card: '#131D38',
  cardSelected: '#172247',
  onAccent: '#FFFFFF',
  fill: '#1A2445',
  line: '#222D52',
  lineStrong: '#3A4466',
  muted: '#929BBE',
  subtle: '#AAB2CD',
  black: '#000000',
  aiIndigo: '#8CCBFF',
  aiSoft: '#0F2A4A',
};

/** Compatibilité pendant la migration : le thème clair, figé. Le code neuf passe par `useColors()`. */
export const palette = lightPalette;

/**
 * Tons des icônes (docs/DIRECTION.md §4) : tuile douce, trait foncé, remplissage translucide du même ton
 * (icône bicolore : les formes qui se superposent foncent, les détails restent visibles).
 * Le ton dit la famille (démarches, entraide, argent, urgence…), jamais l'action : celle-ci reste bleue.
 */
export const lightTones = {
  blue: { top: '#F1F5FF', bg: '#E2EAFF', ink: '#0B47D9', fill: '#0B47D933' },
  green: { top: '#EFFAF5', bg: '#DDF4E9', ink: '#11815A', fill: '#11815A33' },
  violet: { top: '#F4F3FF', bg: '#E7E5FF', ink: '#4F46E5', fill: '#4F46E533' },
  amber: { top: '#FFF8EB', bg: '#FDEFD2', ink: '#9A5B07', fill: '#C77A0C40' },
  orange: { top: '#FFF4EE', bg: '#FDE6D8', ink: '#C2410C', fill: '#C2410C33' },
  red: { top: '#FFF1F2', bg: '#FDE2E4', ink: '#C81E3A', fill: '#C81E3A33' },
  slate: { top: '#F5F7FB', bg: '#E9EDF5', ink: '#3A4466', fill: '#3A446629' },
} as const;

export type ToneSet = { [K in keyof typeof lightTones]: { top: string; bg: string; ink: string; fill: string } };

/** Tons en mode sombre : tuile sombre teintée, trait clair du même ton. */
export const darkTones: ToneSet = {
  blue: { top: '#14204A', bg: '#172654', ink: '#8FB1FF', fill: '#8FB1FF33' },
  green: { top: '#0F2A21', bg: '#123227', ink: '#6EDDB1', fill: '#6EDDB133' },
  violet: { top: '#1D1B45', bg: '#221F52', ink: '#AFA8FF', fill: '#AFA8FF33' },
  amber: { top: '#2E2410', bg: '#362A11', ink: '#F7C866', fill: '#F7C86638' },
  orange: { top: '#301C11', bg: '#382013', ink: '#FFA672', fill: '#FFA67233' },
  red: { top: '#311419', bg: '#3A171D', ink: '#FF8C9A', fill: '#FF8C9A33' },
  slate: { top: '#161C30', bg: '#1B2238', ink: '#B4BCD6', fill: '#B4BCD629' },
};

/** Compatibilité pendant la migration : les tons clairs, figés. Le code neuf passe par `useTheme().tones`. */
export const tones = lightTones;

export type Tone = keyof typeof tones;

export type Role = 'student' | 'mentor' | 'host';

// Le nom de chaque rôle se lit dans la langue en cours : t(`roles.${role}`).
export const roleColors: Record<Role, { main: string; soft: string }> = {
  student: { main: palette.electric, soft: palette.electricSoft },
  mentor: { main: palette.mentor, soft: palette.mentorSoft },
  host: { main: palette.host, soft: palette.hostSoft },
};

/** Échelle d'espacement (base 4). */
export const space = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  '3xl': 32,
  '4xl': 40,
  '5xl': 56,
} as const;

/** Bords arrondis systématiques (facteur d'harmonie). */
export const radius = {
  sm: 10,
  md: 14,
  lg: 20,
  xl: 26,
  xxl: 32,
  pill: 999,
} as const;

export const fonts = {
  // Manrope : titres et nom de marque
  displayBlack: 'Manrope_800ExtraBold',
  displayBold: 'Manrope_700Bold',
  displaySemi: 'Manrope_600SemiBold',
  displayMedium: 'Manrope_500Medium',
  // Geist : texte courant
  body: 'Geist_400Regular',
  bodySemi: 'Geist_500Medium',
  bodyBold: 'Geist_600SemiBold',
} as const;

export const type = {
  /** L'énoncé d'un écran, un seul par écran (« Salma, une seule chose à faire. ») : Manrope très gras, serré. */
  display: { fontFamily: fonts.displayBlack, fontSize: 35, lineHeight: 39, letterSpacing: -1.5 },
  /**
   * Le titre d'une démarche, identique sur la carte de l'accueil et en tête de la fiche : il voyage de l'une à
   * l'autre sans changer de taille ni de coupure de ligne (largeur mesurée sur la carte).
   */
  title: { fontFamily: fonts.displayBold, fontSize: 27, lineHeight: 32, letterSpacing: -0.9 },
  hero: { fontFamily: fonts.displayBold, fontSize: 32, lineHeight: 38, letterSpacing: -1.1 },
  h1: { fontFamily: fonts.displayBold, fontSize: 26, lineHeight: 32, letterSpacing: -0.8 },
  h2: { fontFamily: fonts.displayBold, fontSize: 20, lineHeight: 26, letterSpacing: -0.5 },
  h3: { fontFamily: fonts.displaySemi, fontSize: 16.5, lineHeight: 22, letterSpacing: -0.25 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.bodySemi, fontSize: 11.5, lineHeight: 15 },
  overline: { fontFamily: fonts.displayBold, fontSize: 10.5, lineHeight: 14, letterSpacing: 1.1, textTransform: 'uppercase' as const },
  button: { fontFamily: fonts.displayBold, fontSize: 15.5, lineHeight: 20, letterSpacing: -0.2 },
} as const;

export type TypeVariant = keyof typeof type;

/** Ombres douces (élévation) — iOS + Android + web. */
export const shadow = {
  sm: {
    shadowColor: '#1F2850',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  md: {
    shadowColor: '#1F2850',
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  glow: {
    shadowColor: '#245BFF',
    shadowOpacity: 0.35,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
} as const;

export type ShadowSet = { [K in keyof typeof shadow]: (typeof shadow)[K] | { shadowColor: string; shadowOpacity: number; shadowRadius: number; shadowOffset: { width: number; height: number }; elevation: number } };

/** Le rond des icônes, pris sur l'en-tête : `night` sur la nuit, `day` sur une page claire, `lit` sur une plaque bleue allumée. */
export const iconDisc = {
  night: { backgroundColor: 'rgba(30,44,92,0.55)', borderColor: 'rgba(170,205,255,0.24)' },
  day: { backgroundColor: '#141F4C', borderColor: 'rgba(120,150,235,0.55)' },
  lit: { backgroundColor: 'rgba(255,255,255,0.20)', borderColor: 'rgba(255,255,255,0.42)' },
  ink: '#FFFFFF',
  danger: '#FF9A93',
  done: '#8FF0CF',
} as const;

/** Un champ de verre posé sur la nuit : voile clair, arête haute lumineuse, lueur prise dans le bord bas. */
export const nightGlass = {
  backgroundColor: 'rgba(130,165,255,0.15)',
  boxShadow: 'inset 0px 1px 1px rgba(221,241,255,0.55), inset 0px -8px 14px -9px rgba(168,199,255,0.45)',
} as const;

/** Ombres en mode sombre : noires et plus marquées (sur un fond nuit, une ombre bleue ne se voit pas). */
export const darkShadow: ShadowSet = {
  sm: { ...shadow.sm, shadowColor: '#000000', shadowOpacity: 0.35 },
  md: { ...shadow.md, shadowColor: '#000000', shadowOpacity: 0.45 },
  glow: { ...shadow.glow, shadowColor: '#3D7BFF', shadowOpacity: 0.45 },
};

/**
 * Encres des tampons du passeport, au dos de la carte du Profil (fond nuit dans les deux thèmes) :
 * le vert du « fait », un bleu ciel et un blanc cassé, comme les encres variées d'une douane.
 */
export const stampInks = ['#7DE3B9', '#A9C1FF', '#EEF1FF'] as const;
/** Le passeport du profil : un objet de papier, le même en clair et en sombre. Papier, encres, cuir de la couverture. */
export const passportPaper = { paper: '#EDF2FC', ink: '#0F1B45', soft: '#50608A', line: '#B9C7E6', cover: '#16307F', coverLow: '#0B1A4C', accent: '#1D47D2', foil: '#FFDCC4', dash: '#8FA0C8', inks: ['#0B7F5E', '#1D47D2', '#A8481F'] } as const;

/** Mouvement — springs & durées partagés pour une sensation cohérente. */
export const motion = {
  spring: { damping: 18, stiffness: 220, mass: 0.9 },
  springSoft: { damping: 20, stiffness: 140 },
  springBouncy: { damping: 11, stiffness: 180 },
  /** Retour en place après un glissé du doigt (feuille relâchée) : ferme, sans dépassement visible. */
  springFirm: { damping: 32, stiffness: 320, mass: 1 },
  /** Lentille de la barre et objets aimantés : vifs, à peine élastiques (la matière se tend puis se pose). */
  springLiquid: { damping: 19, stiffness: 260, mass: 0.85 },
  /** Lumière qui rejoint le doigt ou revient au repos : lente, sans rebond. */
  springLight: { damping: 26, stiffness: 90, mass: 1 },
  /** Objets lourds (globe, logo de cristal). */
  springHeavy: { damping: 24, stiffness: 70, mass: 1.4 },
  fast: 160,
  base: 260,
  slow: 420,
  stagger: 60,
  /** Nombre maximal de crans d'une cascade d'entrée (au-delà, tout arrive au dernier cran). */
  staggerMax: 6,
  /**
   * Le geste signature (une carte devient une fiche) : ouverture sur la courbe des feuilles, fermeture un peu plus
   * courte (on rentre, on ne découvre plus), contenu qui arrive quand la fiche est presque posée.
   */
  morphOpen: 540,
  morphClose: 430,
  morphContentIn: 280,
  morphContentOut: 120,
} as const;

/** « 3D » : perspective et inclinaisons maximales (voir docs/DIRECTION.md §5). */
export const depth = {
  perspective: 900,
  /** Inclinaison max au repos / au toucher (degrés). */
  tilt: 6,
  /** Inclinaison max pendant une entrée (degrés). */
  tiltEntrance: 12,
  /** Décalage max entre deux couches en parallaxe (px). */
  parallax: 12,
} as const;

export const gradients = {
  hero: ['#0D1C5E', '#060C2C'] as const,
  heroGlow: ['rgba(36,91,255,0.55)', 'rgba(36,91,255,0)'] as const,
  electric: ['#4A79FF', '#245BFF'] as const,
  mentor: ['#2BC78F', '#169367'] as const,
  host: ['#F97A3A', '#D9480F'] as const,
  night: ['#040817', '#081240', '#0B2A8C'] as const,
  /** Couleur de Dalili IA (électrique → glacier), utilisée pour le bouton central et le chat. */
  ai: ['#0B3FD9', '#1787DC'] as const,
};

/** Dégradés en mode sombre : les hauts d'écran partent d'une teinte du rôle et se fondent dans le fond nuit. */
export const darkGradients = {
  ...gradients,
};

/** Couleurs de chaque rôle dans un thème donné. */
export const roleColorsFor = (c: Palette): Record<Role, { main: string; soft: string }> => ({
  student: { main: c.electric, soft: c.electricSoft },
  mentor: { main: c.mentor, soft: c.mentorSoft },
  host: { main: c.host, soft: c.hostSoft },
});

/**
 * Les matériaux (docs/AURORA.md). Le verre est réservé à ce qui FLOTTE au-dessus du contenu ; ce qui se LIT est opaque.
 * - `solid`   : lecture (listes, fiches, formulaires) ;
 * - `frosted` : surface fonctionnelle posée sur l'horizon, voile laiteux, sans flou à calculer ;
 * - `liquid`  : navigation et en-têtes, vrai flou du système ;
 * - `aurora`  : LA surface signature, une seule par écran : la nuit et son horizon pris dans le verre ;
 * - `electric`: LA prochaine action, une seule par écran : le bleu de l'action pris dans le verre ;
 * - `crystal` : objets précieux (lentille, sceaux) : bord épais, dispersion visible.
 */
export type Material = 'solid' | 'frosted' | 'liquid' | 'aurora' | 'electric' | 'crystal';
export const materials = {
  light: {
    veil: 'rgba(248,251,255,0.76)', veilOpaque: 'rgba(248,251,255,0.95)', frosted: 'rgba(255,255,255,0.72)',
    edge: 'rgba(255,255,255,0.95)', edgeLow: 'rgba(20,29,69,0.07)', blur: 44, rim: 0.95, shadow: '0px 14px 34px rgba(20,38,110,0.18), 0px 2px 6px rgba(20,38,110,0.08)',
  },
  dark: {
    veil: 'rgba(13,21,50,0.70)', veilOpaque: 'rgba(13,21,50,0.96)', frosted: 'rgba(30,44,92,0.55)',
    edge: 'rgba(170,205,255,0.24)', edgeLow: 'rgba(170,205,255,0.08)', blur: 40, rim: 0.6, shadow: '0px 16px 36px rgba(0,0,0,0.5), 0px 2px 6px rgba(0,0,0,0.3)',
  },
} as const;

/** La lumière de l'horizon : l'air (glacier) et l'aube (abricot), le seul accent chaud de la marque. */
/** Les boutons en relief : on voit qu'ils s'enfoncent. Dégradé (haut, bas), encre, et leur épaisseur (ombres). */
export const tactile = {
  pearl: { face: ['#FFFFFF', '#DDE6F6'], ink: '#0B47D9' },
  coral: { face: ['#FF9A90', '#E8505B'], ink: '#FFFFFF' },
  turquoise: { face: ['#45E3C2', '#12A081'], ink: '#FFFFFF' },
  electric: { face: ['#5C8CFF', '#0F4DEB'], ink: '#FFFFFF' },
} as const;
export type Tactile = keyof typeof tactile;
/** La nuit de l'étudiant : du bleu profond à l'électrique (choix du mentor, communauté). */
export const studentNight = ['#060B22', '#0A1A4A', '#123C9C', '#2E78D6'] as const;
/** La nuit de l'espace mentor : du bleu profond au turquoise. */
export const mentorNight = ['#060B22', '#0A1F47', '#0E4A5C', '#127568'] as const;
/** La nuit des urgences : la seule nuit rouge, réservée à l'écran SOS. */
export const sosNight = ['#14040C', '#3D0A1E', '#8A1733', '#C93350'] as const;

export const aurora = { glacier: '#A8C7FF', ice: '#DDF1FF', dawn: '#FFB48A', dawnSoft: '#FFDCC4', electric: '#245BFF', abyss: '#040817' } as const;

/**
 * Le ciel en haut des écrans clairs. Il ne dit que deux choses : ton rôle, et où en est ton jour (`dawn`, 0 → 1, suit le
 * parcours) : bleu profond au départ, puis de plus en plus clair et chaud. Seules les urgences ont le leur.
 */
export type Sky = Role | 'sos';
export const skies: Record<'light' | 'dark', Record<Sky, { from: readonly [string, string]; to: readonly [string, string] }>> = {
  light: {
    student: { from: ['#93AEFF', '#D9E3FF'], to: ['#C3D8FF', '#FFEFE4'] },
    mentor: { from: ['#8EDFC0', '#D5F3E7'], to: ['#8EDFC0', '#D5F3E7'] },
    host: { from: ['#FFC29E', '#FFE4D3'], to: ['#FFC29E', '#FFE4D3'] },
    sos: { from: ['#FFC9D2', '#FFE9ED'], to: ['#FFC9D2', '#FFE9ED'] },
  },
  dark: {
    student: { from: ['#0B1437', '#0A1029'], to: ['#1B2B69', '#16183A'] },
    mentor: { from: ['#0F3326', '#0A1A16'], to: ['#0F3326', '#0A1A16'] },
    host: { from: ['#3A2014', '#1A110C'], to: ['#3A2014', '#1A110C'] },
    sos: { from: ['#3B1622', '#1C0D14'], to: ['#3B1622', '#1C0D14'] },
  },
};
