/**
 * Signaler ou bloquer une personne : dans le mentorat (un étudiant et son mentor, dans un sens ou dans l'autre) et dans
 * la communauté (l'auteur d'une publication ou d'un commentaire). La base retrouve elle-même la personne et vérifie le
 * lien (supabase/migrations/20261028120000_signalements_mentorat.sql, 20261028150000_blocages_mentorat.sql,
 * 20261201180000_signaler_bloquer_communaute.sql). Seuls les fondateurs lisent les signalements ; personne ne lit les
 * blocages. Un blocage vaut partout. Sans Supabase ou sans session (mode démo) : rien n'est envoyé.
 */
import { supabase } from '@/lib/supabase';

/** `contenu` (choquant, haineux ou sexuel) ne sert qu'aux publications et aux commentaires. */
export type ReportReason = 'contenu' | 'harcelement' | 'argent' | 'donnees' | 'faux_profil' | 'autre';

type TargetKey = 'mentorId' | 'bookingId' | 'postId' | 'commentId';
type Only<K extends TargetKey> = { [P in K]: string } & { [P in Exclude<TargetKey, K>]?: undefined };

/**
 * D'où on signale ou bloque. Mentorat : la fiche d'un mentor (`mentorId`) ou une demande entre vous deux (`bookingId`).
 * Communauté : une publication (`postId`) ou un commentaire (`commentId`), dont on vise l'auteur.
 */
export type ReportTarget = Only<'mentorId'> | Only<'bookingId'> | Only<'postId'> | Only<'commentId'>;

/** La cible est un contenu de la communauté (publication ou commentaire). */
export const isContent = (target: ReportTarget) => !!(target.postId || target.commentId);

/** `already` : ton signalement précédent sur cette personne est encore entre les mains de l'équipe. */
export type ReportResult = 'sent' | 'already' | 'demo';

/** Refus de la base (trop de signalements aujourd'hui, personne qu'on ne peut pas bloquer…) : l'écran l'explique dans la langue en cours. */
export class SafetyRefused extends Error {
  constructor(readonly kind: 'tooMany' | 'cantBlock' | 'other') {
    super(kind);
  }
}

// La base répond en français : on reconnaît le motif à son début.
const refusedKind = (message: string) => (message.startsWith('Tu as déjà envoyé beaucoup') ? 'tooMany' : message.startsWith('Cette personne ne peut pas') ? 'cantBlock' : 'other');

const refused = (error: { code?: string; message: string }) => (error.code === '23514' ? new SafetyRefused(refusedKind(error.message)) : error);

async function online() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session ? supabase : null;
}

export async function sendReport(target: ReportTarget, reason: ReportReason, comment: string): Promise<ReportResult> {
  const db = await online();
  if (!db) return 'demo';
  if (isContent(target)) {
    const { data, error } = await db.rpc('report_content', {
      p_reason: reason,
      p_comment: comment.trim() || null,
      p_post_id: target.postId ?? null,
      p_comment_id: target.commentId ?? null,
    });
    if (error) throw refused(error);
    return data === 'already' ? 'already' : 'sent';
  }
  const { data, error } = await db.rpc('report_user', {
    p_reason: reason,
    p_comment: comment.trim() || null,
    p_mentor_id: target.mentorId ?? null,
    p_booking_id: target.bookingId ?? null,
  });
  if (error) throw refused(error);
  return data === 'already' ? 'already' : 'sent';
}

/**
 * Bloquer : vous ne vous voyez plus (fiche, demandes, publications, commentaires), plus aucune demande ne passe,
 * celles en cours sont annulées.
 */
export async function blockUser(target: ReportTarget): Promise<'blocked' | 'demo'> {
  const db = await online();
  if (!db) return 'demo';
  const { error } = isContent(target)
    ? await db.rpc('block_author', { p_post_id: target.postId ?? null, p_comment_id: target.commentId ?? null })
    : await db.rpc('block_user', { p_mentor_id: target.mentorId ?? null, p_booking_id: target.bookingId ?? null });
  if (error) throw refused(error);
  return 'blocked';
}

/** « Prénom N. » de la personne, ou null si elle n'a pas de prénom. */
export type Block = { id: string; name: string | null; isMentor: boolean; createdAt: string };

export async function fetchMyBlocks(): Promise<Block[]> {
  const db = await online();
  if (!db) return [];
  const { data, error } = await db.rpc('my_blocks');
  if (error) throw error;
  return (data ?? []).map((b: Record<string, any>) => ({ id: b.id, name: b.name, isMentor: !!b.is_mentor, createdAt: b.created_at }));
}

export async function unblockUser(id: string) {
  const db = await online();
  if (!db) return;
  const { error } = await db.rpc('unblock_user', { p_id: id });
  if (error) throw error;
}
