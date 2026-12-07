export type ErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'PERMISSION_DENIED'
  | 'NETWORK_ERROR'
  | 'RATE_LIMITED'
  | 'CHECKSUM_MISMATCH'
  | 'ARCHIVE_ERROR'
  | 'INSTALL_FAILED'
  | 'ALREADY_RUNNING'
  | 'STORAGE_ERROR'
  | 'CANCELLED'
  | 'INTERNAL';

export interface AppErrorPayload {
  code: ErrorCode;
  message: string;
  details?: string;
}

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly details?: string;

  constructor(code: ErrorCode, message: string, details?: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }

  static fromUnknown(err: unknown): AppError {
    if (err instanceof AppError) {
      return err;
    }
    if (typeof err === 'object' && err !== null && 'code' in err && 'message' in err) {
      const payload = err as Partial<AppErrorPayload>;
      if (typeof payload.code === 'string' && typeof payload.message === 'string') {
        return new AppError(payload.code as ErrorCode, payload.message, payload.details);
      }
    }
    if (err instanceof Error) {
      return new AppError('INTERNAL', err.message);
    }
    return new AppError('INTERNAL', typeof err === 'string' ? err : 'Unbekannter Fehler');
  }
}
