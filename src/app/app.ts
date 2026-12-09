import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ActionService } from './core/actions/action.service';
import { BackendApi } from './core/api/backend-api';
import { I18nService } from './core/i18n/i18n.service';
import { WindowMode } from './core/models/app.models';
import { SelfUpdateInfo } from './core/models/diagnostics.models';
import { SettingsStore } from './core/settings/settings.store';
import { ThemeService } from './core/theme/theme.service';
import { DownloadsStore } from './features/activity/downloads.store';
import { shouldShowSelfUpdateBanner } from './features/settings/diagnostics-logic';
import { DownloadQueueBarComponent } from './shared/download-queue-bar.component';
import { IconComponent } from './shared/icon.component';
import { StatusBarComponent } from './shared/status-bar.component';
import { ThemePickerComponent } from './shared/theme-picker/theme-picker.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    IconComponent,
    DownloadQueueBarComponent,
    StatusBarComponent,
    ThemePickerComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell" [class.mode-window]="isWindowMode()" [class.mode-popover]="!isWindowMode()">
      <header class="topbar">
        <div class="brand">
          <img src="icon.svg" alt="" width="20" height="20" class="brand-icon" />
          <span class="brand-name">Tool Commander</span>
        </div>

        <nav class="tabs" [attr.aria-label]="i18n.t('nav.mainAria')">
          <a routerLink="/tools" routerLinkActive="active" class="tab-link">
            <app-icon name="wrench" [size]="14" />
            <span>{{ i18n.t('nav.tools') }}</span>
          </a>
          <a routerLink="/projects" routerLinkActive="active" class="tab-link">
            <app-icon name="folder-git" [size]="14" />
            <span>{{ i18n.t('nav.projects') }}</span>
          </a>
          <a routerLink="/activity" routerLinkActive="active" class="tab-link">
            <app-icon name="activity" [size]="14" />
            <span>{{ i18n.t('nav.activity') }}</span>
          </a>
        </nav>

        <div class="topbar-actions">
          @if (!isWindowMode()) {
            <button
              type="button"
              class="icon-btn"
              [class.active]="popoverPinned()"
              [attr.aria-pressed]="popoverPinned()"
              [attr.aria-label]="
                popoverPinned() ? i18n.t('shell.unpinPopover') : i18n.t('shell.pinPopover')
              "
              (click)="togglePopoverPin()"
            >
              <app-icon [name]="popoverPinned() ? 'pin-off' : 'pin'" [size]="14" />
            </button>
          }

          <button
            type="button"
            class="icon-btn"
            [attr.aria-pressed]="isWindowMode()"
            [attr.aria-label]="
              isWindowMode() ? i18n.t('shell.switchToPopover') : i18n.t('shell.switchToWindow')
            "
            (click)="toggleWindowMode()"
          >
            <app-icon [name]="isWindowMode() ? 'minimize' : 'maximize'" [size]="14" />
          </button>

          <button
            type="button"
            class="icon-btn theme-trigger"
            [class.active]="theme.pickerOpen()"
            [attr.aria-label]="i18n.t('shell.chooseTheme', { name: theme.activeTheme().name })"
            [title]="theme.activeTheme().name"
            (click)="theme.openPicker()"
          >
            <app-icon name="palette" [size]="15" />
            <span class="theme-dot" aria-hidden="true"></span>
          </button>

          <a
            routerLink="/settings"
            routerLinkActive="active"
            class="icon-btn"
            [attr.aria-label]="i18n.t('nav.openSettings')"
          >
            <app-icon name="settings" [size]="15" />
          </a>
        </div>
      </header>

      @if (showSelfUpdateBanner() && selfUpdate(); as su) {
        <div class="self-update-bar" role="status">
          <span class="su-text">{{
            i18n.t('shell.selfUpdateAvailable', { version: su.latestVersion ?? '' })
          }}</span>
          <div class="self-update-actions">
            @if (su.assetDownloadUrl) {
              <button type="button" class="su-btn primary" (click)="downloadSelfUpdate()">
                {{ i18n.t('shell.download') }}
              </button>
            } @else if (su.releaseUrl) {
              <button type="button" class="su-btn primary" (click)="openSelfRelease(su.releaseUrl)">
                {{ i18n.t('shell.whatsNew') }}
              </button>
            }
            <button
              type="button"
              class="su-btn"
              [attr.aria-label]="i18n.t('shell.dismissUpdate')"
              (click)="dismissSelfUpdate(su.latestVersion!)"
            >
              ×
            </button>
          </div>
        </div>
      }

      <main class="content">
        <router-outlet />
      </main>
      <app-download-queue-bar />
      <app-status-bar />
      <app-theme-picker />
    </div>
  `,
  styles: [
    `
      .shell {
        display: flex;
        flex-direction: column;
        height: 100vh;
        height: 100dvh;
        background: var(--bg-app);
        color: var(--text-primary);
        overflow: hidden;
        container-type: inline-size;
        container-name: shell;
      }
      .topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 7px 12px;
        background: var(--bg-surface);
        border-bottom: 1px solid var(--border-subtle);
        flex-shrink: 0;
        transition:
          background-color var(--dur-base) var(--ease-out),
          border-color var(--dur-base) var(--ease-out);
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 7px;
        min-width: 0;
      }
      .brand-icon {
        border-radius: 5px;
        flex-shrink: 0;
      }
      .brand-name {
        font-weight: 600;
        font-size: 13px;
        letter-spacing: -0.01em;
        white-space: nowrap;
      }
      .tabs {
        display: flex;
        align-items: center;
        gap: 3px;
        min-width: 0;
      }
      .tab-link {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 10px;
        border-radius: var(--radius-sm);
        text-decoration: none;
        color: var(--text-secondary);
        font-weight: 500;
        min-block-size: 28px;
        white-space: nowrap;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .tab-link:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .tab-link.active {
        background: var(--accent-soft);
        color: var(--accent);
        font-weight: 600;
      }
      .topbar-actions {
        display: flex;
        align-items: center;
        gap: 3px;
        flex-shrink: 0;
      }
      .icon-btn {
        position: relative;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: var(--radius-sm);
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-secondary);
        text-decoration: none;
        cursor: pointer;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);

        @media (prefers-reduced-motion: no-preference) {
          transition:
            background-color var(--dur-fast) var(--ease-out),
            color var(--dur-fast) var(--ease-out),
            transform var(--dur-fast) var(--ease-out);
        }
      }
      .icon-btn:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .icon-btn:active {
        @media (prefers-reduced-motion: no-preference) {
          transform: scale(0.93);
        }
      }
      .icon-btn.active {
        background: var(--accent-soft);
        color: var(--accent);
      }
      .theme-dot {
        position: absolute;
        right: 3px;
        bottom: 3px;
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: var(--accent);
        border: 1.5px solid var(--bg-surface);
        forced-color-adjust: none;
      }
      .self-update-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 5px 12px;
        background: var(--accent-soft);
        border-bottom: 1px solid var(--border-subtle);
        font-size: 12px;
        flex-shrink: 0;
      }
      .su-text {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .self-update-actions {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-shrink: 0;
      }
      .su-btn {
        border: 1px solid var(--border-strong);
        background: var(--bg-surface);
        border-radius: var(--radius-sm);
        padding: 3px 8px;
        min-block-size: 24px;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
      }
      .su-btn.primary {
        background: var(--accent);
        color: var(--accent-fg);
        border-color: transparent;
        font-weight: 600;
      }
      .content {
        flex: 1;
        overflow-y: auto;
        min-height: 0;
      }

      @container shell (max-width: 560px) {
        .topbar {
          padding: 5px 8px;
          gap: 4px;
        }
        .brand-name {
          display: none;
        }
        .tabs {
          gap: 2px;
        }
        .tab-link {
          padding: 4px 7px;
          gap: 4px;
          font-size: 12px;
          min-block-size: 26px;
        }
        .topbar-actions {
          gap: 2px;
        }
        .icon-btn {
          width: 26px;
          height: 26px;
          min-block-size: 26px;
          min-inline-size: 26px;
        }
        .self-update-bar {
          padding: 4px 8px;
          font-size: 11.5px;
        }
      }

      @container shell (max-width: 400px) {
        .topbar {
          padding: 4px 6px;
          gap: 3px;
        }
        .tab-link {
          padding: 3px 6px;
          font-size: 11.5px;
        }
        .tab-link app-icon {
          display: none;
        }
      }
    `,
  ],
})
export class App implements OnInit {
  readonly settingsStore = inject(SettingsStore);
  readonly theme = inject(ThemeService);
  readonly i18n = inject(I18nService);
  private readonly downloadsStore = inject(DownloadsStore);
  private readonly api = inject(BackendApi);
  private readonly actions = inject(ActionService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly popoverPinned = signal(false);
  readonly selfUpdate = signal<SelfUpdateInfo | null>(null);
  readonly dismissedSelfUpdateVersion = signal<string | null>(null);
  readonly isWindowMode = computed(() => this.settingsStore.settings().windowMode === 'window');
  readonly showSelfUpdateBanner = computed(() =>
    shouldShowSelfUpdateBanner(this.selfUpdate(), this.dismissedSelfUpdateVersion()),
  );

  ngOnInit(): void {
    void this.settingsStore.init();
    void this.downloadsStore.init();
    void this.api
      .checkSelfUpdate()
      .then((info) => this.selfUpdate.set(info))
      .catch(() => {
        /* ignore offline check */
      });

    const cleanups = [
      this.actions.register('NAV_TOOLS', () => {
        void this.router.navigateByUrl('/tools');
      }),
      this.actions.register('NAV_PROJECTS', () => {
        void this.router.navigateByUrl('/projects');
      }),
      this.actions.register('NAV_ACTIVITY', () => {
        void this.router.navigateByUrl('/activity');
      }),
      this.actions.register('NAV_SETTINGS', () => {
        void this.router.navigateByUrl('/settings');
      }),
      this.actions.register('TOGGLE_THEME', () => this.theme.cycleTheme()),
      this.actions.register('OPEN_THEME_PICKER', () => this.theme.openPicker()),
      this.actions.register('TOGGLE_WINDOW_MODE', () => this.toggleWindowMode()),
      this.actions.register('HIDE_POPOVER', () => this.handleEscape()),
    ];
    this.destroyRef.onDestroy(() => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    });
  }

  async toggleWindowMode(): Promise<void> {
    const next: WindowMode = this.isWindowMode() ? 'popover' : 'window';
    await this.api.setWindowMode(next);
  }

  async togglePopoverPin(): Promise<void> {
    const next = !this.popoverPinned();
    const result = await this.api.setPopoverPinned(next);
    this.popoverPinned.set(result);
  }

  dismissSelfUpdate(version: string): void {
    this.dismissedSelfUpdateVersion.set(version);
  }

  async downloadSelfUpdate(): Promise<void> {
    await this.api.downloadSelfUpdate();
  }

  async openSelfRelease(url: string): Promise<void> {
    await this.api.openExternalUrl(url);
  }

  private async handleEscape(): Promise<void> {
    if (this.isWindowMode()) {
      return;
    }
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.value.length > 0) {
      return;
    }
    if (document.querySelector('dialog[open]')) {
      return;
    }
    await this.api.hideWindow();
  }
}
