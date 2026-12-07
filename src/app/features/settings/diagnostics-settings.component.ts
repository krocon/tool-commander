import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { I18nService } from '../../core/i18n/i18n.service';
import {
  ConfigImportDialogSelection,
  ConfigImportMode,
  SelfUpdateInfo,
  SystemDiagnostics,
} from '../../core/models/diagnostics.models';
import { SettingsStore } from '../../core/settings/settings.store';
import { ToolsStore } from '../tools/tools.store';
import { buildDiagnosticRows } from './diagnostics-logic';

@Component({
  selector: 'app-diagnostics-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <div class="head-row">
        <h2>{{ i18n.t('diag.title') }}</h2>
        <button type="button" class="btn-ghost" [disabled]="checking()" (click)="checkSelfUpdate()">
          {{ checking() ? i18n.t('tools.checking') : i18n.t('diag.checkUpdate') }}
        </button>
      </div>

      @if (message(); as msg) {
        <p class="status-msg" role="status">{{ msg }}</p>
      }
      @if (error(); as err) {
        <p class="err-msg" role="alert">{{ err }}</p>
      }

      @if (selfUpdate(); as su) {
        <div class="update-box">
          @if (su.updateAvailable && su.latestVersion) {
            <div>
              <strong>{{
                i18n.t('shell.selfUpdateAvailable', { version: su.latestVersion })
              }}</strong>
              <span class="sub">v{{ su.currentVersion }}</span>
            </div>
            <div class="actions">
              @if (su.assetDownloadUrl) {
                <button type="button" class="btn-secondary" (click)="downloadSelfUpdate()">
                  {{ i18n.t('shell.download') }}
                </button>
              }
              @if (su.releaseUrl) {
                <button type="button" class="btn-ghost" (click)="openUrl(su.releaseUrl)">
                  {{ i18n.t('diag.openRelease') }}
                </button>
              }
            </div>
          } @else {
            <span>{{ i18n.t('diag.upToDate', { version: su.currentVersion }) }}</span>
          }
        </div>
      }

      @if (diagnostics(); as diag) {
        <ul class="diag-list">
          @for (row of rows(); track row.label) {
            <li>
              <span class="diag-left">
                <span class="dot" [class]="'dot-' + row.severity" aria-hidden="true"></span>
                <span>{{ row.label }}</span>
              </span>
              <span class="mono">{{ row.value }}</span>
            </li>
          }
        </ul>
      }

      <div class="row">
        <label for="anon-home-toggle">{{ i18n.t('diag.anonymizeHome') }}</label>
        <input
          id="anon-home-toggle"
          type="checkbox"
          [checked]="anonymizeHome()"
          (change)="onAnonChange($event)"
        />
      </div>

      <div class="actions">
        <button type="button" class="btn-ghost" (click)="copyDiagnostics()">
          {{ i18n.t('diag.copyReport') }}
        </button>
        <button type="button" class="btn-ghost" (click)="openLogsDir()">
          {{ i18n.t('diag.openLogs') }}
        </button>
        <button
          type="button"
          class="btn-ghost"
          (click)="openUrl('https://github.com/krocon/tool-commander')"
        >
          GitHub (MIT)
        </button>
      </div>

      <hr class="sep" />

      <h3>{{ i18n.t('diag.backupTitle') }}</h3>
      <div class="actions">
        <button type="button" class="btn-ghost" (click)="exportConfig()">
          {{ i18n.t('diag.exportConfig') }}
        </button>
        <button type="button" class="btn-ghost" (click)="previewImport()">
          {{ i18n.t('diag.importConfig') }}
        </button>
      </div>

      @if (importSelection(); as sel) {
        <div class="import-preview" role="region" aria-label="Backup">
          <p class="preview-title">
            Backup v{{ sel.preview.appVersion }} (Schema v{{ sel.preview.schemaVersion }})
          </p>
          <p class="sub">
            {{ sel.preview.toolPreferenceCount }} · {{ sel.preview.customToolCount }} ·
            {{ sel.preview.projectRootCount }}
          </p>
          <div class="actions">
            <button type="button" class="btn-secondary" (click)="applyImport('merge')">
              {{ i18n.t('diag.merge') }}
            </button>
            <button type="button" class="btn-ghost danger" (click)="applyImport('replace')">
              {{ i18n.t('diag.replace') }}
            </button>
            <button type="button" class="btn-ghost" (click)="importSelection.set(null)">
              {{ i18n.t('common.cancel') }}
            </button>
          </div>
        </div>
      }
    </div>
  `,
  styles: [
    `
      :host {
        display: block;
        container-type: inline-size;
        min-width: 0;
      }
      .card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: 11px 13px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .head-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
      }
      h2,
      h3 {
        margin: 0;
        font-size: 12.5px;
        color: var(--text-secondary);
        font-weight: 600;
      }
      .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
      }
      .diag-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .diag-list li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 5px 8px;
        background: var(--bg-app);
        border-radius: var(--radius-sm);
        font-size: 12px;
        flex-wrap: wrap;
      }
      .diag-left {
        display: inline-flex;
        align-items: center;
        gap: 6px;
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        flex-shrink: 0;
      }
      .dot-ok {
        background: var(--status-success);
      }
      .dot-warn {
        background: var(--status-warning);
      }
      .dot-error {
        background: var(--status-danger);
      }
      .update-box,
      .import-preview {
        background: var(--bg-app);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-sm);
        padding: 7px 9px;
        display: flex;
        flex-direction: column;
        gap: 5px;
        font-size: 12px;
      }
      .preview-title {
        margin: 0;
        font-weight: 600;
      }
      .sub {
        margin: 0;
        display: block;
        font-size: 11px;
        color: var(--text-secondary);
      }
      .actions {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
      }
      .btn-secondary,
      .btn-ghost {
        border-radius: var(--radius-sm);
        padding: 4px 9px;
        cursor: pointer;
        font-size: 12px;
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
      .btn-ghost.danger {
        color: var(--status-danger);
      }
      .sep {
        border: none;
        border-top: 1px solid var(--border-subtle);
        margin: 2px 0;
      }
      .mono {
        font-family: var(--font-mono);
        font-size: 11px;
        word-break: break-all;
      }
      .status-msg {
        margin: 0;
        font-size: 12px;
        color: var(--status-success);
      }
      .err-msg {
        margin: 0;
        font-size: 12px;
        color: var(--status-danger);
      }

      @container (max-width: 440px) {
        .card {
          padding: 8px 10px;
          gap: 6px;
          border-radius: var(--radius-sm);
        }
        .diag-list li {
          padding: 4px 7px;
          font-size: 11.5px;
        }
        .btn-secondary,
        .btn-ghost {
          padding: 3px 8px;
          font-size: 11.5px;
        }
      }
    `,
  ],
})
export class DiagnosticsSettingsComponent implements OnInit {
  private readonly api = inject(BackendApi);
  private readonly settingsStore = inject(SettingsStore);
  private readonly toolsStore = inject(ToolsStore);
  protected readonly i18n = inject(I18nService);

  protected readonly diagnostics = signal<SystemDiagnostics | null>(null);
  protected readonly selfUpdate = signal<SelfUpdateInfo | null>(null);
  protected readonly checking = signal(false);
  protected readonly anonymizeHome = signal(true);
  protected readonly importSelection = signal<ConfigImportDialogSelection | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly rows = computed(() => {
    const diag = this.diagnostics();
    return diag ? buildDiagnosticRows(diag) : [];
  });

  ngOnInit(): void {
    void this.loadDiagnostics();
  }

  protected onAnonChange(event: Event): void {
    this.anonymizeHome.set((event.target as HTMLInputElement).checked);
  }

  protected async loadDiagnostics(): Promise<void> {
    try {
      this.diagnostics.set(await this.api.collectDiagnostics());
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async checkSelfUpdate(): Promise<void> {
    this.checking.set(true);
    this.error.set(null);
    this.message.set(null);
    try {
      const info = await this.api.checkSelfUpdate();
      this.selfUpdate.set(info);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    } finally {
      this.checking.set(false);
    }
  }

  protected async downloadSelfUpdate(): Promise<void> {
    this.error.set(null);
    try {
      const job = await this.api.downloadSelfUpdate();
      this.message.set(`Update-Paket heruntergeladen: ${job.assetName}.`);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async copyDiagnostics(): Promise<void> {
    this.error.set(null);
    try {
      const md = await this.api.formatDiagnosticsMarkdown(this.anonymizeHome());
      await navigator.clipboard?.writeText(md);
      this.message.set('Diagnosebericht (ohne Geheimnisse) in die Zwischenablage kopiert.');
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async openLogsDir(): Promise<void> {
    try {
      await this.api.openLogsDir();
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async openUrl(url: string): Promise<void> {
    try {
      await this.api.openExternalUrl(url);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async exportConfig(): Promise<void> {
    this.error.set(null);
    try {
      const target = await this.api.exportConfigDialog();
      if (target) {
        this.message.set(`Konfiguration exportiert: ${target}`);
      }
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async previewImport(): Promise<void> {
    this.error.set(null);
    try {
      const sel = await this.api.previewConfigImportDialog();
      this.importSelection.set(sel);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async applyImport(mode: ConfigImportMode): Promise<void> {
    const sel = this.importSelection();
    if (!sel) {
      return;
    }
    this.error.set(null);
    try {
      const res = await this.api.applyConfigImport(sel.path, mode);
      this.importSelection.set(null);
      await this.settingsStore.init();
      await this.toolsStore.load(true);
      this.message.set(
        `Backup importiert: ${res.importedPreferences} Tool-Settings, ${res.importedCustomTools} Custom-Apps.`,
      );
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }
}
