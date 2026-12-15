import { NotFoundError, ValidationError } from '@/data/errors';
import { showMessage } from '@/lib/confirm';

/** A short, user-facing explanation for a failed database action. */
export function actionErrorMessage(error: unknown): string {
  if (error instanceof ValidationError) return error.message;
  if (error instanceof NotFoundError) return 'It may have been deleted already. Nothing was changed.';
  return 'Your change was not saved. Please try again.';
}

/** Logs a failed action and tells the user, with `title` such as "Could not delete task". */
export function reportActionError(title: string, error: unknown): void {
  console.warn(title, error);
  showMessage(title, actionErrorMessage(error));
}

/**
 * Runs a database action from a screen. On failure the user is told and the promise resolves to
 * `false` (it never rejects), so callers can skip follow-up steps such as closing a modal.
 */
export async function attempt(title: string, action: () => Promise<unknown>): Promise<boolean> {
  try {
    await action();
    return true;
  } catch (error) {
    reportActionError(title, error);
    return false;
  }
}
