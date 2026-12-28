import { router } from 'expo-router';

export const openMentor = (id: string) => router.push({ pathname: '/(app)/mentor/[id]', params: { id } });

/** Ouvre la demande d'appel, avec le moment et le sujet déjà choisis s'il y en a. */
export const bookMentor = (id: string, { at, topic }: { at?: Date; topic?: string } = {}) =>
  router.push({ pathname: '/(app)/mentor/reserver', params: { id, ...(topic ? { topic } : {}), ...(at ? { at: at.toISOString() } : {}) } });
