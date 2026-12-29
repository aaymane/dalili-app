import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { WeeklySlot } from '@/lib/paris';
import { persistStorage } from '@/lib/storage';

import type { Booking, CommunityEvent, Group, LocalComment, Mentor, Post } from './types';

/**
 * « Base locale » : stocke les actions de l'utilisateur (rejoindre, poster, réserver…).
 * - Mode démo : c'est la seule source de vérité.
 * - Mode Supabase : sert de cache optimiste (l'UI réagit instantanément), la base reste la vérité.
 */
type LocalDb = {
  joinedGroups: string[];
  /** Mode démo : les groupes sur demande où ta demande attend, et les demandes auxquelles tu as répondu (mentor). */
  askedGroups: string[];
  answeredRequests: string[];
  createdGroups: Group[];
  posts: Post[];
  /** Mode démo : tes commentaires (avec Supabase, la base est la vérité). */
  comments: LocalComment[];
  likedPosts: string[];
  joinedEvents: string[];
  createdEvents: CommunityEvent[];
  bookings: Booking[];
  savedGuides: string[];
  readGuides: string[];
  /** Où tu t'es arrêté dans chaque guide (0 → 1). */
  readingAt: Record<string, number>;
  documents: Record<string, boolean>;
  aiHistory: { role: 'user' | 'assistant'; content: string }[];
  /** Mode démo : ta candidature mentor (documents envoyés, fiche envoyée, validée). */
  mentorApplication: { documents: string[]; sent: boolean; approved: boolean };
  /** Mode démo : ce que le mentor a modifié sur sa fiche publique. */
  mentorSheet: Partial<Mentor>;
  /** Mode démo : tes créneaux de mentor, et les rendez-vous que tu as notés. */
  mentorSlots: WeeklySlot[];
  reviewedBookings: string[];
  /** Mode démo : les photos de couverture déposées sur ce téléphone (id du groupe ou de l'événement → fichier). */
  covers: Record<string, string>;

  toggleGroup: (id: string) => void;
  toggleAsk: (id: string) => void;
  answerRequest: (id: string) => void;
  addGroup: (g: Group) => void;
  addPost: (p: Post) => void;
  /** Mode démo : modifier ou supprimer ce que tu as écrit, sur le téléphone. */
  editPost: (id: string, body: string) => void;
  removePost: (id: string) => void;
  addComment: (c: LocalComment) => void;
  editComment: (id: string, body: string) => void;
  removeComment: (id: string) => void;
  toggleLike: (id: string) => void;
  toggleEvent: (id: string) => void;
  addEvent: (e: CommunityEvent) => void;
  addBooking: (b: Booking) => void;
  cancelBooking: (id: string) => void;
  toggleSavedGuide: (id: string) => void;
  markGuideRead: (id: string) => void;
  setReadingAt: (id: string, part: number) => void;
  toggleDocument: (id: string) => void;
  setAiHistory: (h: LocalDb['aiHistory']) => void;
  setMentorApplication: (patch: Partial<LocalDb['mentorApplication']>) => void;
  setMentorSheet: (patch: Partial<Mentor>) => void;
  setMentorSlots: (slots: WeeklySlot[]) => void;
  markReviewed: (bookingId: string) => void;
  setCover: (id: string, uri: string) => void;
  reset: () => void;
};

const initial = {
  joinedGroups: [] as string[],
  askedGroups: [] as string[],
  answeredRequests: [] as string[],
  createdGroups: [] as Group[],
  posts: [] as Post[],
  comments: [] as LocalComment[],
  likedPosts: [] as string[],
  joinedEvents: [] as string[],
  createdEvents: [] as CommunityEvent[],
  bookings: [] as Booking[],
  savedGuides: [] as string[],
  readGuides: [] as string[],
  readingAt: {} as Record<string, number>,
  documents: {} as Record<string, boolean>,
  aiHistory: [] as LocalDb['aiHistory'],
  mentorApplication: { documents: [], sent: false, approved: false } as LocalDb['mentorApplication'],
  mentorSheet: {} as Partial<Mentor>,
  mentorSlots: [] as WeeklySlot[],
  reviewedBookings: [] as string[],
  covers: {} as Record<string, string>,
};

const toggleIn = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

export const useLocalDb = create<LocalDb>()(
  persist(
    (set) => ({
      ...initial,
      toggleGroup: (id) => set((s) => ({ joinedGroups: toggleIn(s.joinedGroups, id) })),
      toggleAsk: (id) => set((s) => ({ askedGroups: toggleIn(s.askedGroups, id) })),
      answerRequest: (id) => set((s) => ({ answeredRequests: [...new Set([...s.answeredRequests, id])] })),
      addGroup: (g) => set((s) => ({ createdGroups: [g, ...s.createdGroups], joinedGroups: [...s.joinedGroups, g.id] })),
      addPost: (p) => set((s) => ({ posts: [p, ...s.posts] })),
      editPost: (id, body) => set((s) => ({ posts: s.posts.map((p) => (p.id === id ? { ...p, body, editedAt: new Date().toISOString() } : p)) })),
      removePost: (id) => set((s) => ({ posts: s.posts.filter((p) => p.id !== id), comments: s.comments.filter((c) => c.postId !== id) })),
      addComment: (c) => set((s) => ({ comments: [...s.comments, c] })),
      editComment: (id, body) => set((s) => ({ comments: s.comments.map((c) => (c.id === id ? { ...c, body, editedAt: new Date().toISOString() } : c)) })),
      removeComment: (id) => set((s) => ({ comments: s.comments.filter((c) => c.id !== id) })),
      toggleLike: (id) => set((s) => ({ likedPosts: toggleIn(s.likedPosts, id) })),
      toggleEvent: (id) => set((s) => ({ joinedEvents: toggleIn(s.joinedEvents, id) })),
      addEvent: (e) => set((s) => ({ createdEvents: [e, ...s.createdEvents], joinedEvents: [...s.joinedEvents, e.id] })),
      addBooking: (b) => set((s) => ({ bookings: [b, ...s.bookings] })),
      cancelBooking: (id) =>
        set((s) => ({ bookings: s.bookings.map((b) => (b.id === id ? { ...b, status: 'cancelled' } : b)) })),
      toggleSavedGuide: (id) => set((s) => ({ savedGuides: toggleIn(s.savedGuides, id) })),
      markGuideRead: (id) => set((s) => ({ readGuides: s.readGuides.includes(id) ? s.readGuides : [...s.readGuides, id] })),
      setReadingAt: (id, part) => set((s) => ({ readingAt: { ...s.readingAt, [id]: part } })),
      toggleDocument: (id) => set((s) => ({ documents: { ...s.documents, [id]: !s.documents[id] } })),
      setAiHistory: (h) => set({ aiHistory: h.slice(-40) }),
      setMentorApplication: (patch) => set((s) => ({ mentorApplication: { ...s.mentorApplication, ...patch } })),
      setMentorSheet: (patch) => set((s) => ({ mentorSheet: { ...s.mentorSheet, ...patch } })),
      setMentorSlots: (slots) => set({ mentorSlots: slots }),
      markReviewed: (id) => set((s) => ({ reviewedBookings: [...new Set([...s.reviewedBookings, id])] })),
      setCover: (id, uri) => set((s) => ({ covers: { ...s.covers, [id]: uri } })),
      reset: () => set(initial),
    }),
    { name: 'dalili.localdb', storage: persistStorage, version: 1 },
  ),
);
