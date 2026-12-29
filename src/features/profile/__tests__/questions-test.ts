import { useJourneyStore } from '@/features/journey/store';

import { hasPlace, HOME_CITIES, MAIN_COUNTRIES, questionsFor } from '../questions';
import { alignSteps } from '../campus-stage';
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

describe('stade du dossier', () => {
  const done = () => Object.entries(useJourneyStore.getState().overrides).filter(([, v]) => v).map(([k]) => k);

  it('« j’attends » coche le début du parcours, une correction le décoche, une acceptation le garde', () => {
    useJourneyStore.getState().reset();
    alignSteps('in_progress', 'waiting');
    expect(done()).toEqual(['tcf', 'ecole', 'documents']);
    expect(useJourneyStore.getState().ticks['campus-france']).toEqual([0, 1]);
    alignSteps('waiting', 'accepted');
    expect(done()).toHaveLength(3);
    alignSteps('waiting', 'in_progress');
    expect(done()).toEqual([]);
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
