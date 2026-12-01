import { blockUser, fetchMyBlocks, isContent, sendReport, unblockUser } from '../api';

// Sans clés Supabase (tests) : signaler et bloquer ne partent nulle part, et le disent.
describe('signaler et bloquer en mode démo', () => {
  it('rien n’est envoyé, et l’app le sait', async () => {
    await expect(sendReport({ mentorId: 'm1' }, 'argent', 'test')).resolves.toBe('demo');
    await expect(blockUser({ bookingId: 'b1' })).resolves.toBe('demo');
  });

  it('dans la communauté aussi : une publication ou un commentaire', async () => {
    await expect(sendReport({ postId: 'p1' }, 'contenu', '')).resolves.toBe('demo');
    await expect(sendReport({ commentId: 'p1-c0' }, 'harcelement', 'insulte')).resolves.toBe('demo');
    await expect(blockUser({ commentId: 'p1-c0' })).resolves.toBe('demo');
  });

  it('reconnaît un contenu (motifs et textes propres à la communauté)', () => {
    expect(isContent({ postId: 'p1' })).toBe(true);
    expect(isContent({ commentId: 'c1' })).toBe(true);
    expect(isContent({ mentorId: 'm1' })).toBe(false);
    expect(isContent({ bookingId: 'b1' })).toBe(false);
  });

  it('pas de blocage enregistré, et débloquer ne fait rien', async () => {
    await expect(fetchMyBlocks()).resolves.toEqual([]);
    await expect(unblockUser('x')).resolves.toBeUndefined();
  });
});
