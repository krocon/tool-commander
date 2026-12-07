import { Injectable } from '@angular/core';

import { callBackend } from '../backend/call';
import { listenBackend, UnlistenFn } from '../backend/events';
import { ActivityEvent, AppInfo, AppSettings } from '../models/app.models';
import { BackendApi } from './backend-api';

@Injectable()
export class TauriBackendApi extends BackendApi {
  override getAppInfo(): Promise<AppInfo> {
    return callBackend<AppInfo>('app_info');
  }

  override getSettings(): Promise<AppSettings> {
    return callBackend<AppSettings>('settings_get');
  }

  override updateSettings(patch: AppSettings): Promise<AppSettings> {
    return callBackend<AppSettings>('settings_update', { patch });
  }

  override listActivity(limit = 100, offset = 0): Promise<ActivityEvent[]> {
    return callBackend<ActivityEvent[]>('activity_list', { limit, offset });
  }

  override onSettingsChanged(handler: (settings: AppSettings) => void): Promise<UnlistenFn> {
    return listenBackend<AppSettings>('settings://changed', handler);
  }
}
