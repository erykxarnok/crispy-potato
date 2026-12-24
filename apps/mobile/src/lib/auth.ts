import { createTemporaryClient, supabase } from './supabase';

const clean = (email: string) => email.trim().toLowerCase();
function check(result: { error: unknown }) {
  if (result.error) throw result.error;
}

export const auth = {
  /** True when the account still needs its emailed code. */
  async signUp(name: string, email: string, password: string): Promise<boolean> {
    const result = await supabase.auth.signUp({ email: clean(email), password, options: { data: { display_name: name.trim() } } });
    check(result);
    return result.data.session === null;
  },
  async confirmEmail(email: string, code: string) {
    check(await supabase.auth.verifyOtp({ email: clean(email), token: code.trim(), type: 'signup' }));
  },
  async resendCode(email: string) {
    check(await supabase.auth.resend({ email: clean(email), type: 'signup' }));
  },
  async signIn(email: string, password: string) {
    check(await supabase.auth.signInWithPassword({ email: clean(email), password }));
  },
  async requestPasswordReset(email: string) {
    check(await supabase.auth.resetPasswordForEmail(clean(email)));
  },
  /** The code signs in a temporary client only, so the app opens after the new password is really set. */
  async resetPassword(email: string, code: string, password: string) {
    const temporary = createTemporaryClient();
    check(await temporary.auth.verifyOtp({ email: clean(email), token: code.trim(), type: 'recovery' }));
    check(await temporary.auth.updateUser({ password }));
    // Whoever knew the old password is signed out everywhere.
    await temporary.auth.signOut({ scope: 'global' });
    await auth.signIn(email, password);
  },
  async signOut() {
    // Always ends the session on this device, even offline.
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: 'local' });
  },
  async deleteAccount(email: string, password: string) {
    await auth.signIn(email, password);
    check(await supabase.rpc('delete_my_account'));
    await supabase.auth.signOut({ scope: 'local' });
  },
};
