// Turns any failure into a sentence a person can act on. Unknown errors never show raw details.

const byCode: Record<string, string> = {
  invalid_credentials: 'That email and password do not match.',
  email_not_confirmed: 'Confirm your email address first.',
  user_already_exists: 'An account with this email already exists. Sign in instead.',
  email_exists: 'An account with this email already exists. Sign in instead.',
  otp_expired: 'That code is wrong or has expired. Request a new one.',
  weak_password: 'Choose a stronger password.',
  same_password: 'Choose a password you have not used here before.',
  over_email_send_rate_limit: 'Too many emails were requested. Wait a few minutes and try again.',
  over_request_rate_limit: 'Too many attempts. Wait a few minutes and try again.',
  signup_disabled: 'New accounts are closed at the moment.',
};

function field(error: unknown, name: 'code' | 'message'): string {
  const value = error && typeof error === 'object' && name in error ? (error as Record<string, unknown>)[name] : undefined;
  return typeof value === 'string' ? value : '';
}

export function errorMessage(error: unknown): string {
  const code = field(error, 'code');
  const message = field(error, 'message');
  if (byCode[code]) return byCode[code];
  // Raised by our own database functions, written for people to read.
  if (['P0001', '42501', 'P0002'].includes(code) && !/permission denied|row-level security/.test(message)) return `${message}.`;
  if (/network|fetch|timed? ?out|load failed/i.test(message)) return 'No connection. Check your internet and try again.';
  return 'Something went wrong. Please try again.';
}
