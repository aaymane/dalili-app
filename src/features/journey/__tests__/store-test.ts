import { useJourneyStore } from '../store';

// Mode démo (pas de clés Supabase en test) : l'enregistrement en ligne ne fait rien, le téléphone garde tout.
describe('parcours', () => {
  beforeEach(() => useJourneyStore.getState().reset());

  it('coche et décoche une étape', () => {
    useJourneyStore.getState().toggle('cvec', true);
    expect(useJourneyStore.getState().overrides.cvec).toBe(true);
    useJourneyStore.getState().toggle('cvec', false);
    expect(useJourneyStore.getState().overrides.cvec).toBe(false);
  });

  it('date le tampon quand on coche, l’efface quand on décoche', () => {
    const avant = Date.now();
    useJourneyStore.getState().toggle('cvec', true);
    const at = useJourneyStore.getState().doneAt.cvec;
    expect(new Date(at).getTime()).toBeGreaterThanOrEqual(avant);
    useJourneyStore.getState().toggle('cvec', false);
    expect(useJourneyStore.getState().doneAt.cvec).toBeUndefined();
    const item = useJourneyStore.getState().addCustom('Acheter un adaptateur', '2026-11-10');
    useJourneyStore.getState().toggleCustom(item.id);
    expect(useJourneyStore.getState().doneAt[item.id]).toBeDefined();
    useJourneyStore.getState().toggleCustom(item.id);
    expect(useJourneyStore.getState().doneAt[item.id]).toBeUndefined();
  });

  it('retient les gestes cochés de chaque étape, et les oublie à la remise à zéro', () => {
    const s = useJourneyStore.getState();
    s.toggleTick('cvec', 0);
    s.toggleTick('cvec', 2);
    s.toggleTick('visa', 1);
    s.toggleTick('cvec', 0);
    expect(useJourneyStore.getState().ticks).toEqual({ cvec: [2], visa: [1] });
    s.reset();
    expect(useJourneyStore.getState().ticks).toEqual({});
  });

  it('cocher le visa ouvre le billet une seule fois', () => {
    const s = useJourneyStore.getState();
    s.toggle('visa', true);
    expect(useJourneyStore.getState().ticketPending).toBe(true);
    useJourneyStore.getState().markTicketSeen();
    useJourneyStore.getState().toggle('visa', false);
    useJourneyStore.getState().toggle('visa', true);
    expect(useJourneyStore.getState().ticketPending).toBe(false);
  });

  it('ajoute, coche et retire une tâche perso', () => {
    const item = useJourneyStore.getState().addCustom('  Ouvrir un compte  ', '2026-11-10');
    expect(item.title).toBe('Ouvrir un compte');
    useJourneyStore.getState().toggleCustom(item.id);
    expect(useJourneyStore.getState().custom[0].done).toBe(true);
    useJourneyStore.getState().removeCustom(item.id);
    expect(useJourneyStore.getState().custom).toHaveLength(0);
  });

  it('ne célèbre une phase qu’une fois', () => {
    useJourneyStore.getState().markCelebrated('before');
    useJourneyStore.getState().markCelebrated('before');
    expect(useJourneyStore.getState().celebrated).toEqual(['before']);
  });

  it('retient le dernier compte à rebours vu, oublié à la remise à zéro', () => {
    expect(useJourneyStore.getState().countdownSeen).toBeNull();
    useJourneyStore.getState().markCountdownSeen(13);
    useJourneyStore.getState().markCountdownSeen(12);
    expect(useJourneyStore.getState().countdownSeen).toBe(12);
    useJourneyStore.getState().reset();
    expect(useJourneyStore.getState().countdownSeen).toBeNull();
  });

  it('retient le jour J déjà fêté', () => {
    useJourneyStore.getState().markArrivalSeen('2026-12-14');
    expect(useJourneyStore.getState().arrivalSeen).toBe('2026-12-14');
    useJourneyStore.getState().reset();
    expect(useJourneyStore.getState().arrivalSeen).toBeNull();
  });
});
