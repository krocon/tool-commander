import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { I18nService } from '../core/i18n/i18n.service';

export interface ConfirmDialogConfig {
  title: string;
  message: string;
  confirmLabel: string;
  danger?: boolean;
  checkboxLabel?: string;
}

export interface ConfirmDialogResult {
  confirmed: boolean;
  checked: boolean;
}

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialogEl aria-labelledby="confirm-dialog-title" (cancel)="onCancel()">
      @if (config(); as cfg) {
        <div class="confirm-inner">
          <h1 id="confirm-dialog-title">{{ cfg.title }}</h1>
          <p class="confirm-msg">{{ cfg.message }}</p>

          @if (cfg.checkboxLabel) {
            <label class="checkbox-row" for="confirm-extra-checkbox">
              <input
                id="confirm-extra-checkbox"
                type="checkbox"
                [checked]="checked()"
                (change)="onCheckChange($event)"
              />
              <span>{{ cfg.checkboxLabel }}</span>
            </label>
          }

          <div class="confirm-actions">
            <button type="button" class="btn-ghost" autofocus (click)="resolve(false)">
              {{ i18n.t('common.cancel') }}
            </button>
            <button
              type="button"
              [class.btn-danger]="cfg.danger"
              [class.btn-primary]="!cfg.danger"
              (click)="resolve(true)"
            >
              {{ cfg.confirmLabel }}
            </button>
          </div>
        </div>
      }
    </dialog>
  `,
  styles: [
    `
      .confirm-inner {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      h1 {
        margin: 0;
        font-size: 15px;
      }
      .confirm-msg {
        margin: 0;
        color: var(--text-secondary);
        font-size: 13px;
      }
      .checkbox-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 12px;
        color: var(--text-secondary);
        cursor: pointer;
      }
      .confirm-actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 4px;
      }
      .btn-ghost,
      .btn-primary,
      .btn-danger {
        padding: 6px 12px;
        border-radius: var(--radius-sm);
        font-weight: 600;
        cursor: pointer;
        border: 1px solid transparent;
      }
      .btn-ghost {
        background: transparent;
        color: var(--text-secondary);
        border-color: var(--border-strong);
      }
      .btn-primary {
        background: var(--accent);
        color: var(--accent-fg);
      }
      .btn-danger {
        background: var(--status-danger-bg);
        color: var(--status-danger);
        border-color: var(--status-danger);
      }
    `,
  ],
})
export class ConfirmDialogComponent {
  protected readonly i18n = inject(I18nService);
  readonly dialogEl = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  readonly config = signal<ConfirmDialogConfig | null>(null);
  readonly checked = signal(false);
  readonly closed = output<ConfirmDialogResult>();

  private pendingResolve: ((res: ConfirmDialogResult) => void) | null = null;

  open(cfg: ConfirmDialogConfig): Promise<ConfirmDialogResult> {
    this.config.set(cfg);
    this.checked.set(false);
    const el = this.dialogEl()?.nativeElement;
    if (el && !el.open) {
      el.showModal();
    }
    return new Promise<ConfirmDialogResult>((res) => {
      this.pendingResolve = res;
    });
  }

  onCheckChange(event: Event): void {
    this.checked.set((event.target as HTMLInputElement).checked);
  }

  onCancel(): void {
    this.resolve(false);
  }

  resolve(confirmed: boolean): void {
    const el = this.dialogEl()?.nativeElement;
    if (el?.open) {
      el.close();
    }
    const result: ConfirmDialogResult = { confirmed, checked: this.checked() };
    this.closed.emit(result);
    this.pendingResolve?.(result);
    this.pendingResolve = null;
    this.config.set(null);
  }
}
