import type { JourneyItem } from '@/features/journey/store';

/** Entre ces deux parts, un guide est « commencé » : avant, tu l'as à peine ouvert ; après, il est lu. */
const STARTED = 0.06;
const FINISHED = 0.92;

export const isStarted = (part: number | undefined): part is number => part !== undefined && part > STARTED && part < FINISHED;

/** Les minutes qui restent, à partir de la part déjà lue. */
export const minutesLeft = (minutes: number, part = 0) => Math.max(1, Math.round(minutes * (1 - part)));

export type Reads = {
  /** Les guides de l'étape du jour, dans l'ordre du site. */
  now: string[];
  /** Ceux des étapes suivantes, pas encore lus. */
  next: string[];
  /** Ceux des étapes déjà faites : ils passent en dernier. */
  past: Set<string>;
};

/** Range les guides selon le parcours : l'étape du jour, la suite, puis ce qui est derrière toi. */
export function readsFor(items: JourneyItem[], read: string[], max = 4): Reads {
  const official = items.filter((i) => i.kind === 'official');
  const current = official.find((i) => i.current);
  const now = current ? [...new Set(current.step.guides)] : [];
  const todo = official.filter((i) => !i.done && !i.current).flatMap((i) => i.step.guides);
  const next = [...new Set(todo)].filter((s) => !now.includes(s) && !read.includes(s)).slice(0, max);
  const useful = new Set([...now, ...todo]);
  const past = new Set(official.filter((i) => i.done).flatMap((i) => i.step.guides).filter((s) => !useful.has(s)));
  return { now, next, past };
}
