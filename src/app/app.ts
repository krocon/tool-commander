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
import { WindowMode } from './core/models/app.models';
import { SettingsStore } from './core/settings/settings.store';
import { ThemeService } from './core/theme/theme.service';
import { DownloadsStore } from './features/activity/downloads.store';
import { DownloadQueueBarComponent } from './shared/download-queue-bar.component';
import { IconComponent } from './shared/icon.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconComponent, DownloadQueueBarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="shell" [class.mode-window]="isWindowMode()" [class.mode-popover]="!isWindowMode()">
      <header class="topbar">
        <div class="brand">
          <img src="icon.svg" alt="" width="22" height="22" class="brand-icon" />
          <span class="brand-name">Tool Commander</span>
        </div>

        <nav class="tabs" aria-label="Hauptbereiche">
          <a routerLink="/tools" routerLinkActive="active" class="tab-link">
            <app-icon name="wrench" [size]="14" />
            <span>Tools</span>
          </a>
          <a routerLink="/projects" routerLinkActive="active" class="tab-link">
            <app-icon name="folder-git" [size]="14" />
            <span>Projekte</span>
          </a>
          <a routerLink="/activity" routerLinkActive="active" class="tab-link">
            <app-icon name="activity" [size]="14" />
            <span>Aktivität</span>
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
                popoverPinned() ? 'Popover lösen' : 'Popover im Vordergrund anheften'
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
              isWindowMode() ? 'In Popover-Modus wechseln' : 'In Vollfenster-Modus wechseln'
            "
            (click)="toggleWindowMode()"
          >
            <app-icon [name]="isWindowMode() ? 'minimize' : 'maximize'" [size]="14" />
          </button>

          <button
            type="button"
            class="icon-btn"
            [attr.aria-label]="
              theme.resolved() === 'dark' ? 'Helles Farbschema wählen' : 'Dunkles Farbschema wählen'
            "
            (click)="theme.cycleTheme()"
          >
            <app-icon [name]="theme.resolved() === 'dark' ? 'sun' : 'moon'" [size]="15" />
          </button>

          <a
            routerLink="/settings"
            routerLinkActive="active"
            class="icon-btn"
            aria-label="Einstellungen öffnen"
          >
            <app-icon name="settings" [size]="15" />
          </a>
        </div>
      </header>

      <main class="content">
        <router-outlet />
      </main>
      <app-download-queue-bar />
    </div>
  `,
  styles: [
    `
      .shell {
        display: flex;
        flex-direction: column;
        height: 100vh;
        background: var(--bg-app);
        color: var(--text-primary);
        overflow: hidden;
      }
      .topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 12px;
        background: var(--bg-surface);
        border-bottom: 1px solid var(--border-subtle);
        flex-shrink: 0;
      }
      .brand {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      .brand-icon {
        border-radius: 5px;
        flex-shrink: 0;
      }
      .brand-name {
        font-weight: 600;
        font-size: 13px;
        white-space: nowrap;
      }
      .tabs {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .tab-link {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 9px;
        border-radius: var(--radius-sm);
        text-decoration: none;
        color: var(--text-secondary);
        font-weight: 500;
        min-block-size: 28px;
      }
      .tab-link:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .tab-link.active {
        background: var(--accent-soft);
        color: var(--accent);
      }
      .topbar-actions {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        border-radius: var(--radius-sm);
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-secondary);
        text-decoration: none;
        cursor: pointer;
      }
      .icon-btn:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .icon-btn.active {
        background: var(--accent-soft);
        color: var(--accent);
      }
      .content {
        flex: 1;
        overflow-y: auto;
        min-height: 0;
      }
      @media (max-width: 520px) {
        .brand-name {
          display: none;
        }
      }
    `,
  ],
})
export class App implements OnInit {
  readonly settingsStore = inject(SettingsStore);
  readonly theme = inject(ThemeService);
  private readonly downloadsStore = inject(DownloadsStore);
  private readonly api = inject(BackendApi);
  private readonly actions = inject(ActionService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly popoverPinned = signal(false);
  readonly isWindowMode = computed(() => this.settingsStore.settings().windowMode === 'window');

  ngOnInit(): void {
    void this.settingsStore.init();
    void this.downloadsStore.init();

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
