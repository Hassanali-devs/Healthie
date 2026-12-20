import { getSupabase } from './supabase';

/** JSON headers, plus the signed-in person's session so the API knows who is asking and how much they've used. */
export async function apiHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  try {
    const supabase = getSupabase();
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    if (session?.access_token) headers.Authorization = `Bearer ${session.access_token}`;
  } catch {
    // Without a session the API decides: local testing allows it, the hosted API may not.
  }
  return headers;
}
