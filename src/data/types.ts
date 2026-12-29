export type Mentor = {
  id: string;
  firstName: string;
  lastName: string;
  headline: string; // « Ingénieur · Informatique »
  study: string; // « M2 · Informatique »
  city: string;
  origin: string; // « Casablanca »
  rating: number;
  sessions: number;
  responseHours: number;
  quote: string;
  specialties: string[];
  languages: ('ar' | 'fr' | 'en' | 'ber')[];
  journey: { year: string; title: string; detail: string }[];
  /** Les 5 derniers avis publiés. `id` : l'avis (jamais l'étudiant) ; la photo de l'auteur, si la base la donne. */
  reviews: { id?: string; author: string; text: string; rating: number; avatarPath?: string | null; avatarUrl?: string | null }[];
  availableThisWeek: boolean;
  avatarColor: string;
  /** Le compte du mentor (absent en démo), et sa photo de profil : chemin dans `avatars` et lien temporaire. */
  userId?: string | null;
  avatarPath?: string | null;
  avatarUrl?: string | null;
};

export type Booking = {
  id: string;
  mentorId: string;
  startsAt: string;
  topic: string;
  /** pending = demande envoyée, le mentor n'a pas encore répondu. cancelled = déclinée ou annulée. */
  status: 'pending' | 'confirmed' | 'cancelled' | 'done';
};

export type Group = {
  id: string;
  name: string;
  city: string;
  description: string;
  tags: string[];
  members: number;
  /** `private` = sur demande : l'étudiant demande, le mentor qui a créé le groupe accepte (la base le garantit). */
  privacy: 'public' | 'private';
  cover: readonly [string, string];
  emoji: string;
  /** Photo de couverture déposée par le créateur (chemin dans le bucket `covers`), et son lien temporaire. */
  coverPath?: string | null;
  coverUrl?: string | null;
  /** Le compte qui l'a créé : lui seul change la photo. */
  createdBy?: string | null;
};

/** Ta demande pour entrer dans un groupe sur demande. Acceptée, elle disparaît : tu es membre. */
export type JoinRequestStatus = 'pending' | 'refused';

/** Une demande à lire, côté mentor : juste de quoi décider. */
export type GroupRequest = { id: string; groupId: string; name: string; country: string | null; city: string | null; createdAt: string };

export type Post = {
  id: string;
  groupId: string;
  author: string;
  authorColor: string;
  createdAt: string;
  body: string;
  likes: number;
  /** Avec un compte : tu l'aimes (lu dans la base). Absent en mode démo : le téléphone s'en souvient. */
  liked?: boolean;
  /** C'est la tienne (tu peux la modifier ou la supprimer), et l'heure de sa dernière modification. */
  mine?: boolean;
  editedAt?: string | null;
  comments: { author: string; body: string; isAuthor?: boolean; avatarPath?: string | null; avatarUrl?: string | null }[];
  /** La photo de l'auteur, si tu la vois (même groupe) : chemin dans `avatars` et lien temporaire. */
  authorAvatarPath?: string | null;
  authorAvatarUrl?: string | null;
  /** Photo de la publication (bucket `post-photos`, lue par les membres) et son lien temporaire. */
  imagePath?: string | null;
  imageUrl?: string | null;
};

/** Un commentaire écrit sur ce téléphone en mode démo. */
export type LocalComment = { id: string; postId: string; author: string; body: string; createdAt: string; editedAt?: string | null };

export type CommunityEvent = {
  id: string;
  groupId?: string;
  title: string;
  city: string;
  place: string;
  address: string;
  startsAt: string;
  description: string;
  capacity: number;
  attendees: number;
  price: 'free' | 'paid';
  link?: string;
  /** `private` : réservé aux membres du groupe `groupId` (la base le garantit). Absent = tout le monde. */
  privacy?: 'public' | 'private';
  cover: readonly [string, string];
  emoji: string;
  coverPath?: string | null;
  coverUrl?: string | null;
  createdBy?: string | null;
};

export type Partner = { id: string; name: string; kind: 'school' | 'bank' | 'insurance'; tagline: string; color: string };
