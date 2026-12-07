import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { I18nService } from '../../core/i18n/i18n.service';
import { ToolCategory } from '../../core/models/tool.models';
import { ToolsStore } from '../tools/tools.store';

@Component({
  selector: 'app-custom-apps',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <h2>{{ i18n.t('customApps.title') }}</h2>
      <p class="hint">{{ i18n.t('customApps.hint') }}</p>

      @if (message(); as msg) {
        <p class="status-msg" role="status">{{ msg }}</p>
      }
      @if (error(); as err) {
        <p class="err-msg" role="alert">{{ err }}</p>
      }

      <div class="grid">
        <input
          type="text"
          class="text-input"
          aria-label="GitHub Owner"
          placeholder="Owner (krocon)"
          [value]="owner()"
          (input)="owner.set(val($event))"
        />
        <input
          type="text"
          class="text-input"
          aria-label="GitHub Repo"
          placeholder="Repo (comic-commander)"
          [value]="repo()"
          (input)="repo.set(val($event))"
        />
        <button type="button" class="btn-ghost" [disabled]="probing()" (click)="probe()">
          {{ probing() ? i18n.t('tools.checking') : i18n.t('customApps.detectGithub') }}
        </button>
      </div>

      <div class="grid">
        <input
          type="text"
          class="text-input"
          [attr.aria-label]="i18n.t('customApps.appName')"
          [placeholder]="i18n.t('customApps.appName')"
          [value]="name()"
          (input)="name.set(val($event))"
        />
        <input
          type="text"
          class="text-input"
          [attr.aria-label]="i18n.t('customApps.tagline')"
          [placeholder]="i18n.t('customApps.tagline')"
          [value]="tagline()"
          (input)="tagline.set(val($event))"
        />
        <select
          [attr.aria-label]="i18n.t('tools.category')"
          [value]="category()"
          (change)="category.set($any($event.target).value)"
        >
          <option value="ide">{{ i18n.t('cat.ide') }}</option>
          <option value="diagnostics">{{ i18n.t('cat.diagnostics') }}</option>
          <option value="database">{{ i18n.t('cat.database') }}</option>
          <option value="design">{{ i18n.t('cat.design') }}</option>
          <option value="network">{{ i18n.t('cat.network') }}</option>
          <option value="files">{{ i18n.t('cat.files') }}</option>
        </select>
      </div>

      <div class="grid">
        <input
          type="text"
          class="text-input"
          [attr.aria-label]="i18n.t('customApps.assetPrefix')"
          [placeholder]="i18n.t('customApps.assetPrefix')"
          [value]="assetPrefix()"
          (input)="assetPrefix.set(val($event))"
        />
        <input
          type="text"
          class="text-input"
          [attr.aria-label]="i18n.t('customApps.macAppName')"
          [placeholder]="i18n.t('customApps.macAppName')"
          [value]="macAppName()"
          (input)="macAppName.set(val($event))"
        />
        <button type="button" class="btn-secondary" (click)="addCustomApp()">
          {{ i18n.t('toolSettings.add') }}
        </button>
      </div>

      <div class="actions">
        <button type="button" class="btn-ghost" (click)="exportJson()">
          {{ i18n.t('customApps.copyJson') }}
        </button>
      </div>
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
      h2 {
        margin: 0;
        font-size: 12.5px;
        color: var(--text-secondary);
        font-weight: 600;
      }
      .hint {
        margin: 0;
        font-size: 11.5px;
        color: var(--text-secondary);
      }
      .grid {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .text-input,
      select {
        flex: 1;
        min-width: 110px;
        background: var(--bg-app);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 4px 8px;
        font-size: 12px;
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
      .actions {
        display: flex;
        gap: 5px;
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
        .text-input,
        select {
          min-width: 96px;
          padding: 4px 6px;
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
export class CustomAppsComponent {
  private readonly api = inject(BackendApi);
  private readonly toolsStore = inject(ToolsStore);
  protected readonly i18n = inject(I18nService);

  protected readonly owner = signal('krocon');
  protected readonly repo = signal('');
  protected readonly name = signal('');
  protected readonly tagline = signal('');
  protected readonly category = signal<ToolCategory>('files');
  protected readonly assetPrefix = signal('');
  protected readonly macAppName = signal('');
  protected readonly probing = signal(false);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected val(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  protected async probe(): Promise<void> {
    this.error.set(null);
    this.message.set(null);
    this.probing.set(true);
    try {
      const proposal = await this.api.probeCustomToolGithub(this.owner(), this.repo());
      this.name.set(proposal.name);
      this.tagline.set(proposal.tagline);
      this.assetPrefix.set(proposal.assetPrefix);
      this.macAppName.set(proposal.macAppName);
      this.message.set(
        `Metadaten von ${proposal.owner}/${proposal.repo} erkannt (${proposal.detectedAssetCount} Release-Assets).`,
      );
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    } finally {
      this.probing.set(false);
    }
  }

  protected async addCustomApp(): Promise<void> {
    this.error.set(null);
    this.message.set(null);
    try {
      const created = await this.api.addCustomTool({
        owner: this.owner(),
        repo: this.repo(),
        name: this.name(),
        tagline: this.tagline(),
        category: this.category(),
        assetPrefix: this.assetPrefix(),
        macAppName: this.macAppName(),
      });
      this.repo.set('');
      this.name.set('');
      this.tagline.set('');
      this.assetPrefix.set('');
      this.macAppName.set('');
      this.message.set(`„${created.name}“ wurde dem Katalog hinzugefügt.`);
      await this.toolsStore.load(true);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async exportJson(): Promise<void> {
    this.error.set(null);
    try {
      const json = await this.api.exportCustomCatalogJson();
      await navigator.clipboard?.writeText(json);
      this.message.set('Custom-Katalog als JSON in die Zwischenablage kopiert.');
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }
}
