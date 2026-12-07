import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { I18nService, TranslationKey } from '../../core/i18n/i18n.service';
import { ActivityEvent, SchedulerStatus } from '../../core/models/app.models';
import { IconComponent } from '../../shared/icon.component';
import { calcProgressPercent, formatBytes, formatSpeed } from './downloads-logic';
import { DownloadsStore } from './downloads.store';

@Component({
  selector: 'app-activity-page',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="activity-page" aria-labelledby="activity-heading">
      <div class="page-head">
        <h1 id="activity-heading">{{ i18n.t('activity.title') }}</h1>
        <div class="head-actions">
          <button type="button" class="btn-ghost" (click)="exportJson()">
            {{ i18n.t('activity.exportJson') }}
          </button>
          <button type="button" class="btn-ghost" (click)="pruneOld()">
            {{ i18n.t('activity.prune30d') }}
          </button>
          <button type="button" class="btn-ghost" (click)="reload()">
            <app-icon name="refresh" [size]="14" />
            <span>{{ i18n.t('activity.reload') }}</span>
          </button>
        </div>
      </div>

      @if (scheduler(); as sched) {
        <div class="scheduler-bar">
          <div class="sched-text">
            <app-icon name="clock" [size]="14" />
            <span>
              {{ i18n.t('activity.autoCheck') }}
              <strong>{{
                sched.running ? i18n.t('activity.active') : i18n.t('activity.paused')
              }}</strong>
              @if (sched.lastCheckAt) {
                · {{ i18n.t('activity.lastCheck') }}
                <span class="mono">{{ sched.lastCheckAt }}</span>
              }
            </span>
          </div>
          <button
            type="button"
            class="btn-secondary"
            [disabled]="triggering()"
            (click)="triggerNow()"
          >
            {{ triggering() ? i18n.t('tools.checking') : i18n.t('activity.checkNow') }}
          </button>
        </div>
      }

      <div class="filter-row">
        <input
          type="search"
          class="search-input"
          [attr.aria-label]="i18n.t('activity.searchAria')"
          [placeholder]="i18n.t('activity.searchPlaceholder')"
          [value]="searchQuery()"
          (input)="onSearch($event)"
        />
        <div class="pills" role="group" [attr.aria-label]="i18n.t('activity.levelFilterAria')">
          @for (lvl of levels; track lvl.id) {
            <button
              type="button"
              class="pill"
              [class.active]="levelFilter() === lvl.id"
              [attr.aria-pressed]="levelFilter() === lvl.id"
              (click)="setLevel(lvl.id)"
            >
              {{ i18n.t(lvl.labelKey) }}
            </button>
          }
        </div>
      </div>

      @if (error(); as err) {
        <div class="alert" role="alert">{{ err }}</div>
      }
      @if (notice(); as msg) {
        <div class="notice" role="status">{{ msg }}</div>
      }

      @if (downloads.jobs().length > 0) {
        <div class="downloads-box">
          <div class="box-head">
            <h2>{{ i18n.t('activity.downloads') }} ({{ downloads.jobs().length }})</h2>
            <button type="button" class="btn-ghost" (click)="downloads.clearFinished()">
              {{ i18n.t('activity.clearFinished') }}
            </button>
          </div>
          <ul class="event-list">
            @for (job of downloads.jobs(); track job.id) {
              <li class="event-row">
                <span
                  class="badge"
                  [attr.data-level]="
                    job.status === 'failed'
                      ? 'error'
                      : job.status === 'completed'
                        ? 'success'
                        : 'info'
                  "
                >
                  {{ job.status }}
                </span>
                <div class="event-body">
                  <div class="event-title">{{ job.assetName }} (v{{ job.version }})</div>
                  <div class="event-detail">
                    {{ fmtBytes(job.downloadedBytes) }} / {{ fmtBytes(job.expectedSize) }}
                    @if (job.status === 'downloading') {
                      · {{ fmtSpeed(job.speedBytesPerSec) }} ({{ getPercent(job) ?? 0 }} %)
                    }
                    @if (job.verification.state === 'verified') {
                      · {{ i18n.t('activity.shaVerified') }}
                    } @else if (job.verification.state === 'unverified') {
                      · {{ i18n.t('activity.shaUnverified') }}
                    } @else if (job.verification.state === 'mismatch') {
                      · {{ i18n.t('activity.shaMismatch') }}
                    }
                    @if (job.error) {
                      · {{ job.error }}
                    }
                  </div>
                </div>
                <div class="dl-actions">
                  @if (job.status === 'downloading' || job.status === 'queued') {
                    <button type="button" class="btn-ghost" (click)="downloads.cancel(job.id)">
                      {{ i18n.t('activity.cancel') }}
                    </button>
                  } @else if (job.status === 'failed' || job.status === 'cancelled') {
                    <button type="button" class="btn-ghost" (click)="downloads.retry(job.id)">
                      {{ i18n.t('activity.retry') }}
                    </button>
                  }
                </div>
              </li>
            }
          </ul>
        </div>
      }

      @if (events().length === 0) {
        <p class="empty">{{ i18n.t('activity.empty') }}</p>
      } @else {
        <ul class="event-list">
          @for (item of events(); track item.id) {
            <li class="event-row">
              <span class="badge" [attr.data-level]="item.level">{{ item.level }}</span>
              <div class="event-body">
                <div class="event-title">{{ item.title }}</div>
                @if (item.detail) {
                  <div class="event-detail">{{ item.detail }}</div>
                }
              </div>
              <time class="event-ts">{{ item.ts }}</time>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: [
    `
      :host {
        display: block;
        container-type: inline-size;
        container-name: activity;
      }
      .activity-page {
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;

        @media (prefers-reduced-motion: no-preference) {
          animation: tc-fade-in 180ms var(--ease-out);
        }
      }
      .page-head,
      .head-actions,
      .scheduler-bar,
      .sched-text,
      .filter-row,
      .pills {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .page-head,
      .scheduler-bar {
        justify-content: space-between;
      }
      h1 {
        margin: 0;
        font-size: 15px;
      }
      .scheduler-bar {
        padding: 7px 10px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        font-size: 12px;
      }
      .search-input {
        flex: 1;
        min-width: 130px;
        background: var(--bg-surface);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 4px 9px;
      }
      .pill {
        border: 1px solid var(--border-subtle);
        background: var(--bg-surface);
        color: var(--text-secondary);
        border-radius: 999px;
        padding: 2px 9px;
        min-block-size: 25px;
        font-size: 11.5px;
        font-weight: 500;
        cursor: pointer;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out),
          border-color var(--dur-fast) var(--ease-out);
      }
      .pill:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .pill.active {
        background: var(--accent-soft);
        color: var(--accent);
        border-color: var(--accent);
      }
      .btn-ghost,
      .btn-secondary {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        border-radius: var(--radius-sm);
        padding: 4px 9px;
        cursor: pointer;
        font-size: 12px;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .btn-ghost {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        color: var(--text-secondary);
      }
      .btn-ghost:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .btn-secondary {
        background: var(--accent);
        color: var(--accent-fg);
        border: 1px solid transparent;
        font-weight: 600;
      }
      .btn-secondary:hover {
        background: var(--accent-hover);
      }
      .alert {
        padding: 7px 10px;
        border-radius: var(--radius-sm);
        background: var(--status-danger-bg);
        color: var(--status-danger);
      }
      .notice {
        padding: 7px 10px;
        border-radius: var(--radius-sm);
        background: var(--status-info-bg);
        color: var(--status-info);
      }
      .empty {
        margin: 20px 0;
        text-align: center;
        color: var(--text-muted);
      }
      .event-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .event-row {
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: start;
        gap: 8px 10px;
        padding: 8px 10px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        transition:
          background-color var(--dur-fast) var(--ease-out),
          border-color var(--dur-fast) var(--ease-out);
      }
      .event-row:hover {
        background: var(--bg-surface-hover);
      }
      .event-body {
        min-width: 0;
      }
      .badge {
        font-size: 10.5px;
        font-weight: 600;
        padding: 1px 7px;
        border-radius: 999px;
        text-transform: uppercase;
        background: var(--status-info-bg);
        color: var(--status-info);
      }
      .badge[data-level='success'] {
        background: var(--status-success-bg);
        color: var(--status-success);
      }
      .badge[data-level='warning'] {
        background: var(--status-warning-bg);
        color: var(--status-warning);
      }
      .badge[data-level='error'] {
        background: var(--status-danger-bg);
        color: var(--status-danger);
      }
      .event-title {
        font-weight: 500;
      }
      .event-detail {
        color: var(--text-secondary);
        font-size: 11.5px;
        word-break: break-word;
      }
      .event-ts,
      .mono {
        color: var(--text-muted);
        font-size: 10.5px;
        font-family: var(--font-mono);
      }
      .downloads-box {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .box-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .box-head h2 {
        margin: 0;
        font-size: 12.5px;
        color: var(--text-secondary);
      }
      .dl-actions {
        display: flex;
        gap: 5px;
      }

      @container activity (max-width: 540px) {
        .activity-page {
          padding: 7px 8px;
          gap: 6px;
        }
        h1 {
          font-size: 14px;
        }
        .head-actions {
          gap: 4px;
        }
        .btn-ghost,
        .btn-secondary {
          padding: 3px 7px;
          font-size: 11px;
          min-block-size: 24px;
        }
        .scheduler-bar {
          padding: 6px 8px;
          font-size: 11.5px;
          gap: 5px;
        }
        .filter-row {
          gap: 5px;
        }
        .search-input {
          padding: 4px 7px;
          font-size: 12px;
        }
        .pill {
          padding: 2px 7px;
          font-size: 11px;
          min-block-size: 23px;
        }
        .event-list {
          gap: 4px;
        }
        .event-row {
          grid-template-columns: auto minmax(0, 1fr);
          padding: 6px 8px;
          gap: 3px 8px;
          border-radius: var(--radius-sm);
        }
        .event-ts {
          grid-column: 2;
          font-size: 10px;
        }
        .dl-actions {
          grid-column: 2;
        }
      }
    `,
  ],
})
export class ActivityPage implements OnInit {
  private readonly api = inject(BackendApi);
  readonly downloads = inject(DownloadsStore);
  readonly i18n = inject(I18nService);

  readonly events = signal<ActivityEvent[]>([]);
  readonly scheduler = signal<SchedulerStatus | null>(null);
  readonly triggering = signal(false);
  readonly searchQuery = signal('');
  readonly levelFilter = signal<string>('');
  readonly error = signal<string | null>(null);
  readonly notice = signal<string | null>(null);

  readonly levels: readonly { id: string; labelKey: TranslationKey }[] = [
    { id: '', labelKey: 'activity.levelAll' },
    { id: 'success', labelKey: 'activity.levelSuccess' },
    { id: 'warning', labelKey: 'activity.levelWarning' },
    { id: 'error', labelKey: 'activity.levelError' },
  ];

  fmtBytes = formatBytes;
  fmtSpeed = formatSpeed;
  getPercent = calcProgressPercent;

  ngOnInit(): void {
    void this.reload();
  }

  async reload(): Promise<void> {
    this.error.set(null);
    try {
      const [list, sched] = await Promise.all([
        this.api.queryActivity({
          level: this.levelFilter() || undefined,
          query: this.searchQuery() || undefined,
          limit: 200,
        }),
        this.api.getSchedulerStatus(),
      ]);
      this.events.set(list);
      this.scheduler.set(sched);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  onSearch(event: Event): void {
    this.searchQuery.set((event.target as HTMLInputElement).value);
    void this.reload();
  }

  setLevel(lvl: string): void {
    this.levelFilter.set(lvl);
    void this.reload();
  }

  async triggerNow(): Promise<void> {
    this.triggering.set(true);
    this.error.set(null);
    try {
      const sum = await this.api.triggerSchedulerNow();
      this.notice.set(`Update-Prüfung abgeschlossen (${sum.updatesAvailable} Updates verfügbar).`);
      await this.reload();
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    } finally {
      this.triggering.set(false);
    }
  }

  async pruneOld(): Promise<void> {
    try {
      const removed = await this.api.clearActivityOlderThan(30);
      this.notice.set(`${removed} ältere Einträge entfernt.`);
      await this.reload();
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }

  async exportJson(): Promise<void> {
    try {
      const saved = await this.api.exportActivityJson();
      if (saved) {
        this.notice.set(`Protokoll exportiert nach ${saved}`);
      }
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }
}
