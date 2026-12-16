import type * as SQLite from 'expo-sqlite';
import { ensureCloudLocalUser } from './db';
import { getSupabase, isSupabaseConfigured } from './supabase';
import { pullCloudState } from './cloudSync';

export type CloudAuthResult =
  | { ok: true; userId: string; email: string; verified: boolean; needsEmailConfirm: boolean }
  | { ok: false; message: string };

export function cloudAuthEnabled(): boolean {
  return isSupabaseConfigured();
}

export async function cloudSignUp(input: {
  db: SQLite.SQLiteDatabase;
  email: string;
  password: string;
}): Promise<CloudAuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Cloud auth is not configured.' };

  const email = input.email.trim().toLowerCase();
  try {
    const { data, error } = await supabase.auth.signUp({ email, password: input.password });
    if (error) return { ok: false, message: error.message };
    const user = data.user;
    if (!user) return { ok: false, message: 'Sign-up did not return a user.' };

    const verified = Boolean(user.email_confirmed_at) || Boolean(data.session);
    await ensureCloudLocalUser(input.db, {
      id: user.id,
      email: user.email ?? email,
      verified,
    });
    if (data.session) await pullCloudState(input.db, user.id);

    return {
      ok: true,
      userId: user.id,
      email: user.email ?? email,
      verified,
      needsEmailConfirm: !verified,
    };
  } catch (cause: unknown) {
    return { ok: false, message: cause instanceof Error ? cause.message : 'Sign-up failed.' };
  }
}

export async function cloudSignIn(input: {
  db: SQLite.SQLiteDatabase;
  email: string;
  password: string;
}): Promise<CloudAuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Cloud auth is not configured.' };

  const email = input.email.trim().toLowerCase();
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password: input.password });
    if (error) return { ok: false, message: error.message };
    const user = data.user;
    if (!user || !data.session) return { ok: false, message: 'Those credentials were not recognized.' };

    const verified = Boolean(user.email_confirmed_at);
    await ensureCloudLocalUser(input.db, {
      id: user.id,
      email: user.email ?? email,
      verified,
    });
    await pullCloudState(input.db, user.id);

    return {
      ok: true,
      userId: user.id,
      email: user.email ?? email,
      verified,
      needsEmailConfirm: !verified,
    };
  } catch (cause: unknown) {
    return { ok: false, message: cause instanceof Error ? cause.message : 'Sign-in failed.' };
  }
}

export async function cloudSignOut(): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function cloudRestoreSession(db: SQLite.SQLiteDatabase): Promise<string | null> {
  const supabase = getSupabase();
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const session = data.session;
  if (!session?.user) return null;
  const verified = Boolean(session.user.email_confirmed_at);
  await ensureCloudLocalUser(db, {
    id: session.user.id,
    email: session.user.email ?? '',
    verified,
  });
  await pullCloudState(db, session.user.id);
  return session.user.id;
}

export async function cloudRequestPasswordReset(email: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Cloud auth is not configured.' };
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}

export async function cloudVerifyEmailOtp(input: {
  db: SQLite.SQLiteDatabase;
  email: string;
  token: string;
}): Promise<CloudAuthResult> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Cloud auth is not configured.' };

  const email = input.email.trim().toLowerCase();
  const { data, error } = await supabase.auth.verifyOtp({
    email,
    token: input.token.trim(),
    type: 'signup',
  });
  if (error) return { ok: false, message: error.message };
  const user = data.user;
  if (!user) return { ok: false, message: 'That code is not valid.' };

  await ensureCloudLocalUser(input.db, {
    id: user.id,
    email: user.email ?? email,
    verified: true,
  });
  await pullCloudState(input.db, user.id);

  return {
    ok: true,
    userId: user.id,
    email: user.email ?? email,
    verified: true,
    needsEmailConfirm: false,
  };
}

export async function cloudResendSignup(email: string): Promise<{ ok: true } | { ok: false; message: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Cloud auth is not configured.' };
  const { error } = await supabase.auth.resend({ type: 'signup', email: email.trim().toLowerCase() });
  if (error) return { ok: false, message: error.message };
  return { ok: true };
}
