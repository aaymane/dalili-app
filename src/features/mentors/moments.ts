import { toISODate } from '@/lib/date';
import { upcomingSlots, type WeeklySlot } from '@/lib/paris';

/** Les prochains moments libres d'un mentor, un par jour : trois jours différents aident plus que trois heures du même soir. */
export function nextMoments(slots: WeeklySlot[], busy: string[], now: Date, max = 3) {
  const taken = new Set(busy.map((b) => new Date(b).getTime()));
  const days = new Set<string>();
  return upcomingSlots(slots, 14, now)
    .filter((d) => {
      const day = toISODate(d);
      if (taken.has(d.getTime()) || days.has(day)) return false;
      days.add(day);
      return true;
    })
    .slice(0, max);
}
