import { invoke } from '@tauri-apps/api/core';

import { AppError } from '../errors/app-error';

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function callBackend<T>(command: string, args?: Record<string, unknown>): Promise<T> {
  if (!isTauriRuntime()) {
    throw new AppError(
      'INTERNAL',
      `Tauri-Backend ist nicht verfügbar (Command "${command}" erfordert die Desktop-App).`,
    );
  }
  try {
    return await invoke<T>(command, args);
  } catch (err: unknown) {
    throw AppError.fromUnknown(err);
  }
}
