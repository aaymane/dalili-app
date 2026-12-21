import type { MentorRequest } from '../api';
import { appointmentState } from '../appointments';

/** Une chose à faire, écrite par le mentor ; `student` : pour qui (clé de l'étudiant), sinon pour lui. */
export type Task = { id: string; text: string; done: boolean; student?: string };
export type Reply = { id: string; text: string };
/** Le carnet : ce que le mentor écrit pour lui seul. */
export type Notebook = { notes: Record<string, string>; tasks: Task[]; replies: Reply[] };
export const emptyNotebook: Notebook = { notes: {}, tasks: [], replies: [] };

/** Limites douces : le carnet tient largement sous la limite de la base (200 Ko). */
export const NOTE_MAX = 2000;
export const TASK_MAX = 140;
export const REPLY_MAX = 600;

/** Ce qui vient de la base, sans jamais faire confiance à sa forme. */
export function toNotebook(raw: unknown): Notebook {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<Notebook>;
  return {
    notes: d.notes && typeof d.notes === 'object' && !Array.isArray(d.notes) ? d.notes : {},
    tasks: Array.isArray(d.tasks) ? d.tasks.filter((x) => x?.id && typeof x.text === 'string') : [],
    replies: Array.isArray(d.replies) ? d.replies.filter((x) => x?.id && typeof x.text === 'string') : [],
  };
}

/** Écrit ici sans réseau pendant que le carnet changeait ailleurs : on garde tout, ce téléphone gagne sur un même élément. */
export function mergeNotebooks(server: Notebook, local: Notebook): Notebook {
  const byId = <T extends { id: string }>(a: T[], b: T[]) => [...b, ...a.filter((x) => !b.some((y) => y.id === x.id))];
  return { notes: { ...server.notes, ...local.notes }, tasks: byId(server.tasks, local.tasks), replies: byId(server.replies, local.replies) };
}

/** Sans clé du serveur (mode démo) : le nom et la ville. */
export const nameKey = (r: Pick<MentorRequest, 'student' | 'city' | 'id'>) => (r.student ? `${r.student}|${r.city ?? ''}`.toLowerCase() : r.id);
export const keyOf = (r: MentorRequest) => r.studentKey ?? nameKey(r);
/** Ta note sur cet étudiant, même écrite avant que la base donne sa clé. */
export const noteFor = (notes: Notebook['notes'], r: MentorRequest) => notes[keyOf(r)] ?? notes[nameKey(r)] ?? '';

export type Student = {
  key: string;
  name: string | null;
  city: string | null;
  avatarUrl?: string | null;
  avatarPath?: string | null;
  /** Tous vos rendez-vous, du plus récent au plus ancien. */
  calls: MentorRequest[];
  next?: MentorRequest;
  last?: MentorRequest;
};

/** Les étudiants que tu accompagnes : ceux dont tu as accepté au moins un appel. Le prochain appel d'abord. */
export function studentsOf(requests: MentorRequest[], now = Date.now()): Student[] {
  const map = new Map<string, MentorRequest[]>();
  for (const r of requests) if (r.status === 'confirmed' || r.status === 'done') map.set(keyOf(r), [...(map.get(keyOf(r)) ?? []), r]);
  return [...map]
    .map(([key, list]) => {
      const calls = [...list].sort((a, b) => b.startsAt.localeCompare(a.startsAt));
      const state = (r: MentorRequest) => appointmentState(r, now);
      const face = calls[0];
      return {
        key,
        name: face.student,
        city: face.city,
        avatarUrl: face.studentAvatarUrl,
        avatarPath: face.studentAvatarPath,
        calls,
        next: [...calls].reverse().find((r) => state(r) === 'confirmed' || state(r) === 'live'),
        last: calls.find((r) => state(r) === 'done'),
      };
    })
    .sort((a, b) => (a.next?.startsAt ?? '9').localeCompare(b.next?.startsAt ?? '9') || (b.last?.startsAt ?? '').localeCompare(a.last?.startsAt ?? ''));
}

export type Nudge = { id: string; kind: 'answer' | 'prepare' | 'note' | 'slots'; request?: MentorRequest };
const HOUR = 3_600_000;

/** Ce que l'app propose, calculé depuis tes vraies demandes : répondre, préparer, noter, ouvrir des créneaux. */
export function nudgesOf(requests: MentorRequest[], notes: Notebook['notes'], slots: number | undefined, open: boolean, now = Date.now()): Nudge[] {
  const out: Nudge[] = [];
  const at = (r: MentorRequest) => new Date(r.startsAt).getTime();
  const noted = (r: MentorRequest) => !!noteFor(notes, r).trim();
  for (const r of [...requests].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    const state = appointmentState(r, now);
    if (state === 'pending') out.push({ id: `answer-${r.id}`, kind: 'answer', request: r });
    else if (state === 'confirmed' && at(r) - now < 72 * HOUR && !noted(r)) out.push({ id: `prepare-${r.id}`, kind: 'prepare', request: r });
    else if (state === 'done' && r.status !== 'cancelled' && now - at(r) < 7 * 24 * HOUR && !noted(r)) out.push({ id: `note-${r.id}`, kind: 'note', request: r });
  }
  if (open && slots === 0) out.push({ id: 'slots', kind: 'slots' });
  return out;
}
