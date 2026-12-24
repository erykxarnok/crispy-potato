export const PASSWORD_MIN_LENGTH = 10;

// Each returns a message to show, or null when the value is fine. The server checks again.

export function emailProblem(email: string): string | null {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : 'Enter a valid email address.';
}

export function passwordProblem(password: string, email = ''): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  if (new Set(password).size < 4) return 'Use a less repetitive password.';
  const name = email.trim().toLowerCase().split('@')[0] ?? '';
  if (name.length >= 4 && password.toLowerCase().includes(name)) return "Don't use your email address in your password.";
  return null;
}

export function codeProblem(code: string): string | null {
  return /^\d{6}$/.test(code.trim()) ? null : 'Enter the 6-digit code from the email.';
}

export function nameProblem(name: string): string | null {
  const length = name.trim().length;
  if (length === 0) return 'Enter the name you want us to use.';
  return length > 60 ? 'Use 60 characters or fewer.' : null;
}
