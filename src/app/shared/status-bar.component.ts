import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { I18nService } from '../core/i18n/i18n.service';
import { isAssertive } from '../core/status/status-logic';
import { StatusService } from '../core/status/status.service';
import { IconComponent, IconName } from './icon.component';

/**
 * Status line: a footer of fixed height at the bottom of the window. It is always there – empty when
 * there is nothing to say – so the content above never moves when a message comes or goes.
 *
 * Both live regions stay in the document all the time (screen readers only announce changes inside
 * a region they already know): confirmations go to `role="status"`, warnings and errors to
 * `role="alert"`.
 */
@Component({
  selector: 'app-status-bar',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer
      class="status-bar"
      [attr.data-kind]="kind()"
      [attr.aria-label]="i18n.t('shell.statusAria')"
    >
      @if (icon(); as name) {
        <span class="status-icon" aria-hidden="true">
          <app-icon [name]="name" [size]="13" />
        </span>
      }
      <span class="status-texts" [attr.title]="status.message()?.text ?? null">
        <span class="status-text" role="status" aria-live="polite">{{ politeText() }}</span>
        <span class="status-text" role="alert">{{ assertiveText() }}</span>
      </span>
      @if (status.message()) {
        <button
          type="button"
          class="status-close"
          [attr.aria-label]="i18n.t('shell.dismissStatus')"
          [title]="i18n.t('shell.dismissStatus')"
          (click)="status.clear()"
        >
          <app-icon name="x" [size]="12" />
        </button>
      }
    </footer>
  `,
  styles: [
    `
      :host {
        display: block;
        flex-shrink: 0;
      }
      .status-bar {
        box-sizing: border-box;
        display: flex;
        align-items: center;
        gap: 6px;
        height: 28px;
        padding: 0 4px 0 10px;
        background: var(--bg-surface);
        border-top: 1px solid var(--border-subtle);
        color: var(--text-secondary);
        font-size: 12px;
        overflow: hidden;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .status-bar[data-kind='info'] {
        background: var(--status-info-bg);
        color: var(--status-info);
      }
      .status-bar[data-kind='warning'] {
        background: var(--status-warning-bg);
        color: var(--status-warning);
      }
      .status-bar[data-kind='error'] {
        background: var(--status-danger-bg);
        color: var(--status-danger);
      }
      .status-icon {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
      }
      /* Both regions share one grid cell: only one of them has text at a time. */
      .status-texts {
        flex: 1;
        min-width: 0;
        display: grid;
      }
      .status-text {
        grid-area: 1 / 1;
        min-width: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .status-close {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        width: 24px;
        height: 24px;
        min-block-size: 24px;
        min-inline-size: 24px;
        padding: 0;
        border: 1px solid transparent;
        border-radius: var(--radius-sm);
        background: transparent;
        color: inherit;
        cursor: pointer;
      }
      .status-close:hover {
        background: color-mix(in oklab, currentColor 14%, transparent);
      }
    `,
  ],
})
export class StatusBarComponent {
  protected readonly status = inject(StatusService);
  protected readonly i18n = inject(I18nService);

  protected readonly kind = computed(() => this.status.message()?.kind ?? 'idle');

  protected readonly icon = computed<IconName | null>(() => {
    const kind = this.status.message()?.kind;
    if (!kind) {
      return null;
    }
    return kind === 'info' ? 'info' : 'alert-circle';
  });

  protected readonly politeText = computed(() => {
    const msg = this.status.message();
    return msg && !isAssertive(msg.kind) ? msg.text : '';
  });

  protected readonly assertiveText = computed(() => {
    const msg = this.status.message();
    return msg && isAssertive(msg.kind) ? msg.text : '';
  });
}
