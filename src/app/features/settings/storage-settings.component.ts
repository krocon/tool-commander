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
import { StorageBreakdown } from '../../core/models/storage.models';
import { formatBytes } from '../activity/downloads-logic';
import { computeStorageShares } from './storage-logic';

@Component({
  selector: 'app-storage-settings',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="card">
      <div class="head-row">
        <h2>{{ i18n.t('storage.title') }}</h2>
        <button type="button" class="btn-ghost" [disabled]="loading()" (click)="refresh()">
          {{ loading() ? i18n.t('storage.analyzing') : i18n.t('storage.recalculate') }}
        </button>
      </div>

      @if (message(); as msg) {
        <p class="status-msg" role="status">{{ msg }}</p>
      }
      @if (error(); as err) {
        <p class="err-msg" role="alert">{{ err }}</p>
      }

      @if (breakdown(); as b) {
        <div class="summary-grid">
          <div class="stat">
            <span class="stat-label">{{ i18n.t('storage.activeApps') }}</span>
            <strong>{{ fmtBytes(b.activeAppsBytes) }}</strong>
          </div>
          <div class="stat">
            <span class="stat-label">{{ i18n.t('storage.rollbackVersions') }}</span>
            <strong>{{ fmtBytes(b.inactiveVersionsBytes) }}</strong>
          </div>
          <div class="stat">
            <span class="stat-label"
              >{{ i18n.t('storage.downloadCache') }} ({{ b.downloadCacheFileCount }})</span
            >
            <strong>{{ fmtBytes(b.downloadCacheBytes) }}</strong>
          </div>
          <div class="stat">
            <span class="stat-label">{{ i18n.t('storage.totalManaged') }}</span>
            <strong>{{ fmtBytes(b.totalManagedBytes) }}</strong>
          </div>
        </div>

        @if (b.totalManagedBytes > 0) {
          <div class="bar" role="img" [attr.aria-label]="i18n.t('storage.title')">
            <span class="seg active" [style.width.%]="shares().activePercent"></span>
            <span class="seg inactive" [style.width.%]="shares().inactivePercent"></span>
            <span class="seg cache" [style.width.%]="shares().cachePercent"></span>
          </div>
        }

        <div class="actions">
          <button
            type="button"
            class="btn-ghost"
            [disabled]="b.downloadCacheBytes === 0"
            (click)="clearCache()"
          >
            {{ i18n.t('storage.clearCache') }}
          </button>
          <button
            type="button"
            class="btn-ghost"
            [disabled]="b.inactiveVersionsBytes === 0"
            (click)="pruneAll()"
          >
            {{ i18n.t('storage.pruneAll') }}
          </button>
        </div>

        @if (b.perTool.length > 0) {
          <ul class="tool-usage">
            @for (item of b.perTool; track item.toolId) {
              <li>
                <div>
                  <strong>{{ item.toolName }}</strong>
                  <span class="sub">
                    {{ i18n.t('tools.active') }} {{ fmtBytes(item.activeBytes) }} ·
                    {{ fmtBytes(item.inactiveBytes) }} ({{ item.inactiveVersionCount }})
                    @if (item.appDataBytes > 0) {
                      · {{ fmtBytes(item.appDataBytes) }}
                    }
                  </span>
                </div>
                @if (item.inactiveVersionCount > 0) {
                  <button type="button" class="btn-link" (click)="pruneTool(item.toolId)">
                    {{ i18n.t('storage.clean') }}
                  </button>
                }
              </li>
            }
          </ul>
        }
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
      h2 {
        margin: 0;
        font-size: 12.5px;
        color: var(--text-secondary);
        font-weight: 600;
      }
      .summary-grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(112px, 1fr));
        gap: 6px;
      }
      .stat {
        background: var(--bg-app);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-sm);
        padding: 6px 8px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        font-size: 12px;
      }
      .stat-label {
        font-size: 10.5px;
        color: var(--text-secondary);
      }
      .bar {
        display: flex;
        height: 7px;
        border-radius: 999px;
        overflow: hidden;
        background: var(--bg-app);
      }
      .seg.active {
        background: var(--accent);
      }
      .seg.inactive {
        background: var(--status-warning);
      }
      .seg.cache {
        background: var(--text-muted);
      }
      .actions {
        display: flex;
        gap: 5px;
        flex-wrap: wrap;
      }
      .btn-ghost {
        background: transparent;
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 4px 9px;
        cursor: pointer;
        font-size: 12px;
        color: var(--text-secondary);
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .btn-ghost:hover:not(:disabled) {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .btn-ghost:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      .btn-link {
        border: none;
        background: transparent;
        color: var(--accent);
        cursor: pointer;
        font-size: 12px;
      }
      .tool-usage {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .tool-usage li {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 5px 8px;
        background: var(--bg-app);
        border-radius: var(--radius-sm);
        font-size: 12px;
      }
      .sub {
        display: block;
        font-size: 11px;
        color: var(--text-secondary);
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
        .summary-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 5px;
        }
        .stat {
          padding: 5px 7px;
          font-size: 11.5px;
        }
        .btn-ghost {
          padding: 3px 8px;
          font-size: 11.5px;
        }
      }
    `,
  ],
})
export class StorageSettingsComponent implements OnInit {
  private readonly api = inject(BackendApi);
  protected readonly i18n = inject(I18nService);

  protected readonly loading = signal(false);
  protected readonly breakdown = signal<StorageBreakdown | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly shares = computed(() => {
    const b = this.breakdown();
    return b ? computeStorageShares(b) : { activePercent: 0, inactivePercent: 0, cachePercent: 0 };
  });

  ngOnInit(): void {
    void this.refresh();
  }

  protected fmtBytes(bytes: number): string {
    return formatBytes(bytes);
  }

  protected async refresh(): Promise<void> {
    this.loading.set(true);
    this.error.set(null);
    try {
      this.breakdown.set(await this.api.analyzeStorage());
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    } finally {
      this.loading.set(false);
    }
  }

  protected async clearCache(): Promise<void> {
    this.error.set(null);
    try {
      const res = await this.api.clearDownloadCache();
      this.message.set(
        `Cache geleert: ${res.removedItems} Dateien (${formatBytes(res.freedBytes)} freigegeben).`,
      );
      await this.refresh();
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async pruneAll(): Promise<void> {
    this.error.set(null);
    try {
      const res = await this.api.pruneInactiveVersions();
      this.message.set(
        `${res.removedItems} Vorversionen entfernt (${formatBytes(res.freedBytes)} freigegeben).`,
      );
      await this.refresh();
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  protected async pruneTool(toolId: string): Promise<void> {
    this.error.set(null);
    try {
      const res = await this.api.pruneInactiveVersions(toolId);
      this.message.set(
        `${res.removedItems} Vorversionen bereinigt (${formatBytes(res.freedBytes)} freigegeben).`,
      );
      await this.refresh();
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }
}
