import { supabase } from '@/lib/supabase';

import { toNotebook, type Notebook } from './model';

async function uid() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

/** Le carnet enregistré en ligne. `null` : rien encore, ou mode démo (il reste sur le téléphone). */
export async function fetchNotebook(): Promise<{ data: Notebook; updatedAt: string } | null> {
  const id = await uid();
  if (!supabase || !id) return null;
  const { data, error } = await supabase.from('mentor_notebook').select('data, updated_at').eq('user_id', id).maybeSingle();
  if (error) throw error;
  return data ? { data: toNotebook(data.data), updatedAt: data.updated_at } : null;
}

/** Enregistre tout le carnet. Renvoie la date gardée par la base, ou `null` en mode démo. */
export async function saveNotebook(data: Notebook): Promise<string | null> {
  const id = await uid();
  if (!supabase || !id) return null;
  const updatedAt = new Date().toISOString();
  const { error } = await supabase.from('mentor_notebook').upsert({ user_id: id, data, updated_at: updatedAt });
  if (error) throw error;
  return updatedAt;
}
