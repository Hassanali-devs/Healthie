import { beforeEach, describe, expect, it, vi } from 'vitest';
import { cloudDeleteAccount } from './cloudAuth';

const supabase = vi.hoisted(() => ({
  auth: { getSession: vi.fn(), signOut: vi.fn() },
  rpc: vi.fn(),
}));

vi.mock('./supabase', () => ({ getSupabase: () => supabase, isSupabaseConfigured: () => true }));
vi.mock('./db', () => ({ ensureCloudLocalUser: vi.fn() }));
vi.mock('./cloudSync', () => ({ pullCloudState: vi.fn() }));


function phoneWith(passwordHash: string | null) {
  return { getFirstAsync: vi.fn(async () => (passwordHash ? { password_hash: passwordHash } : null)) } as never;
}

function signedInAs(id: string | null) {
  supabase.auth.getSession.mockResolvedValue({ data: { session: id ? { user: { id } } : null } });
}

beforeEach(() => {
  vi.clearAllMocks();
  supabase.auth.signOut.mockResolvedValue({ error: null });
  supabase.rpc.mockResolvedValue({ error: null });
});

describe('deleting an account', () => {
  it('leaves a phone-only account to the phone', async () => {
    expect(await cloudDeleteAccount(phoneWith('local-hash'), 'person-1')).toEqual({ ok: true });
    expect(supabase.rpc).not.toHaveBeenCalled();
  });

  it('deletes a cloud account in the cloud before the phone forgets it', async () => {
    signedInAs('person-1');
    expect(await cloudDeleteAccount(phoneWith('supabase'), 'person-1')).toEqual({ ok: true });
    expect(supabase.rpc).toHaveBeenCalledWith('delete_my_account');
    expect(supabase.auth.signOut).toHaveBeenCalledWith({ scope: 'local' });
  });

  it('keeps everything when the cloud delete fails, so they can try again', async () => {
    signedInAs('person-1');
    supabase.rpc.mockResolvedValue({ error: { message: 'offline' } });
    const result = await cloudDeleteAccount(phoneWith('supabase'), 'person-1');
    expect(result).toMatchObject({ ok: false, message: expect.stringMatching(/try again/) });
    expect(supabase.auth.signOut).not.toHaveBeenCalled();
  });

  it('asks them to sign in again rather than leave the cloud account behind', async () => {
    signedInAs(null);
    const result = await cloudDeleteAccount(phoneWith('supabase'), 'person-1');
    expect(result).toMatchObject({ ok: false, message: expect.stringMatching(/Sign in again/) });
    expect(supabase.rpc).not.toHaveBeenCalled();
  });
});
