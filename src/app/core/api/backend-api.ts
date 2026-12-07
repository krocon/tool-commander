import { ActivityEvent, AppInfo, AppSettings } from '../models/app.models';
import { UnlistenFn } from '../backend/events';

export abstract class BackendApi {
  abstract getAppInfo(): Promise<AppInfo>;
  abstract getSettings(): Promise<AppSettings>;
  abstract updateSettings(patch: AppSettings): Promise<AppSettings>;
  abstract listActivity(limit?: number, offset?: number): Promise<ActivityEvent[]>;
  abstract onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn>;
}
