import { listen } from '@tauri-apps/api/event';

import { isTauriRuntime } from './call';

export type UnlistenFn = () => void;

export async function listenBackend<T>(
  eventName: string,
  handler: (payload: T) => void,
): Promise<UnlistenFn> {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  const unlisten = await listen<T>(eventName, (event) => {
    handler(event.payload);
  });
  return () => {
    unlisten();
  };
}
