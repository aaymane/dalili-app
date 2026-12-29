/**
 * Couche d'accès aux données — UNIQUE point de contact avec Supabase pour les écrans.
 * Chaque fonction : Supabase si configuré, sinon données de démo.
 * Les écrans utilisent les hooks de `hooks.ts`, jamais `supabase` directement.
 */
import { supabase } from '@/lib/supabase';

import { coverOf } from './cover';
import { demoEvents, demoGroups, demoMentors, demoPosts } from './demo';
import { useLocalDb } from './local-db';
import { avatarUrls, fileName, prepareJpeg, removeFiles, signedUrls, uploadFile, type Bucket } from './media';
import type { Booking, CommunityEvent, Group, GroupRequest, JoinRequestStatus, Mentor, Post } from './types';

/* ---------- Mappers (snake_case SQL → camelCase app) ---------- */

type Row = Record<string, any>;

export const toMentor = (r: Row): Mentor => ({
  id: r.id,
  firstName: r.first_name,
  lastName: r.last_name,
  headline: r.headline ?? '',
  study: r.study ?? '',
  city: r.city,
  origin: r.origin ?? '',
  rating: Number(r.rating ?? 5),
  sessions: r.sessions_count ?? 0,
  responseHours: r.response_hours ?? 24,
  quote: r.quote ?? '',
  specialties: r.specialties ?? [],
  languages: r.languages ?? ['fr'],
  journey: r.journey ?? [],
  reviews: r.reviews ?? [],
  availableThisWeek: r.available_this_week ?? true,
  avatarColor: r.avatar_color ?? '#5C86FF',
  userId: r.user_id ?? null,
});

const toGroup = (r: Row): Group => ({
  id: r.id,
  name: r.name,
  city: r.city,
  description: r.description ?? '',
  tags: r.tags ?? [],
  members: r.members_count ?? 0,
  privacy: r.privacy ?? 'public',
  cover: coverOf(r.cover_from, r.cover_to),
  emoji: r.emoji ?? '👋',
  coverPath: r.cover_path ?? null,
  createdBy: r.created_by ?? null,
});

const toEvent = (r: Row): CommunityEvent => ({
  id: r.id,
  groupId: r.group_id ?? undefined,
  title: r.title,
  city: r.city,
  place: r.place ?? '',
  address: r.address ?? '',
  startsAt: r.starts_at,
  description: r.description ?? '',
  capacity: r.capacity ?? 0,
  attendees: r.attendees_count ?? 0,
  price: r.price ?? 'free',
  link: r.link ?? undefined,
  cover: coverOf(r.cover_from, r.cover_to),
  emoji: r.emoji ?? '🎉',
  coverPath: r.cover_path ?? null,
  createdBy: r.created_by ?? null,
});

const toPost = (r: Row): Post => ({
  id: r.id,
  groupId: r.group_id,
  author: r.author_name ?? 'Membre',
  authorColor: r.author_color ?? '#5C86FF',
  createdAt: r.created_at,
  body: r.body,
  likes: r.likes_count ?? 0,
  comments: (r.comments ?? []).map((c: Row) => ({ author: c.author, body: c.body, isAuthor: c.isAuthor, avatarPath: c.avatar ?? null })),
  authorAvatarPath: r.author_avatar ?? null,
  imagePath: r.image_path ?? null,
  mine: !!r.is_mine,
  editedAt: r.edited_at ?? null,
});

/** Les liens temporaires des photos d'une liste (couvertures, photos des publications). */
async function withUrls<T>(items: T[], bucket: Bucket, path: (x: T) => string | null | undefined, set: (x: T, url: string | null) => T): Promise<T[]> {
  const paths = items.map(path).filter((p): p is string => !!p);
  const urls = await signedUrls(bucket, paths);
  return items.map((x) => {
    const p = path(x);
    return p ? set(x, urls[p] ?? null) : x;
  });
}

/* ---------- Lectures ---------- */

export async function fetchMentors(): Promise<Mentor[]> {
  if (!supabase) return demoMentors;
  // Profils de test sans session (captures) : la base refuserait, on montre les mentors d'exemple.
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return demoMentors;
  // Ta propre fiche n'apparaît pas parmi les mentors qu'on te propose (on ne se réserve pas soi-même).
  const { data, error } = await supabase
    .from('mentors')
    .select('*')
    .eq('is_active', true)
    .or(`user_id.is.null,user_id.neq.${s.session.user.id}`)
    .order('rating', { ascending: false });
  if (error) throw error;
  const mentors = (data ?? []).map(toMentor);
  // Les visages : les mentors, et les étudiants qui ont laissé un avis. La base ne donne que les chemins qu'on a le
  // droit de voir (photos_visibles, photos_avis) ; l'app en fait des liens, en une seule demande.
  const ids = mentors.map((m) => m.userId).filter((id): id is string => !!id);
  const reviewIds = mentors.flatMap((m) => m.reviews.map((r) => r.id)).filter((id): id is string => !!id);
  const [mentorFaces, reviewFaces] = await Promise.all([
    ids.length ? supabase.rpc('avatars_of', { p_users: ids }) : Promise.resolve({ data: [] }),
    reviewIds.length ? supabase.rpc('review_avatars', { p_reviews: reviewIds }) : Promise.resolve({ data: [] }),
  ]);
  const mentorPath = new Map<string, string>(((mentorFaces.data ?? []) as Row[]).map((f) => [f.user_id, f.avatar_path]));
  const reviewPath = new Map<string, string>(((reviewFaces.data ?? []) as Row[]).map((f) => [f.review_id, f.avatar_path]));
  const urls = await avatarUrls([...mentorPath.values(), ...reviewPath.values()]);
  const face = (path?: string | null) => ({ avatarPath: path ?? null, avatarUrl: path ? (urls[path] ?? null) : null });
  return mentors.map((m) => ({
    ...m,
    ...face(m.userId ? mentorPath.get(m.userId) : null),
    reviews: m.reviews.map((r) => ({ ...r, ...face(r.id ? reviewPath.get(r.id) : null) })),
  }));
}

/** Profils de test sans session (captures) : la base refuserait, on montre les données d'exemple. */
async function noSession() {
  const { data } = await supabase!.auth.getSession();
  return !data.session;
}

export async function fetchGroups(): Promise<Group[]> {
  if (!supabase || (await noSession())) return demoGroups;
  const { data, error } = await supabase.from('groups').select('*').order('members_count', { ascending: false });
  if (error) throw error;
  return withUrls((data ?? []).map(toGroup), 'covers', (g) => g.coverPath, (g, coverUrl) => ({ ...g, coverUrl }));
}

export async function fetchEvents(): Promise<CommunityEvent[]> {
  if (!supabase || (await noSession())) return demoEvents;
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .gte('starts_at', new Date().toISOString())
    .order('starts_at');
  if (error) throw error;
  return withUrls((data ?? []).map(toEvent), 'covers', (e) => e.coverPath, (e, coverUrl) => ({ ...e, coverUrl }));
}

export async function fetchPosts(groupId: string): Promise<Post[]> {
  const uid = supabase ? (await supabase.auth.getSession()).data.session?.user.id : undefined;
  if (!supabase || !uid) return demoPosts.filter((p) => p.groupId === groupId);
  const [posts, likes] = await Promise.all([
    supabase.from('posts_with_author').select('*').eq('group_id', groupId).order('created_at', { ascending: false }),
    // Les publications de ce groupe que tu aimes, en une seule lecture.
    supabase.from('post_likes').select('post_id, posts!inner(group_id)').eq('user_id', uid).eq('posts.group_id', groupId),
  ]);
  if (posts.error) throw posts.error;
  if (likes.error) throw likes.error;
  const liked = new Set((likes.data ?? []).map((r) => r.post_id as string));
  const list = (posts.data ?? []).map((r) => ({ ...toPost(r), liked: liked.has(r.id) }));
  // Les visages : auteurs et commentaires, en une seule demande de liens.
  const faces = await avatarUrls(list.flatMap((p) => [p.authorAvatarPath, ...p.comments.map((c) => c.avatarPath)]));
  const face = (path?: string | null) => (path ? (faces[path] ?? null) : null);
  const withFaces = list.map((p) => ({
    ...p,
    authorAvatarUrl: face(p.authorAvatarPath),
    comments: p.comments.map((c) => ({ ...c, avatarUrl: face(c.avatarPath) })),
  }));
  return withUrls(withFaces, 'post-photos', (p) => p.imagePath, (p, imageUrl) => ({ ...p, imageUrl }));
}

/** Modifier ta publication (le texte seulement ; la photo reste). La base vérifie que c'est la tienne. */
export async function remoteEditPost(id: string, body: string) {
  if (!supabase) return;
  if (await noSession()) return;
  const { data, error } = await supabase.from('posts').update({ body }).eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('not-allowed');
}

/** Supprimer ta publication : ses commentaires et ses cœurs partent avec elle, sa photo aussi. */
export async function remoteDeletePost(id: string, imagePath?: string | null) {
  if (!supabase) return;
  if (await noSession()) return;
  const { data, error } = await supabase.from('posts').delete().eq('id', id).select('id');
  if (error) throw error;
  if (!data?.length) throw new Error('not-allowed');
  if (imagePath) await removeFiles('post-photos', [imagePath]).catch(() => {});
}

/** Aimer ou ne plus aimer une publication. Un refus de la base remonte : la carte remet l'état d'avant. */
export async function remoteSetLike(postId: string, like: boolean) {
  if (!supabase) return;
  const uid = (await supabase.auth.getSession()).data.session?.user.id;
  if (!uid) return;
  const { error } = like
    ? await supabase.from('post_likes').upsert({ post_id: postId, user_id: uid }, { ignoreDuplicates: true })
    : await supabase.from('post_likes').delete().match({ post_id: postId, user_id: uid });
  if (error) throw error;
}

/* ---------- Écritures (no-op en démo : la base locale suffit) ---------- */

/**
 * Les groupes dont tu es membre, d'après la base (la vérité, sur tous tes téléphones et après une reconnexion).
 * `null` en mode démo : l'app se fie alors à ce que tu as rejoint sur ce téléphone.
 */
export async function fetchMyGroupIds(): Promise<string[] | null> {
  if (!supabase) return null;
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return null;
  const { data, error } = await supabase.from('group_members').select('group_id').eq('user_id', s.session.user.id);
  if (error) throw error;
  return (data ?? []).map((r) => r.group_id as string);
}

/** Rejoindre ou quitter un groupe. Un refus de la base remonte : l'écran remet l'état d'avant et le dit. */
export async function remoteJoinGroup(groupId: string, join: boolean) {
  if (!supabase) return;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  const { error } = join
    ? await supabase.from('group_members').upsert({ group_id: groupId, user_id: u.user.id }, { ignoreDuplicates: true })
    : await supabase.from('group_members').delete().match({ group_id: groupId, user_id: u.user.id });
  if (error) throw error;
}

/** La table ou la fonction n'existe pas encore dans la base (migration `groupes_sur_demande` pas appliquée). */
const notDeployed = (e: { code?: string }) => ['42P01', '42883', 'PGRST202', 'PGRST205'].includes(e.code ?? '');

/**
 * Tes demandes pour entrer dans un groupe sur demande. `null` en mode démo (le téléphone s'en souvient).
 * `available: false` tant que la base ne sait pas protéger ces groupes : l'app ne propose alors pas d'en créer.
 */
export async function fetchMyJoinRequests(): Promise<{ available: boolean; status: Record<string, JoinRequestStatus> } | null> {
  if (!supabase || (await noSession())) return null;
  const { data, error } = await supabase.from('group_requests').select('group_id, status');
  if (error && notDeployed(error)) return { available: false, status: {} };
  if (error) throw error;
  return { available: true, status: Object.fromEntries((data ?? []).map((r) => [r.group_id, r.status])) };
}

/** Demander à entrer, ou retirer sa demande. Rend l'état de la demande (`null` : retirée, ou mode démo). */
export async function remoteAskToJoin(groupId: string, ask: boolean): Promise<JoinRequestStatus | null> {
  if (!supabase) return null;
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return null;
  if (!ask) {
    const { error } = await supabase.from('group_requests').delete().match({ group_id: groupId, user_id: s.session.user.id });
    if (error) throw error;
    return null;
  }
  const { data, error } = await supabase.rpc('ask_to_join', { p_group: groupId });
  if (error) throw error;
  return data as JoinRequestStatus;
}

/** Les demandes en attente sur les groupes que tu as créés. `null` en mode démo. */
export async function fetchGroupRequests(): Promise<GroupRequest[] | null> {
  if (!supabase || (await noSession())) return null;
  const { data, error } = await supabase.rpc('group_requests_to_answer');
  if (error && notDeployed(error)) return [];
  if (error) throw error;
  return ((data ?? []) as Row[]).map((r) => ({ id: r.id, groupId: r.group_id, name: r.name ?? '', country: r.country ?? null, city: r.city ?? null, createdAt: r.created_at }));
}

/** Accepter ou refuser. `false` : la demande n'est plus là (retirée entre-temps). */
export async function remoteAnswerRequest(id: string, accept: boolean): Promise<boolean> {
  if (!supabase || (await noSession())) return true;
  const { data, error } = await supabase.rpc('answer_group_request', { p_request: id, p_accept: accept });
  if (error) throw error;
  return data === true;
}

/**
 * Publier dans un groupe : du texte, une photo, ou les deux. La photo part d'abord (réduite, sans métadonnées)
 * dans le dossier du groupe et de l'auteur ; si la publication est refusée, elle est retirée.
 * `false` en mode démo : rien n'est parti, l'écran garde la publication sur le téléphone.
 */
export async function remoteCreatePost(groupId: string, body: string, photoUri?: string | null): Promise<boolean> {
  if (!supabase) return false;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return false;
  let image_path: string | null = null;
  if (photoUri) {
    image_path = `${groupId}/${u.user.id}/${fileName()}.jpg`;
    await uploadFile('post-photos', image_path, await prepareJpeg(photoUri), 'image/jpeg');
  }
  const { error } = await supabase.from('posts').insert({ group_id: groupId, author_id: u.user.id, body, image_path });
  if (error) {
    if (image_path) await removeFiles('post-photos', [image_path]);
    throw error;
  }
  return true;
}

/**
 * Photo de couverture d'un groupe ou d'un événement (seul son créateur peut, la base le vérifie). Elle remplace
 * l'ancienne, qui est retirée. En démo, elle reste sur le téléphone.
 */
export async function uploadCover(kind: 'groups' | 'events', id: string, photoUri: string) {
  const prepared = await prepareJpeg(photoUri);
  if (!supabase || (await noSession())) return useLocalDb.getState().setCover(id, prepared);
  const folder = `${kind}/${id}`;
  const path = `${folder}/${fileName()}.jpg`;
  await uploadFile('covers', path, prepared, 'image/jpeg');
  const { error } = await supabase.from(kind).update({ cover_path: path }).eq('id', id);
  if (error) {
    await removeFiles('covers', [path]);
    throw error;
  }
  const { data: files } = await supabase.storage.from('covers').list(folder);
  await removeFiles('covers', (files ?? []).map((f) => `${folder}/${f.name}`).filter((p) => p !== path));
}

export async function remoteJoinEvent(eventId: string, join: boolean) {
  if (!supabase) return;
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) return;
  if (join) await supabase.from('event_attendees').upsert({ event_id: eventId, user_id: u.user.id }, { ignoreDuplicates: true });
  else await supabase.from('event_attendees').delete().match({ event_id: eventId, user_id: u.user.id });
}

export async function remoteCreateGroup(g: Omit<Group, 'id' | 'members'>) {
  if (!supabase) return null;
  const { data: u } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('groups')
    .insert({
      name: g.name,
      city: g.city,
      description: g.description,
      tags: g.tags,
      privacy: g.privacy,
      cover_from: g.cover[0],
      cover_to: g.cover[1],
      emoji: g.emoji,
      created_by: u.user?.id,
    })
    .select()
    .single();
  if (error) throw error;
  return toGroup(data);
}

export async function remoteCreateEvent(e: Omit<CommunityEvent, 'id' | 'attendees'>) {
  if (!supabase) return null;
  const { data: u } = await supabase.auth.getUser();
  const { data, error } = await supabase
    .from('events')
    .insert({
      group_id: e.groupId,
      title: e.title,
      city: e.city,
      place: e.place,
      address: e.address,
      starts_at: e.startsAt,
      description: e.description,
      capacity: e.capacity,
      price: e.price,
      link: e.link,
      privacy: e.privacy ?? 'public',
      cover_from: e.cover[0],
      cover_to: e.cover[1],
      emoji: e.emoji,
      created_by: u.user?.id,
    })
    .select()
    .single();
  if (error) throw error;
  return toEvent(data);
}

const toBooking = (r: Row): Booking => ({ id: r.id, mentorId: r.mentor_id, startsAt: r.starts_at, topic: r.topic, status: r.status });

/**
 * Demande d'appel. Pas de statut envoyé : la base décide (« en attente » depuis la migration mentorat_reel,
 * le mentor accepte ou décline). Renvoie la réservation enregistrée, ou `null` en mode démo.
 */
export async function remoteCreateBooking(b: Omit<Booking, 'id' | 'status'>): Promise<Booking | null> {
  if (!supabase) return null;
  const { data: s } = await supabase.auth.getSession();
  const user = s.session?.user;
  if (!user) return null;
  const { data, error } = await supabase
    .from('bookings')
    .insert({ student_id: user.id, mentor_id: b.mentorId, starts_at: b.startsAt, topic: b.topic })
    .select('id, mentor_id, starts_at, topic, status')
    .single();
  if (error) throw error;
  return toBooking(data);
}

/** Tes demandes et rendez-vous, avec la réponse du mentor. `null` = mode démo (on lit le téléphone). */
export async function fetchMyBookings(): Promise<Booking[] | null> {
  if (!supabase) return null;
  const { data: s } = await supabase.auth.getSession();
  const user = s.session?.user;
  if (!user) return null;
  const { data, error } = await supabase
    .from('bookings')
    .select('id, mentor_id, starts_at, topic, status')
    .eq('student_id', user.id)
    .order('starts_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(toBooking);
}

/** Annuler sa demande ou son rendez-vous (la base n'autorise rien d'autre à l'étudiant). */
export async function remoteCancelBooking(id: string) {
  if (!supabase) return;
  const { data: s } = await supabase.auth.getSession();
  if (!s.session) return;
  const { error } = await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id);
  if (error) throw error;
}
