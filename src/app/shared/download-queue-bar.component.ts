import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { I18nService } from '../core/i18n/i18n.service';
import {
  calcProgressPercent,
  formatBytes,
  formatEta,
  formatSpeed,
} from '../features/activity/downloads-logic';
import { DownloadsStore } from '../features/activity/downloads.store';
import { IconComponent } from './icon.component';

@Component({
  selector: 'app-download-queue-bar',
  standalone: true,
  imports: [RouterLink, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (downloads.activeJobs(); as active) {
      @if (active.length > 0) {
        <footer class="queue-bar" role="status" aria-live="polite">
          @let current = active[0];
          @let pct = getPercent(current);
          <a routerLink="/activity" class="queue-info">
            <app-icon name="download" [size]="14" />
            <span class="queue-name">
              {{ current.assetName }}
              @if (active.length > 1) {
                <span>(+{{ active.length - 1 }})</span>
              }
            </span>
            <span class="queue-meta">
              @if (current.status === 'verifying') {
                {{ i18n.t('activity.verifyingSha') }}
              } @else {
                {{ fmtBytes(current.downloadedBytes) }}
                @if (current.expectedSize > 0) {
                  / {{ fmtBytes(current.expectedSize) }}
                }
                · {{ fmtSpeed(current.speedBytesPerSec) }} · {{ fmtEta(current.etaSeconds) }}
              }
            </span>
          </a>

          <div
            class="progress-track"
            role="progressbar"
            [attr.aria-valuenow]="pct ?? undefined"
            aria-valuemin="0"
            aria-valuemax="100"
          >
            <div class="progress-fill" [style.width.%]="pct ?? 35"></div>
          </div>

          <button
            type="button"
            class="icon-btn"
            [attr.aria-label]="i18n.t('activity.cancelDownloadAria')"
            (click)="downloads.cancel(current.id)"
          >
            <app-icon name="x" [size]="14" />
          </button>
        </footer>
      }
    }
  `,
  styles: [
    `
      :host {
        display: block;
        container-type: inline-size;
      }
      .queue-bar {
        display: grid;
        grid-template-columns: minmax(0, 1fr) minmax(60px, 110px) auto;
        align-items: center;
        gap: 8px;
        padding: 6px 10px;
        background: var(--bg-surface);
        border-top: 1px solid var(--border-subtle);
        font-size: 12px;
      }
      .queue-info {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
        text-decoration: none;
        color: var(--text-primary);
      }
      .queue-name {
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .queue-meta {
        color: var(--text-muted);
        font-family: var(--font-mono);
        font-size: 11px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .progress-track {
        height: 6px;
        border-radius: 999px;
        background: var(--bg-app);
        overflow: hidden;
      }
      .progress-fill {
        height: 100%;
        background: var(--accent);
        transition: width 120ms linear;
      }
      .icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 24px;
        height: 24px;
        min-block-size: 24px;
        min-inline-size: 24px;
        border-radius: var(--radius-sm);
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-secondary);
        cursor: pointer;
      }
      .icon-btn:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }

      @container (max-width: 480px) {
        .queue-bar {
          padding: 5px 8px;
          gap: 6px;
          font-size: 11px;
        }
        .queue-meta {
          display: none;
        }
      }
    `,
  ],
})
export class DownloadQueueBarComponent {
  readonly downloads = inject(DownloadsStore);
  protected readonly i18n = inject(I18nService);

  getPercent = calcProgressPercent;
  fmtBytes = formatBytes;
  fmtSpeed = formatSpeed;
  fmtEta = formatEta;
}
