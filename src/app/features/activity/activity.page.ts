import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';

import { BackendApi } from '../../core/api/backend-api';
import { AppError } from '../../core/errors/app-error';
import { ActivityEvent } from '../../core/models/app.models';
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
        <h1 id="activity-heading">Aktivitäten</h1>
        <button type="button" class="btn-ghost" (click)="reload()">
          <app-icon name="refresh" [size]="14" />
          <span>Aktualisieren</span>
        </button>
      </div>

      @if (error(); as err) {
        <div class="alert" role="alert">{{ err }}</div>
      }

      @if (downloads.jobs().length > 0) {
        <div class="downloads-box">
          <div class="box-head">
            <h2>Downloads ({{ downloads.jobs().length }})</h2>
            <button type="button" class="btn-ghost" (click)="downloads.clearFinished()">
              Abgeschlossene leeren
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
                      · SHA-256 verifiziert
                    } @else if (job.verification.state === 'unverified') {
                      · Ungeprüft (keine SHA256SUMS.txt)
                    } @else if (job.verification.state === 'mismatch') {
                      · SHA-256-Fehler!
                    }
                    @if (job.error) {
                      · {{ job.error }}
                    }
                  </div>
                </div>
                <div class="dl-actions">
                  @if (job.status === 'downloading' || job.status === 'queued') {
                    <button type="button" class="btn-ghost" (click)="downloads.cancel(job.id)">
                      Abbrechen
                    </button>
                  } @else if (job.status === 'failed' || job.status === 'cancelled') {
                    <button type="button" class="btn-ghost" (click)="downloads.retry(job.id)">
                      Wiederholen
                    </button>
                  }
                </div>
              </li>
            }
          </ul>
        </div>
      }

      @if (events().length === 0) {
        <p class="empty">Noch keine Einträge im Aktivitätsprotokoll.</p>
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
      .activity-page {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      .page-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      h1 {
        margin: 0;
        font-size: 15px;
      }
      .btn-ghost {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-sm);
        padding: 4px 10px;
        cursor: pointer;
      }
      .btn-ghost:hover {
        background: var(--bg-surface-hover);
      }
      .alert {
        padding: 10px 12px;
        border-radius: var(--radius-sm);
        background: var(--status-danger-bg);
        color: var(--status-danger);
      }
      .empty {
        margin: 24px 0;
        text-align: center;
        color: var(--text-muted);
      }
      .event-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .event-row {
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: start;
        gap: 10px;
        padding: 10px 12px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
      }
      .badge {
        font-size: 11px;
        font-weight: 600;
        padding: 2px 7px;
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
        font-size: 12px;
      }
      .event-ts {
        color: var(--text-muted);
        font-size: 11px;
        font-family: var(--font-mono);
      }
      .downloads-box {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .box-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
      }
      .box-head h2 {
        margin: 0;
        font-size: 13px;
        color: var(--text-secondary);
      }
      .dl-actions {
        display: flex;
        gap: 6px;
      }
    `,
  ],
})
export class ActivityPage implements OnInit {
  private readonly api = inject(BackendApi);
  readonly downloads = inject(DownloadsStore);

  readonly events = signal<ActivityEvent[]>([]);
  readonly error = signal<string | null>(null);

  fmtBytes = formatBytes;
  fmtSpeed = formatSpeed;
  getPercent = calcProgressPercent;

  ngOnInit(): void {
    void this.reload();
  }

  async reload(): Promise<void> {
    this.error.set(null);
    try {
      const list = await this.api.listActivity(100, 0);
      this.events.set(list);
    } catch (err: unknown) {
      this.error.set(AppError.fromUnknown(err).message);
    }
  }
}
