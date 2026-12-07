import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { I18nService, LANGUAGE_OPTIONS, LanguageSetting } from '../../core/i18n/i18n.service';
import { ThemeMode, WindowMode } from '../../core/models/app.models';
import { ShellScriptsStatus } from '../../core/models/developer.models';
import { TokenStatus } from '../../core/models/release.models';
import { SettingsStore } from '../../core/settings/settings.store';
import { ThemeService } from '../../core/theme/theme.service';
import { IconComponent } from '../../shared/icon.component';
import { CustomAppsComponent } from './custom-apps.component';
import { DiagnosticsSettingsComponent } from './diagnostics-settings.component';
import { StorageSettingsComponent } from './storage-settings.component';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [
    IconComponent,
    StorageSettingsComponent,
    CustomAppsComponent,
    DiagnosticsSettingsComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="settings-page" aria-labelledby="settings-heading">
      <h1 id="settings-heading">{{ i18n.t('settings.title') }}</h1>

      @if (store.error(); as err) {
        <div class="alert" role="alert">{{ err }}</div>
      }

      @if (statusMessage(); as msg) {
        <div class="status-note" role="status">{{ msg }}</div>
      }

      <div class="settings-grid">
        <div class="card">
          <h2>{{ i18n.t('settings.systemWindow') }}</h2>

          <div class="row">
            <label for="language-select">{{ i18n.t('settings.language') }}</label>
            <select
              id="language-select"
              [value]="i18n.languageSetting()"
              (change)="onLanguageChange($event)"
            >
              @for (lang of languageOptions; track lang.code) {
                <option [value]="lang.code" [selected]="i18n.languageSetting() === lang.code">
                  {{
                    lang.code === 'system' ? i18n.t('settings.languageSystem') : lang.nativeLabel
                  }}
                </option>
              }
            </select>
          </div>

          <div class="row theme-row">
            <label for="theme-select">{{ i18n.t('settings.theme') }}</label>
            <div class="theme-controls">
              <select
                id="theme-select"
                [value]="store.settings().theme"
                (change)="onThemeChange($event)"
              >
                <option value="system" [selected]="store.settings().theme === 'system'">
                  {{ i18n.t('settings.themeSystem') }}
                </option>
                <optgroup [label]="i18n.t('theme.groupModern')">
                  @for (th of modernThemes; track th.id) {
                    <option [value]="th.id" [selected]="store.settings().theme === th.id">
                      {{ th.name }}
                    </option>
                  }
                </optgroup>
                <optgroup [label]="i18n.t('theme.groupEditor')">
                  @for (th of editorThemes; track th.id) {
                    <option [value]="th.id" [selected]="store.settings().theme === th.id">
                      {{ th.name }}
                    </option>
                  }
                </optgroup>
              </select>
              <button type="button" class="btn-picker" (click)="theme.openPicker()">
                <span class="mini-swatches" aria-hidden="true">
                  <span
                    class="ms"
                    [style.background]="theme.activeTheme().tokens['--bg-app']"
                  ></span>
                  <span
                    class="ms"
                    [style.background]="theme.activeTheme().tokens['--bg-surface']"
                  ></span>
                  <span
                    class="ms"
                    [style.background]="theme.activeTheme().tokens['--accent']"
                  ></span>
                </span>
                <app-icon name="palette" [size]="13" />
                <span>{{ i18n.t('theme.openPicker') }}</span>
              </button>
            </div>
          </div>

          <div class="row">
            <label for="window-mode-select">{{ i18n.t('settings.windowMode') }}</label>
            <select
              id="window-mode-select"
              [value]="store.settings().windowMode"
              (change)="onWindowModeChange($event)"
            >
              <option value="popover">{{ i18n.t('settings.modePopover') }}</option>
              <option value="window">{{ i18n.t('settings.modeWindow') }}</option>
            </select>
          </div>

          <div class="row">
            <label for="blur-hide-toggle">{{ i18n.t('settings.hideOnBlur') }}</label>
            <input
              id="blur-hide-toggle"
              type="checkbox"
              [checked]="store.settings().hidePopoverOnBlur"
              (change)="onBoolChange('hidePopoverOnBlur', $event)"
            />
          </div>

          <div class="row">
            <label for="autostart-toggle">{{ i18n.t('settings.autostart') }}</label>
            <input
              id="autostart-toggle"
              type="checkbox"
              [checked]="autostartEnabled()"
              (change)="onAutostartChange($event)"
            />
          </div>

          <div class="row-stack">
            <label for="global-shortcut-input">{{ i18n.t('settings.globalShortcut') }}</label>
            <div class="shortcut-controls">
              <input
                id="global-shortcut-input"
                type="text"
                class="text-input"
                [value]="shortcutDraft()"
                placeholder="CmdOrCtrl+Shift+T"
                (input)="onShortcutInput($event)"
              />
              <button type="button" class="btn-secondary" (click)="saveShortcut()">
                {{ i18n.t('settings.apply') }}
              </button>
              <button type="button" class="btn-ghost" (click)="clearShortcut()">
                {{ i18n.t('settings.clear') }}
              </button>
            </div>
            @if (shortcutError(); as scErr) {
              <p class="field-error" role="alert">{{ scErr }}</p>
            }
          </div>
        </div>

        <div class="card">
          <h2>{{ i18n.t('settings.catalogUpdates') }}</h2>

          <div class="row">
            <label for="auto-check-toggle">{{ i18n.t('settings.autoCheckUpdates') }}</label>
            <input
              id="auto-check-toggle"
              type="checkbox"
              [checked]="store.settings().autoCheckUpdates"
              (change)="onBoolChange('autoCheckUpdates', $event)"
            />
          </div>

          <div class="row">
            <label for="auto-update-toggle">{{ i18n.t('settings.autoUpdateBg') }}</label>
            <input
              id="auto-update-toggle"
              type="checkbox"
              [checked]="store.settings().autoUpdateEnabled"
              (change)="onBoolChange('autoUpdateEnabled', $event)"
            />
          </div>

          <div class="row">
            <label for="notifications-toggle">{{ i18n.t('settings.notifications') }}</label>
            <input
              id="notifications-toggle"
              type="checkbox"
              [checked]="store.settings().notificationsEnabled"
              (change)="onBoolChange('notificationsEnabled', $event)"
            />
          </div>

          <div class="shortcut-controls">
            <button type="button" class="btn-ghost" (click)="sendTestNotification()">
              {{ i18n.t('settings.testNotification') }}
            </button>
          </div>

          <div class="row">
            <label for="interval-select">{{ i18n.t('settings.checkInterval') }}</label>
            <select
              id="interval-select"
              [value]="store.settings().updateCheckIntervalMinutes"
              (change)="onIntervalChange($event)"
            >
              <option value="30">{{ i18n.t('settings.interval30m') }}</option>
              <option value="60">{{ i18n.t('settings.interval1h') }}</option>
              <option value="240">{{ i18n.t('settings.interval4h') }}</option>
              <option value="1440">{{ i18n.t('settings.interval24h') }}</option>
            </select>
          </div>

          <div class="row">
            <label for="companion-toggle">{{ i18n.t('settings.showCompanions') }}</label>
            <input
              id="companion-toggle"
              type="checkbox"
              [checked]="store.settings().showCompanionTools"
              (change)="onBoolChange('showCompanionTools', $event)"
            />
          </div>

          <div class="row">
            <label for="keep-versions-select">{{ i18n.t('settings.keepVersions') }}</label>
            <select
              id="keep-versions-select"
              [value]="store.settings().keepPreviousVersions"
              (change)="onKeepVersionsChange($event)"
            >
              <option value="0">{{ i18n.t('settings.keepNone') }}</option>
              <option value="1">{{ i18n.t('toolSettings.oneVersion') }}</option>
              <option value="2">{{ i18n.t('toolSettings.nVersions', { count: 2 }) }}</option>
              <option value="3">{{ i18n.t('toolSettings.nVersions', { count: 3 }) }}</option>
              <option value="5">{{ i18n.t('toolSettings.nVersions', { count: 5 }) }}</option>
            </select>
          </div>
        </div>

        <div class="card">
          <h2>{{ i18n.t('settings.githubRateLimit') }}</h2>
          <p class="hint">{{ i18n.t('settings.githubHint') }}</p>

          @if (tokenStatus(); as ts) {
            <div class="row">
              <span>{{ i18n.t('settings.tokenStatus') }}</span>
              <strong>{{
                ts.configured ? i18n.t('settings.tokenConfigured') : i18n.t('settings.tokenMissing')
              }}</strong>
            </div>
            @if (ts.rateLimit; as rl) {
              <div class="row">
                <span>{{ i18n.t('settings.apiQuota') }}</span>
                <span class="mono">{{ rl.remaining }} / {{ rl.limitTotal }}</span>
              </div>
            }
          }

          <div class="shortcut-controls">
            <input
              id="github-pat-input"
              type="password"
              class="text-input"
              aria-label="GitHub Personal Access Token"
              placeholder="github_pat_…"
              [value]="tokenDraft()"
              (input)="onTokenInput($event)"
            />
            <button type="button" class="btn-secondary" (click)="saveGithubToken()">
              {{ i18n.t('toolSettings.save') }}
            </button>
            @if (tokenStatus()?.configured) {
              <button type="button" class="btn-ghost" (click)="clearGithubToken()">
                {{ i18n.t('tools.remove') }}
              </button>
            }
          </div>
        </div>

        <div class="card">
          <h2>{{ i18n.t('settings.shellScripts') }}</h2>
          @if (shellStatus(); as ss) {
            <div class="row">
              <label for="shell-scripts-toggle">{{ i18n.t('settings.shellAutoGen') }}</label>
              <input
                id="shell-scripts-toggle"
                type="checkbox"
                [checked]="ss.enabled"
                (change)="onShellEnabledChange($event)"
              />
            </div>
            <div class="row">
              <span>{{ i18n.t('settings.targetDir') }}</span>
              <span class="mono">{{ ss.dir }}</span>
            </div>
            <div class="row">
              <span>{{ i18n.t('settings.pathStatus') }}</span>
              <strong>{{
                ss.inPath ? i18n.t('settings.inPath') : i18n.t('settings.notInPath')
              }}</strong>
            </div>
            @if (!ss.inPath) {
              <p class="hint mono">{{ ss.shellHint }}</p>
            }
            <div class="shortcut-controls">
              <button type="button" class="btn-ghost" (click)="pickShellDir()">
                {{ i18n.t('settings.pickDir') }}
              </button>
              <button type="button" class="btn-secondary" (click)="syncShellScripts()">
                {{ i18n.t('settings.syncNow') }}
              </button>
              <button type="button" class="btn-ghost" (click)="installDcCli()">
                {{
                  ss.dcCliInstalled
                    ? i18n.t('settings.updateDcCli')
                    : i18n.t('settings.installDcCli')
                }}
              </button>
            </div>
          }
        </div>

        <div class="card">
          <h2>{{ i18n.t('settings.devMode') }}</h2>
          <div class="row">
            <label for="dev-mode-toggle">{{ i18n.t('settings.showDevWorkspaces') }}</label>
            <input
              id="dev-mode-toggle"
              type="checkbox"
              [checked]="store.settings().devModeEnabled"
              (change)="onDevModeChange($event)"
            />
          </div>
          @if (store.settings().devBaseDir; as baseDir) {
            <div class="row">
              <span>{{ i18n.t('settings.repoBaseDir') }}</span>
              <span class="mono">{{ baseDir }}</span>
            </div>
          }
          <div class="shortcut-controls">
            <button type="button" class="btn-secondary" (click)="scanDevBaseDir()">
              {{ i18n.t('settings.scanDevRepos') }}
            </button>
          </div>
        </div>

        <app-storage-settings />

        <app-custom-apps />

        <app-diagnostics-settings />

        @if (store.appInfo(); as info) {
          <div class="card meta">
            <h2>{{ i18n.t('settings.systemInfo') }}</h2>
            <dl>
              <dt>{{ i18n.t('settings.version') }}</dt>
              <dd>v{{ info.version }} ({{ info.os }}/{{ info.arch }})</dd>
              <dt>{{ i18n.t('settings.dataDir') }}</dt>
              <dd class="mono">{{ info.appDataDir }}</dd>
            </dl>
          </div>
        }
      </div>
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        container-type: inline-size;
        container-name: settings;
      }
      .settings-page {
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;

        @media (prefers-reduced-motion: no-preference) {
          animation: tc-fade-in 180ms var(--ease-out);
        }
      }
      .settings-grid {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: 10px;
        align-items: start;
      }
      @container settings (min-width: 820px) {
        .settings-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
      }
      h1 {
        margin: 0;
        font-size: 15px;
      }
      h2 {
        margin: 0 0 4px;
        font-size: 12.5px;
        color: var(--text-secondary);
        font-weight: 600;
      }
      .card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: 11px 13px;
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
      }
      .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        min-width: 0;
      }
      .row > span:last-child,
      .row > strong:last-child {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        word-break: break-all;
      }
      .theme-controls {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .btn-picker {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 9px;
        border-radius: var(--radius-sm);
        border: 1px solid color-mix(in oklab, var(--accent) 35%, var(--border-strong));
        background: var(--accent-soft);
        color: var(--accent);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        white-space: nowrap;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .btn-picker:hover {
        background: var(--accent);
        color: var(--accent-fg);
      }
      .mini-swatches {
        display: inline-flex;
        align-items: center;
        gap: 2px;
        forced-color-adjust: none;
      }
      .ms {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        border: 1px solid rgb(128 128 128 / 35%);
      }
      .row-stack {
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .shortcut-controls {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
      }
      .text-input,
      select {
        background: var(--bg-app);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 4px 8px;
        max-width: 100%;
      }
      .text-input {
        flex: 1;
        min-width: 120px;
      }
      .btn-secondary,
      .btn-ghost {
        border-radius: var(--radius-sm);
        padding: 4px 10px;
        cursor: pointer;
        border: 1px solid var(--border-strong);
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .btn-secondary {
        background: var(--accent);
        color: var(--accent-fg);
        border-color: transparent;
        font-weight: 600;
      }
      .btn-secondary:hover {
        background: var(--accent-hover);
      }
      .btn-ghost {
        background: transparent;
        color: var(--text-secondary);
      }
      .btn-ghost:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      input[type='checkbox'] {
        width: 17px;
        height: 17px;
        cursor: pointer;
        flex-shrink: 0;
      }
      .alert,
      .field-error {
        margin: 0;
        padding: 7px 10px;
        border-radius: var(--radius-sm);
        background: var(--status-danger-bg);
        color: var(--status-danger);
      }
      .status-note {
        padding: 7px 10px;
        border-radius: var(--radius-sm);
        background: var(--status-info-bg);
        color: var(--status-info);
      }
      dl {
        margin: 0;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 5px 10px;
      }
      dt {
        color: var(--text-muted);
      }
      dd {
        margin: 0;
        word-break: break-all;
      }
      .mono {
        font-family: var(--font-mono);
        font-size: 11px;
      }
      .hint {
        margin: 0;
        font-size: 11.5px;
        color: var(--text-muted);
      }

      @container settings (max-width: 540px) {
        .settings-page {
          padding: 7px 8px;
          gap: 7px;
        }
        .settings-grid {
          gap: 7px;
        }
        h1 {
          font-size: 14px;
        }
        .card {
          padding: 8px 10px;
          gap: 6px;
          border-radius: var(--radius-sm);
        }
        .row {
          gap: 6px;
          font-size: 12px;
        }
        .theme-row {
          flex-wrap: wrap;
        }
        .theme-controls {
          width: 100%;
          justify-content: flex-start;
        }
        .theme-controls select {
          flex: 1;
          min-width: 120px;
        }
        .text-input,
        select {
          padding: 4px 6px;
          font-size: 12px;
        }
        .btn-secondary,
        .btn-ghost,
        .btn-picker {
          padding: 4px 8px;
          font-size: 11.5px;
          min-block-size: 26px;
        }
      }
    `,
  ],
})
export class SettingsPage implements OnInit {
  readonly store = inject(SettingsStore);
  readonly theme = inject(ThemeService);
  readonly i18n = inject(I18nService);
  private readonly api = inject(BackendApi);

  readonly languageOptions = LANGUAGE_OPTIONS;
  readonly modernThemes = this.theme.themes.filter((t) => t.group === 'modern');
  readonly editorThemes = this.theme.themes.filter((t) => t.group === 'editor');
  readonly autostartEnabled = signal(false);
  readonly shortcutDraft = signal('');
  readonly shortcutError = signal<string | null>(null);
  readonly statusMessage = signal<string | null>(null);
  readonly tokenStatus = signal<TokenStatus | null>(null);
  readonly tokenDraft = signal('');
  readonly shellStatus = signal<ShellScriptsStatus | null>(null);

  ngOnInit(): void {
    this.shortcutDraft.set(this.store.settings().globalShortcut ?? '');
    void this.loadAutostart();
    void this.loadTokenStatus();
    void this.loadShellStatus();
  }

  onLanguageChange(event: Event): void {
    const language = (event.target as HTMLSelectElement).value as LanguageSetting;
    void this.i18n.setLanguage(language);
  }

  private async loadShellStatus(): Promise<void> {
    try {
      this.shellStatus.set(await this.api.getShellScriptsStatus());
    } catch {
      this.shellStatus.set(null);
    }
  }

  async onShellEnabledChange(event: Event): Promise<void> {
    const enabled = (event.target as HTMLInputElement).checked;
    try {
      this.shellStatus.set(await this.api.configureShellScripts(enabled));
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  async pickShellDir(): Promise<void> {
    const picked = await this.api.pickFolderDialog();
    if (!picked) {
      return;
    }
    const enabled = this.shellStatus()?.enabled ?? true;
    this.shellStatus.set(await this.api.configureShellScripts(enabled, picked));
  }

  async syncShellScripts(): Promise<void> {
    this.shortcutError.set(null);
    try {
      const rep = await this.api.syncShellScripts();
      await this.loadShellStatus();
      this.statusMessage.set(
        `Shell-Scripts synchronisiert: ${rep.written.length} geschrieben, ${rep.conflicts.length} Konflikte.`,
      );
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  async installDcCli(): Promise<void> {
    this.shortcutError.set(null);
    try {
      const res = await this.api.installDcCli();
      await this.loadShellStatus();
      this.statusMessage.set(`dc CLI v${res.version} installiert (${res.binaryPath}).`);
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  onDevModeChange(event: Event): void {
    const enabled = (event.target as HTMLInputElement).checked;
    void this.store.patch({ devModeEnabled: enabled });
  }

  async scanDevBaseDir(): Promise<void> {
    this.shortcutError.set(null);
    const picked = await this.api.pickFolderDialog();
    if (!picked) {
      return;
    }
    try {
      const bound = await this.api.scanDevWorkspaceBase(picked);
      this.statusMessage.set(`${bound.length} lokale Repositories automatisch verknüpft.`);
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  private async loadTokenStatus(): Promise<void> {
    try {
      this.tokenStatus.set(await this.api.getGithubTokenStatus());
    } catch {
      this.tokenStatus.set(null);
    }
  }

  onTokenInput(event: Event): void {
    this.tokenDraft.set((event.target as HTMLInputElement).value);
  }

  async saveGithubToken(): Promise<void> {
    this.shortcutError.set(null);
    const raw = this.tokenDraft().trim();
    if (!raw) {
      return;
    }
    try {
      const updated = await this.api.setGithubToken(raw);
      this.tokenDraft.set('');
      this.tokenStatus.set(updated);
      this.statusMessage.set('GitHub-Token sicher im Schlüsselbund gespeichert.');
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  async clearGithubToken(): Promise<void> {
    this.shortcutError.set(null);
    try {
      const updated = await this.api.clearGithubToken();
      this.tokenStatus.set(updated);
      this.statusMessage.set('GitHub-Token entfernt.');
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  private async loadAutostart(): Promise<void> {
    try {
      const enabled = await this.api.getAutostartStatus();
      this.autostartEnabled.set(enabled);
    } catch {
      this.autostartEnabled.set(this.store.settings().autostart);
    }
  }

  onThemeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as ThemeMode;
    void this.store.patch({ theme: value });
  }

  async onWindowModeChange(event: Event): Promise<void> {
    const value = (event.target as HTMLSelectElement).value as WindowMode;
    try {
      await this.api.setWindowMode(value);
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  onBoolChange(
    key:
      | 'autoCheckUpdates'
      | 'showCompanionTools'
      | 'hidePopoverOnBlur'
      | 'autoUpdateEnabled'
      | 'notificationsEnabled',
    event: Event,
  ): void {
    const checked = (event.target as HTMLInputElement).checked;
    void this.store.patch({ [key]: checked });
  }

  async sendTestNotification(): Promise<void> {
    this.shortcutError.set(null);
    try {
      await this.api.sendTestNotification();
      this.statusMessage.set('Test-Benachrichtigung wurde gesendet.');
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  async onAutostartChange(event: Event): Promise<void> {
    const checked = (event.target as HTMLInputElement).checked;
    this.shortcutError.set(null);
    try {
      const actual = await this.api.setAutostart(checked);
      this.autostartEnabled.set(actual);
      this.statusMessage.set(actual ? 'Autostart aktiviert.' : 'Autostart deaktiviert.');
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
      this.autostartEnabled.set(!checked);
    }
  }

  onShortcutInput(event: Event): void {
    this.shortcutDraft.set((event.target as HTMLInputElement).value);
  }

  async saveShortcut(): Promise<void> {
    this.shortcutError.set(null);
    try {
      const result = await this.api.setGlobalShortcut(this.shortcutDraft().trim() || null);
      this.shortcutDraft.set(result.shortcut ?? '');
      this.statusMessage.set(result.message);
    } catch (err: unknown) {
      this.shortcutError.set(AppError.fromUnknown(err).message);
    }
  }

  async clearShortcut(): Promise<void> {
    this.shortcutDraft.set('');
    await this.saveShortcut();
  }

  onIntervalChange(event: Event): void {
    const minutes = Number((event.target as HTMLSelectElement).value);
    void this.store.patch({ updateCheckIntervalMinutes: minutes });
  }

  onKeepVersionsChange(event: Event): void {
    const count = Number((event.target as HTMLSelectElement).value);
    void this.store.patch({ keepPreviousVersions: count });
  }
}
