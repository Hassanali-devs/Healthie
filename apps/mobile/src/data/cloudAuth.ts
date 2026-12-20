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

/**
 * Deletes their account from the cloud; everything synced to it goes too, since each table cascades from the account.
 * A phone-only account has nothing there. A cloud account needs a live session, so it is never left behind
 * while the phone forgets it: on failure nothing is deleted and they can try again.
 */
export async function cloudDeleteAccount(
  db: Pick<SQLite.SQLiteDatabase, 'getFirstAsync'>,
  accountId: string,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const row = await db.getFirstAsync<{ password_hash: string }>('SELECT password_hash FROM users WHERE id = ?', accountId);
  if (row?.password_hash !== 'supabase') return { ok: true };
  const supabase = getSupabase();
  if (!supabase) return { ok: false, message: 'Connect to the internet and sign in again to delete your account.' };
  try {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id !== accountId) {
      return { ok: false, message: 'Sign in again to delete your account, so it’s removed from the cloud too.' };
    }
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return { ok: false, message: 'Couldn’t delete your account from the cloud. Check your connection and try again.' };
    // The account is gone, so this only clears the session kept on the phone.
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    return { ok: true };
  } catch {
    return { ok: false, message: 'Couldn’t delete your account from the cloud. Check your connection and try again.' };
  }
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
