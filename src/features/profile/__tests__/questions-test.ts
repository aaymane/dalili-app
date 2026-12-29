import { hasPlace, HOME_CITIES, MAIN_COUNTRIES, questionsFor } from '../questions';
import { effectiveArrival } from '../store';
import { countries, emptyProfile } from '../types';

describe('questions du départ', () => {
  it('pose tout à celui qui part', () => {
    expect(questionsFor({ situation: 'abroad', campusStatus: 'accepted' })).toEqual(['country', 'hometown', 'level', 'campus', 'city', 'date', 'housing', 'concerns', 'reminders']);
  });

  it('ne demande ni ville, ni date, ni logement à celui qui attend ses réponses', () => {
    (['not_started', 'in_progress'] as const).forEach((campusStatus) => {
      expect(questionsFor({ situation: 'abroad', campusStatus })).toEqual(['country', 'hometown', 'level', 'campus', 'concerns', 'reminders']);
      expect(hasPlace({ situation: 'abroad', campusStatus })).toBe(false);
    });
  });

  it('ne parle plus de Campus France à celui qui est arrivé, et ne redemande pas sa ville', () => {
    expect(questionsFor({ situation: 'in_france', campusStatus: null })).not.toContain('campus');
    expect(questionsFor({ situation: 'in_france', campusStatus: null }, true)).not.toContain('city');
  });

  it('propose la ville par défaut de chaque pays principal', () => {
    MAIN_COUNTRIES.forEach((id) => expect(HOME_CITIES[id]).toContain(countries.find((c) => c.id === id)!.city));
  });
});

describe('date d’arrivée supposée', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date(2026, 11, 29) }));
  afterEach(() => jest.useRealTimers());

  it('la prochaine rentrée pour celui qui part, la dernière pour celui qui est déjà là', () => {
    expect(effectiveArrival({ ...emptyProfile, situation: 'abroad' }).getFullYear()).toBe(2027);
    expect(effectiveArrival({ ...emptyProfile, situation: 'in_france' }).getFullYear()).toBe(2026);
  });
});
