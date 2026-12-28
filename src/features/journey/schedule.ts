import { addDays, DAY_MS, startOfDay } from '@/lib/date';

type Dated = { id: string; offsetDays: number };

/** Le premier rattrapage arrive deux jours après le départ, puis un tous les quatre jours. */
const FIRST = 2;
const RHYTHM = 4;

/**
 * La date conseillée de chaque étape. Le plan compte à rebours depuis l'arrivée ; mais personne ne commence en retard :
 * une étape dont la date idéale était déjà passée le jour où l'étudiant a commencé est replacée juste après ce jour, dans
 * l'ordre, sans jamais dépasser la première étape encore à l'heure. Si l'étudiant la laisse filer ensuite, elle devient
 * vraiment en retard.
 *
 * `settled` : les étapes déjà faites quand le plan a commencé ; elles ne prennent la place de personne. Celles cochées
 * ensuite gardent la leur : cocher une étape ne déplace jamais les autres.
 */
export function planDates(steps: Dated[], arrival: Date, startedAt: Date, settled: ReadonlySet<string> = new Set()): Map<string, Date> {
  const start = startOfDay(startedAt);
  const ideal = [...steps].sort((a, b) => a.offsetDays - b.offsetDays).map((s) => ({ id: s.id, date: addDays(arrival, s.offsetDays) }));
  const missed = ideal.filter((s) => s.date < start && !settled.has(s.id));
  const next = ideal.find((s) => s.date >= start);
  // Les jours libres avant la première étape à l'heure : le rattrapage se serre s'il le faut.
  const room = next ? Math.round((startOfDay(next.date).getTime() - start.getTime()) / DAY_MS) : Infinity;
  const wanted = FIRST + RHYTHM * (missed.length - 1);
  const squeeze = Math.min(1, room / Math.max(1, wanted));
  const out = new Map(ideal.map((s) => [s.id, s.date]));
  missed.forEach((s, i) => out.set(s.id, addDays(start, Math.round((FIRST + RHYTHM * i) * squeeze))));
  return out;
}
