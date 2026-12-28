import type { JourneyItem } from '@/features/journey/store';

const idOf = (i: JourneyItem) => (i.kind === 'official' ? i.step.id : i.custom.id);

export type Voyage = {
  /** Le voyage dans l'ordre : ce qui est fait (dans l'ordre où tu l'as fait), ta démarche du moment, puis la suite. */
  items: JourneyItem[];
  /** Où tu en es : l'indice de ta prochaine démarche. Quand tout est coché, la page juste après la dernière. */
  here: number;
  /** Pour chaque page, la part du vol déjà faite (0 = chez toi, 1 = arrivé) : elle suit les étapes d'avant le départ. */
  flight: number[];
  /** Pour chaque page, la part du parcours faite (0 → 1) : la hauteur du soleil. */
  light: number[];
};

/**
 * Le parcours raconté comme un seul voyage. `arrived` : la date d'arrivée est passée, l'avion est posé quoi qu'il
 * reste à cocher. L'indice d'une page est toujours « combien de choses sont faites avant elle ».
 */
export function voyageOf(all: JourneyItem[], currentId: string | null, doneAt: Record<string, string>, arrived: boolean): Voyage {
  const at = (i: JourneyItem) => doneAt[idOf(i)] ?? '';
  // `all` est déjà rangé par date : à date de coche égale (ou inconnue), cet ordre reste.
  const done = all.filter((i) => i.done).map((i, k) => ({ i, k })).sort((a, b) => at(a.i).localeCompare(at(b.i)) || a.k - b.k).map((x) => x.i);
  const todo = all.filter((i) => !i.done);
  const current = todo.find((i) => idOf(i) === currentId);
  const items = [...done, ...(current ? [current] : []), ...todo.filter((i) => i !== current)];
  const official = items.filter((i) => i.kind === 'official').length;
  const before = items.filter((i) => i.kind === 'official' && i.step.phase === 'before').length;
  const flight: number[] = [];
  const light: number[] = [];
  let b = 0;
  let o = 0;
  for (let i = 0; i <= items.length; i++) {
    flight.push(arrived || !before ? 1 : b / before);
    light.push(official ? o / official : 0);
    const item = items[i];
    if (item?.kind === 'official') {
      o += 1;
      if (item.step.phase === 'before') b += 1;
    }
  }
  return { items, here: done.length, flight, light };
}

/** Lit une suite de valeurs à une position entre deux pages : tout glisse avec le doigt, rien ne saute. */
export function along(values: number[], pos: number) {
  'worklet';
  const last = values.length - 1;
  if (last < 0) return 0;
  const p = Math.min(last, Math.max(0, pos));
  const i = Math.floor(p);
  return values[i] + ((values[Math.min(last, i + 1)] ?? values[i]) - values[i]) * (p - i);
}
