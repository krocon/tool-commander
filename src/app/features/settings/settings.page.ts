import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { ThemeMode, WindowMode } from '../../core/models/app.models';
import { ShellScriptsStatus } from '../../core/models/developer.models';
import { TokenStatus } from '../../core/models/release.models';
import { SettingsStore } from '../../core/settings/settings.store';
import { CustomAppsComponent } from './custom-apps.component';
import { DiagnosticsSettingsComponent } from './diagnostics-settings.component';
import { StorageSettingsComponent } from './storage-settings.component';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [StorageSettingsComponent, CustomAppsComponent, DiagnosticsSettingsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="settings-page" aria-labelledby="settings-heading">
      <h1 id="settings-heading">Einstellungen</h1>

      @if (store.error(); as err) {
        <div class="alert" role="alert">{{ err }}</div>
      }

      @if (statusMessage(); as msg) {
        <div class="status-note" role="status">{{ msg }}</div>
      }

      <div class="card">
        <h2>System & Fenster</h2>

        <div class="row">
          <label for="theme-select">Farbschema</label>
          <select
            id="theme-select"
            [value]="store.settings().theme"
            (change)="onThemeChange($event)"
          >
            <option value="system">System</option>
            <option value="dark">Dunkel</option>
            <option value="light">Hell</option>
          </select>
        </div>

        <div class="row">
          <label for="window-mode-select">Fenster-Modus</label>
          <select
            id="window-mode-select"
            [value]="store.settings().windowMode"
            (change)="onWindowModeChange($event)"
          >
            <option value="popover">Menüleisten-Popover</option>
            <option value="window">Vollfenster</option>
          </select>
        </div>

        <div class="row">
          <label for="blur-hide-toggle">Popover bei Fokusverlust ausblenden</label>
          <input
            id="blur-hide-toggle"
            type="checkbox"
            [checked]="store.settings().hidePopoverOnBlur"
            (change)="onBoolChange('hidePopoverOnBlur', $event)"
          />
        </div>

        <div class="row">
          <label for="autostart-toggle">Beim Systemstart automatisch starten</label>
          <input
            id="autostart-toggle"
            type="checkbox"
            [checked]="autostartEnabled()"
            (change)="onAutostartChange($event)"
          />
        </div>

        <div class="row-stack">
          <label for="global-shortcut-input">Globales Tastenkürzel (z. B. CmdOrCtrl+Shift+T)</label>
          <div class="shortcut-controls">
            <input
              id="global-shortcut-input"
              type="text"
              class="text-input"
              [value]="shortcutDraft()"
              placeholder="CmdOrCtrl+Shift+T"
              (input)="onShortcutInput($event)"
            />
            <button type="button" class="btn-secondary" (click)="saveShortcut()">Übernehmen</button>
            <button type="button" class="btn-ghost" (click)="clearShortcut()">Löschen</button>
          </div>
          @if (shortcutError(); as scErr) {
            <p class="field-error" role="alert">{{ scErr }}</p>
          }
        </div>
      </div>

      <div class="card">
        <h2>Katalog & Updates</h2>

        <div class="row">
          <label for="auto-check-toggle">Automatisch nach Updates suchen</label>
          <input
            id="auto-check-toggle"
            type="checkbox"
            [checked]="store.settings().autoCheckUpdates"
            (change)="onBoolChange('autoCheckUpdates', $event)"
          />
        </div>

        <div class="row">
          <label for="auto-update-toggle"
            >Hintergrund-Auto-Updates erlauben (nur wenn App nicht läuft)</label
          >
          <input
            id="auto-update-toggle"
            type="checkbox"
            [checked]="store.settings().autoUpdateEnabled"
            (change)="onBoolChange('autoUpdateEnabled', $event)"
          />
        </div>

        <div class="row">
          <label for="notifications-toggle">System-Benachrichtigungen anzeigen</label>
          <input
            id="notifications-toggle"
            type="checkbox"
            [checked]="store.settings().notificationsEnabled"
            (change)="onBoolChange('notificationsEnabled', $event)"
          />
        </div>

        <div class="shortcut-controls">
          <button type="button" class="btn-ghost" (click)="sendTestNotification()">
            Test-Benachrichtigung senden
          </button>
        </div>

        <div class="row">
          <label for="interval-select">Prüfintervall</label>
          <select
            id="interval-select"
            [value]="store.settings().updateCheckIntervalMinutes"
            (change)="onIntervalChange($event)"
          >
            <option value="30">Alle 30 Minuten</option>
            <option value="60">Stündlich</option>
            <option value="240">Alle 4 Stunden</option>
            <option value="1440">Täglich</option>
          </select>
        </div>

        <div class="row">
          <label for="companion-toggle">Dev-Commander-Begleit-Apps anzeigen</label>
          <input
            id="companion-toggle"
            type="checkbox"
            [checked]="store.settings().showCompanionTools"
            (change)="onBoolChange('showCompanionTools', $event)"
          />
        </div>

        <div class="row">
          <label for="keep-versions-select">Vorversionen für Rollback behalten</label>
          <select
            id="keep-versions-select"
            [value]="store.settings().keepPreviousVersions"
            (change)="onKeepVersionsChange($event)"
          >
            <option value="0">Keine</option>
            <option value="1">1 Version</option>
            <option value="2">2 Versionen</option>
            <option value="3">3 Versionen</option>
            <option value="5">5 Versionen</option>
          </select>
        </div>
      </div>

      <div class="card">
        <h2>GitHub & API-Rate-Limit</h2>
        <p class="hint">
          Für öffentliche Repos optional – ein Personal Access Token (gespeichert im
          OS-Schlüsselbund) erhöht das Limit von 60 auf 5.000 Anfragen/Stunde.
        </p>

        @if (tokenStatus(); as ts) {
          <div class="row">
            <span>Token-Status</span>
            <strong>{{
              ts.configured ? 'Im Schlüsselbund hinterlegt' : 'Nicht konfiguriert'
            }}</strong>
          </div>
          @if (ts.rateLimit; as rl) {
            <div class="row">
              <span>API-Kontingent</span>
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
          <button type="button" class="btn-secondary" (click)="saveGithubToken()">Speichern</button>
          @if (tokenStatus()?.configured) {
            <button type="button" class="btn-ghost" (click)="clearGithubToken()">Entfernen</button>
          }
        </div>
      </div>

      <div class="card">
        <h2>Shell-Scripts & CLI</h2>
        @if (shellStatus(); as ss) {
          <div class="row">
            <label for="shell-scripts-toggle">Shell-Scripts automatisch generieren</label>
            <input
              id="shell-scripts-toggle"
              type="checkbox"
              [checked]="ss.enabled"
              (change)="onShellEnabledChange($event)"
            />
          </div>
          <div class="row">
            <span>Zielordner</span>
            <span class="mono">{{ ss.dir }}</span>
          </div>
          <div class="row">
            <span>PATH-Status</span>
            <strong>{{ ss.inPath ? 'Im PATH enthalten' : 'Noch nicht im PATH' }}</strong>
          </div>
          @if (!ss.inPath) {
            <p class="hint mono">{{ ss.shellHint }}</p>
          }
          <div class="shortcut-controls">
            <button type="button" class="btn-ghost" (click)="pickShellDir()">Ordner wählen</button>
            <button type="button" class="btn-secondary" (click)="syncShellScripts()">
              Jetzt synchronisieren
            </button>
            <button type="button" class="btn-ghost" (click)="installDcCli()">
              {{ ss.dcCliInstalled ? 'dc CLI aktualisieren' : 'dc CLI installieren' }}
            </button>
          </div>
        }
      </div>

      <div class="card">
        <h2>Entwickler-Modus (Lokale Repos)</h2>
        <div class="row">
          <label for="dev-mode-toggle">Lokale Dev-Workspaces anzeigen</label>
          <input
            id="dev-mode-toggle"
            type="checkbox"
            [checked]="store.settings().devModeEnabled"
            (change)="onDevModeChange($event)"
          />
        </div>
        @if (store.settings().devBaseDir; as baseDir) {
          <div class="row">
            <span>Repo-Basisordner</span>
            <span class="mono">{{ baseDir }}</span>
          </div>
        }
        <div class="shortcut-controls">
          <button type="button" class="btn-secondary" (click)="scanDevBaseDir()">
            Lokale Repos automatisch zuordnen…
          </button>
        </div>
      </div>

      <app-storage-settings />

      <app-custom-apps />

      <app-diagnostics-settings />

      @if (store.appInfo(); as info) {
        <div class="card meta">
          <h2>System</h2>
          <dl>
            <dt>Version</dt>
            <dd>v{{ info.version }} ({{ info.os }}/{{ info.arch }})</dd>
            <dt>Datenverzeichnis</dt>
            <dd class="mono">{{ info.appDataDir }}</dd>
          </dl>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .settings-page {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      h1 {
        margin: 0;
        font-size: 16px;
      }
      h2 {
        margin: 0 0 6px;
        font-size: 13px;
        color: var(--text-secondary);
        font-weight: 600;
      }
      .card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      .row-stack {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .shortcut-controls {
        display: flex;
        gap: 6px;
        flex-wrap: wrap;
      }
      .text-input,
      select {
        background: var(--bg-app);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 5px 8px;
      }
      .text-input {
        flex: 1;
        min-width: 140px;
      }
      .btn-secondary,
      .btn-ghost {
        border-radius: var(--radius-sm);
        padding: 5px 10px;
        cursor: pointer;
        border: 1px solid var(--border-strong);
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
        width: 18px;
        height: 18px;
        cursor: pointer;
      }
      .alert,
      .field-error {
        margin: 0;
        padding: 8px 10px;
        border-radius: var(--radius-sm);
        background: var(--status-danger-bg);
        color: var(--status-danger);
      }
      .status-note {
        padding: 8px 10px;
        border-radius: var(--radius-sm);
        background: var(--status-info-bg);
        color: var(--status-info);
      }
      dl {
        margin: 0;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 6px 12px;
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
        font-size: 12px;
        color: var(--text-muted);
      }
    `,
  ],
})
export class SettingsPage implements OnInit {
  readonly store = inject(SettingsStore);
  private readonly api = inject(BackendApi);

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
