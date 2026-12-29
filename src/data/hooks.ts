import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';

import {
  fetchEvents,
  fetchGroups,
  fetchMentors,
  fetchMyBookings,
  fetchGroupRequests,
  fetchMyGroupIds,
  fetchMyJoinRequests,
  remoteAnswerRequest,
  fetchPosts,
  remoteCancelBooking,
  remoteDeletePost,
  remoteEditPost,
  remoteSetLike,
} from './api';
import { fetchCore, fetchGuide, snapshot, snapshotGuide, type Core, type CoreKey } from './content';
import { toast } from '@/components/feedback/Toast';
import { useAuth } from '@/features/auth/store';
import { notifyServer } from '@/features/notifications/push';
import { t } from '@/i18n';

import { useLocalDb } from './local-db';
import { demoRequests } from './demo';
import type { Booking, CommunityEvent, Group, GroupRequest, Post } from './types';

const MY_BOOKINGS = ['bookings', 'mine'] as const;
/** Tes adhésions aux groupes (base), sous la clé des groupes : actualiser les groupes les relit aussi. */
export const MY_GROUPS = ['groups', 'mine'] as const;
/** Tes demandes d'entrée, et celles que tu dois lire (mentor). */
export const MY_REQUESTS = ['groups', 'my-requests'] as const;
const TO_ANSWER = ['groups', 'to-answer'] as const;

/**
 * Tes demandes et rendez-vous. Avec un compte : la base (la réponse du mentor est relue à chaque retour sur l'app, voir lib/query.ts).
 * En mode démo : ceux enregistrés sur le téléphone.
 */
export function useMyBookings(options?: { enabled?: boolean }) {
  const q = useQuery({ queryKey: MY_BOOKINGS, queryFn: fetchMyBookings, enabled: options?.enabled ?? true });
  const local = useLocalDb((s) => s.bookings);
  return { ...q, data: q.data ?? local };
}

/** Annuler une demande ou un rendez-vous : disparaît tout de suite, revient si l'annulation échoue. */
export function useCancelBooking() {
  const qc = useQueryClient();
  const cancelLocal = useLocalDb((s) => s.cancelBooking);
  return useMutation({
    mutationFn: async (id: string) => {
      await remoteCancelBooking(id);
      void notifyServer('booking_cancelled', id);
    },
    onMutate: (id: string) => {
      cancelLocal(id);
      const before = qc.getQueryData<Booking[] | null>(MY_BOOKINGS);
      if (before) qc.setQueryData<Booking[]>(MY_BOOKINGS, before.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b)));
      return { before };
    },
    onError: (_e, _id, ctx) => qc.setQueryData(MY_BOOKINGS, ctx?.before),
    onSettled: () => qc.invalidateQueries({ queryKey: MY_BOOKINGS }),
  });
}

export function useMentors() {
  return useQuery({ queryKey: ['mentors'], queryFn: fetchMentors });
}

export function useMentor(id?: string) {
  const q = useMentors();
  return { ...q, data: q.data?.find((m) => m.id === id) };
}

/** Groupes (base + créés localement) avec l'état « membre », et « à toi » (tu l'as créé : tu changes sa photo). */
export function useGroups() {
  const q = useQuery({ queryKey: ['groups', 'list'], queryFn: fetchGroups });
  // Membre ou non : la base le dit (avec un compte) ; en démo, ce qui a été rejoint sur ce téléphone.
  const mine = useQuery({ queryKey: MY_GROUPS, queryFn: fetchMyGroupIds });
  const requests = useQuery({ queryKey: MY_REQUESTS, queryFn: fetchMyJoinRequests });
  const created = useLocalDb((s) => s.createdGroups);
  const joined = useLocalDb((s) => s.joinedGroups);
  const asked = useLocalDb((s) => s.askedGroups);
  const covers = useLocalDb((s) => s.covers);
  const uid = useAuth((s) => s.user?.id);
  const data = useMemo(() => {
    // Un groupe créé en ligne revient aussi du serveur : on garde la version du serveur, une seule fois.
    const remote = q.data ?? [];
    const all = [...created.filter((c) => !remote.some((r) => r.id === c.id)), ...remote];
    const demo = !Array.isArray(mine.data);
    const memberOf = demo ? joined : (mine.data as string[]);
    const mineToo = (g: Group) => created.some((c) => c.id === g.id) || (!!uid && g.createdBy === uid);
    return all.map((g) => ({
      ...g,
      // Sur demande : il faut l'accord du mentor. Son créateur, lui, entre toujours.
      onRequest: g.privacy === 'private' && !mineToo(g) && requests.data?.available !== false,
      request: (requests.data ? requests.data.status[g.id] : asked.includes(g.id) ? 'pending' : undefined) ?? null,
      coverUrl: (covers[g.id] as string | undefined) ?? g.coverUrl ?? null,
      isMine: mineToo(g),
      isMember: memberOf.includes(g.id),
      // Avec un compte, le nombre de membres vient de la base (déjà à jour) ; en démo, on ajoute le tien.
      members: g.members + (demo && joined.includes(g.id) && !created.some((c) => c.id === g.id) ? 1 : 0),
    }));
  }, [q.data, mine.data, requests.data, created, joined, asked, covers, uid]);
  return { ...q, data };
}

/** Peut-on créer un groupe sur demande ? Seulement si la base sait le protéger (toujours vrai en démo). */
export function useOnRequestReady() {
  const { data } = useQuery({ queryKey: MY_REQUESTS, queryFn: fetchMyJoinRequests });
  return data === null || data?.available === true;
}

/** Les demandes à lire sur tes groupes, la plus ancienne d'abord. En démo : deux exemples sur ton groupe sur demande. */
export function useGroupRequests(groupId?: string) {
  const q = useQuery({ queryKey: TO_ANSWER, queryFn: fetchGroupRequests });
  const created = useLocalDb((s) => s.createdGroups);
  const answered = useLocalDb((s) => s.answeredRequests);
  return useMemo(() => {
    const all = q.data === null ? demoRequests(created.filter((g) => g.privacy === 'private').map((g) => g.id)).filter((r) => !answered.includes(r.id)) : (q.data ?? []);
    return groupId ? all.filter((r) => r.groupId === groupId) : all;
  }, [q.data, created, answered, groupId]);
}

/** Répondre à une demande : elle part tout de suite de la liste, et revient si la base refuse. */
export function useAnswerRequest() {
  const qc = useQueryClient();
  const answerLocal = useLocalDb((s) => s.answerRequest);
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => remoteAnswerRequest(id, accept),
    onMutate: ({ id }) => {
      const before = qc.getQueryData<GroupRequest[] | null>(TO_ANSWER);
      if (before) qc.setQueryData<GroupRequest[]>(TO_ANSWER, before.filter((r) => r.id !== id));
      else answerLocal(id);
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(TO_ANSWER, ctx.before);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['groups'] }),
  });
}

export function useGroup(id?: string) {
  const q = useGroups();
  return { ...q, data: q.data.find((g) => g.id === id) };
}

/** Un événement est assorti au groupe qui l'organise : ses couleurs, ou celles de sa photo. Sans groupe, il garde les siennes. */
const hostLook = (g: { cover: CommunityEvent['cover']; coverUrl?: string | null; coverPath?: string | null } | undefined, own: CommunityEvent['cover']) => ({ cover: g?.cover ?? own, hostUrl: g?.coverUrl ?? null, hostPath: g?.coverPath ?? null });

export function useEvents() {
  const q = useQuery({ queryKey: ['events'], queryFn: fetchEvents });
  const { data: groups } = useGroups();
  const created = useLocalDb((s) => s.createdEvents);
  const joined = useLocalDb((s) => s.joinedEvents);
  const covers = useLocalDb((s) => s.covers);
  const uid = useAuth((s) => s.user?.id);
  const data = useMemo(() => {
    const remote = q.data ?? [];
    const all = [...created.filter((c) => !remote.some((r) => r.id === c.id)), ...remote].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    return all.map((e) => ({
      ...e,
      ...hostLook(groups.find((g) => g.id === e.groupId), e.cover),
      coverUrl: (covers[e.id] as string | undefined) ?? e.coverUrl ?? null,
      isMine: created.some((c) => c.id === e.id) || (!!uid && e.createdBy === uid),
      isGoing: joined.includes(e.id),
      attendees: e.attendees + (joined.includes(e.id) && !created.some((c) => c.id === e.id) ? 1 : 0),
    }));
  }, [q.data, groups, created, joined, covers, uid]);
  return { ...q, data };
}

export function useEvent(id?: string) {
  const q = useEvents();
  return { ...q, data: q.data.find((e) => e.id === id) };
}

const postsKey = (groupId?: string) => ['posts', groupId] as const;

export function usePosts(groupId?: string) {
  const q = useQuery({ queryKey: postsKey(groupId), queryFn: () => fetchPosts(groupId!), enabled: !!groupId });
  const local = useLocalDb((s) => s.posts);
  const liked = useLocalDb((s) => s.likedPosts);
  const localComments = useLocalDb((s) => s.comments);
  const data = useMemo(() => {
    const all = [...local.filter((p) => p.groupId === groupId), ...(q.data ?? [])];
    return all.map((p) => {
      // Avec un compte, la base dit qui aime et combien ; en démo, le téléphone ajoute ton cœur au compteur.
      const online = p.liked !== undefined;
      const isLiked = online ? !!p.liked : liked.includes(p.id);
      return {
        ...p,
        // Écrite sur ce téléphone (mode démo) : elle est à toi.
        mine: p.mine ?? local.some((l) => l.id === p.id),
        comments: [
          ...p.comments,
          ...localComments.filter((c) => c.postId === p.id).map((c): Post['comments'][number] => ({ author: c.author, body: c.body, isAuthor: false })),
        ],
        online,
        liked: isLiked,
        likes: online ? p.likes : p.likes + (isLiked ? 1 : 0),
      };
    });
  }, [q.data, local, liked, localComments, groupId]);
  return { ...q, data };
}

/**
 * Le cœur d'une publication : il change tout de suite, la base suit (un geste à la fois par groupe, pour qu'un
 * double tap ne s'emmêle pas). Si la base refuse, il revient comme avant. L'auteur est prévenu d'un nouveau cœur.
 */
export function useToggleLike(groupId: string) {
  const qc = useQueryClient();
  const toggleLocal = useLocalDb((s) => s.toggleLike);
  const flip = (id: string, like: boolean) =>
    qc.setQueryData<Post[]>(postsKey(groupId), (list) =>
      list?.map((p) => (p.id === id && p.liked !== like ? { ...p, liked: like, likes: Math.max(0, p.likes + (like ? 1 : -1)) } : p)),
    );
  const m = useMutation({
    scope: { id: `likes-${groupId}` },
    mutationFn: ({ id, like }: { id: string; like: boolean }) => remoteSetLike(id, like),
    onMutate: ({ id, like }) => flip(id, like),
    onSuccess: (_d, { id, like }) => {
      if (like) void notifyServer('post_liked', id);
    },
    onError: (_e, { id, like }) => {
      flip(id, !like);
      toast(t('community.post.likeFailed'), 'info');
    },
  });
  return (p: { id: string; liked: boolean; online: boolean }) => (p.online ? m.mutate({ id: p.id, like: !p.liked }) : toggleLocal(p.id));
}

/**
 * Modifier ou supprimer ta publication : le fil change tout de suite, et revient comme avant si la base refuse.
 * En mode démo, seulement les publications écrites sur ce téléphone.
 */
export function useEditPost(groupId: string) {
  const qc = useQueryClient();
  const editLocal = useLocalDb((s) => s.editPost);
  return useMutation({
    mutationFn: async ({ id, body }: { id: string; body: string }) => {
      if (useLocalDb.getState().posts.some((p) => p.id === id)) return editLocal(id, body);
      await remoteEditPost(id, body);
    },
    onMutate: ({ id, body }) => {
      const before = qc.getQueryData<Post[]>(postsKey(groupId));
      qc.setQueryData<Post[]>(postsKey(groupId), (list) => list?.map((p) => (p.id === id ? { ...p, body, editedAt: new Date().toISOString() } : p)));
      return { before };
    },
    onError: (_e, _v, ctx) => qc.setQueryData(postsKey(groupId), ctx?.before),
  });
}

export function useDeletePost(groupId: string) {
  const qc = useQueryClient();
  const removeLocal = useLocalDb((s) => s.removePost);
  return useMutation({
    mutationFn: async (p: { id: string; imagePath?: string | null }) => {
      if (useLocalDb.getState().posts.some((x) => x.id === p.id)) return removeLocal(p.id);
      await remoteDeletePost(p.id, p.imagePath);
    },
    onMutate: (p) => {
      const before = qc.getQueryData<Post[]>(postsKey(groupId));
      qc.setQueryData<Post[]>(postsKey(groupId), (list) => list?.filter((x) => x.id !== p.id));
      return { before };
    },
    onError: (_e, _p, ctx) => qc.setQueryData(postsKey(groupId), ctx?.before),
  });
}

export type GroupWithState = ReturnType<typeof useGroups>['data'][number];
export type EventWithState = ReturnType<typeof useEvents>['data'][number];
export type PostWithState = ReturnType<typeof usePosts>['data'][number];

// ───────────── Contenu dalili.study (guides, parcours, chiffres…) ─────────────

const DAY = 86_400_000;
const snapshotAt = new Date(snapshot.snapshotAt).getTime();

/**
 * Une partie du contenu du site. Jamais vide : l'instantané embarqué sert de valeur
 * initiale, puis la version en ligne la remplace (rafraîchie au plus une fois par jour).
 */
export function useContent<K extends CoreKey>(key: K) {
  const q = useQuery<Core[K]>({
    queryKey: ['content', key],
    queryFn: () => fetchCore(key),
    initialData: snapshot[key],
    initialDataUpdatedAt: snapshotAt,
    staleTime: DAY,
    gcTime: 30 * DAY,
  });
  return { ...q, data: q.data ?? snapshot[key] };
}

/** Un guide complet. Hors ligne : version embarquée ; `isFallback` signale qu'elle peut dater. */
export function useGuide(slug?: string) {
  const q = useQuery({
    queryKey: ['content', 'guide', slug],
    queryFn: () => fetchGuide(slug!),
    enabled: !!slug,
    staleTime: DAY,
    gcTime: 30 * DAY,
  });
  const fallback = slug && !q.data ? snapshotGuide(slug) : undefined;
  return { ...q, data: q.data ?? fallback, isFallback: !q.data && !!fallback };
}
