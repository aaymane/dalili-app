import { useEffect } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/storage';

import { fetchNotebook, saveNotebook } from './api';
import { emptyNotebook, mergeNotebooks, type Notebook } from './model';

type State = Notebook & {
  /** Changé sur ce téléphone, pas encore enregistré en ligne. */
  dirty: boolean;
  setNote: (student: string, text: string) => void;
  addTask: (text: string, student?: string) => void;
  toggleTask: (id: string) => void;
  removeTask: (id: string) => void;
  addReply: (text: string) => void;
  removeReply: (id: string) => void;
  reset: () => void;
};

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** Le carnet du mentor. Il marche sans réseau : le téléphone d'abord, la copie en ligne ensuite. */
export const useNotebook = create<State>()(
  persist(
    (set) => ({
      ...emptyNotebook,
      dirty: false,
      setNote: (student, text) => set((s) => ({ notes: { ...s.notes, [student]: text }, dirty: true })),
      addTask: (text, student) => set((s) => (text.trim() ? { tasks: [{ id: newId(), text: text.trim(), done: false, student }, ...s.tasks], dirty: true } : s)),
      toggleTask: (id) => set((s) => ({ tasks: s.tasks.map((x) => (x.id === id ? { ...x, done: !x.done } : x)), dirty: true })),
      removeTask: (id) => set((s) => ({ tasks: s.tasks.filter((x) => x.id !== id), dirty: true })),
      addReply: (text) => set((s) => (text.trim() ? { replies: [{ id: newId(), text: text.trim() }, ...s.replies], dirty: true } : s)),
      removeReply: (id) => set((s) => ({ replies: s.replies.filter((x) => x.id !== id), dirty: true })),
      reset: () => set({ ...emptyNotebook, dirty: false }),
    }),
    { name: 'dalili.notebook', storage: persistStorage, version: 1 },
  ),
);

const content = ({ notes, tasks, replies }: State): Notebook => ({ notes, tasks, replies });

async function push() {
  const sent = content(useNotebook.getState());
  await saveNotebook(sent);
  // Une frappe pendant l'envoi : ce qui a changé depuis repartira au prochain enregistrement.
  const now = useNotebook.getState();
  if (now.notes === sent.notes && now.tasks === sent.tasks && now.replies === sent.replies) useNotebook.setState({ dirty: false });
}

/** Relit le carnet en ligne ; ce qui a été écrit ici sans réseau est gardé, puis renvoyé. */
async function pull() {
  const server = await fetchNotebook();
  const local = useNotebook.getState();
  if (server) useNotebook.setState(local.dirty ? mergeNotebooks(server.data, content(local)) : server.data);
  if (useNotebook.getState().dirty) await push();
}

/** À poser sur les écrans du carnet : relecture à l'arrivée, enregistrement 1,2 s après la dernière frappe. */
export function useNotebookSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    void pull().catch(() => {});
    const stop = useNotebook.subscribe((s, prev) => {
      if (!s.dirty || (s.notes === prev.notes && s.tasks === prev.tasks && s.replies === prev.replies)) return;
      clearTimeout(timer);
      timer = setTimeout(() => void push().catch(() => {}), 1200);
    });
    return () => {
      stop();
      clearTimeout(timer);
      // On quitte l'écran : ce qui attendait part tout de suite (raté : renvoyé à la prochaine ouverture).
      if (useNotebook.getState().dirty) void push().catch(() => {});
    };
  }, []);
}
