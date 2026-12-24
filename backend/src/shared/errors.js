/** Domain / application error with a stable machine-readable code. */
export class DomainError extends Error {
  constructor(code, message, { status = 422, details } = {}) {
    super(message ?? code);
    this.name = 'DomainError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}
export const notFound = (what = 'Resource') => new DomainError('NOT_FOUND', `${what} not found`, { status: 404 });
export const forbidden = (m = 'Forbidden') => new DomainError('FORBIDDEN', m, { status: 403 });
export const unauthorized = (m = 'Unauthorized') => new DomainError('UNAUTHORIZED', m, { status: 401 });
export const conflict = (code, m, details) => new DomainError(code, m, { status: 409, details });
