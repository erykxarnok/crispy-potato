/** Thrown by repositories when input fails domain validation. */
export class ValidationError<E extends Record<string, string | undefined>> extends Error {
  readonly errors: E;
  constructor(errors: E) {
    super(Object.values(errors).filter(Boolean)[0] ?? 'Invalid input');
    this.name = 'ValidationError';
    this.errors = errors;
  }
}

export class NotFoundError extends Error {
  constructor(entity: string, id: string) {
    super(`${entity} ${id} was not found`);
    this.name = 'NotFoundError';
  }
}
