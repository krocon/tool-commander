import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { ThemeDefinition } from '../../core/theme/builtin-themes';
import { thumbCssVars } from './theme-picker-logic';

@Component({
  selector: 'app-theme-thumb',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    'aria-hidden': 'true',
    '[style]': 'vars()',
  },
  template: `
    <div class="t-topbar">
      <span class="t-brand"></span>
      <span class="t-tabs">
        <span class="t-tab active"></span>
        <span class="t-tab"></span>
        <span class="t-tab"></span>
      </span>
      <span class="t-dot"></span>
    </div>
    <div class="t-body">
      <div class="t-list">
        <div class="t-search"></div>
        <div class="t-row selected">
          <span class="t-icon accent"></span>
          <span class="t-lines">
            <span class="t-line w65"></span>
            <span class="t-line muted w45"></span>
          </span>
          <span class="t-btn"></span>
        </div>
        <div class="t-row">
          <span class="t-icon success"></span>
          <span class="t-lines">
            <span class="t-line w55"></span>
            <span class="t-line muted w40"></span>
          </span>
          <span class="t-pill"></span>
        </div>
      </div>
      <div class="t-detail">
        <span class="t-line w70"></span>
        <span class="t-line muted w55"></span>
        <span class="t-badge"></span>
        <span class="t-line muted w60"></span>
      </div>
    </div>
  `,
  styles: [
    `
      :host {
        display: flex;
        flex-direction: column;
        width: 100%;
        height: 100%;
        overflow: hidden;
        border-radius: var(--radius-sm);
        background: var(--thumb-bg-app);
        border: 1px solid var(--thumb-border-subtle);
        forced-color-adjust: none;
      }
      .t-topbar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        height: 12px;
        padding: 0 5px;
        background: var(--thumb-bg-surface);
        border-bottom: 1px solid var(--thumb-border-subtle);
        flex-shrink: 0;
      }
      .t-brand {
        width: 7px;
        height: 7px;
        border-radius: 2px;
        background: var(--thumb-accent);
      }
      .t-tabs {
        display: flex;
        align-items: center;
        gap: 3px;
      }
      .t-tab {
        width: 14px;
        height: 5px;
        border-radius: 2px;
        background: var(--thumb-text-muted);
        opacity: 0.45;
      }
      .t-tab.active {
        width: 18px;
        height: 7px;
        background: var(--thumb-accent-soft);
        box-shadow: inset 0 -1.5px 0 var(--thumb-accent);
        opacity: 1;
      }
      .t-dot {
        width: 5px;
        height: 5px;
        border-radius: 50%;
        background: var(--thumb-text-secondary);
        opacity: 0.6;
      }
      .t-body {
        flex: 1;
        min-height: 0;
        display: grid;
        grid-template-columns: 1.5fr 0.9fr;
        gap: 1px;
        background: var(--thumb-border-subtle);
      }
      .t-list {
        background: var(--thumb-bg-app);
        padding: 3px 4px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 2.5px;
        min-width: 0;
      }
      .t-search {
        height: 6px;
        border-radius: 2px;
        background: var(--thumb-bg-surface);
        border: 1px solid var(--thumb-border-strong);
        opacity: 0.85;
      }
      .t-row {
        display: flex;
        align-items: center;
        gap: 4px;
        padding: 2.5px 4px;
        border-radius: 3px;
        background: var(--thumb-bg-surface);
        border: 1px solid var(--thumb-border-subtle);
      }
      .t-row.selected {
        border-color: var(--thumb-accent);
        background: var(--thumb-bg-surface-hover);
      }
      .t-icon {
        width: 9px;
        height: 9px;
        border-radius: 2px;
        flex-shrink: 0;
      }
      .t-icon.accent {
        background: var(--thumb-accent);
      }
      .t-icon.success {
        background: var(--thumb-status-success);
      }
      .t-lines {
        flex: 1;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .t-line {
        display: block;
        height: 3px;
        border-radius: 2px;
        background: var(--thumb-text-primary);
        opacity: 0.88;
      }
      .t-line.muted {
        height: 2px;
        background: var(--thumb-text-muted);
        opacity: 0.72;
      }
      .t-btn {
        width: 14px;
        height: 7px;
        border-radius: 2px;
        background: var(--thumb-accent);
        flex-shrink: 0;
      }
      .t-pill {
        width: 12px;
        height: 6px;
        border-radius: 999px;
        background: var(--thumb-status-success-bg);
        border: 1px solid var(--thumb-status-success);
        flex-shrink: 0;
      }
      .t-detail {
        background: var(--thumb-bg-surface);
        padding: 5px 4px;
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-width: 0;
      }
      .t-badge {
        width: 60%;
        height: 6px;
        border-radius: 999px;
        background: var(--thumb-accent-soft);
        border: 1px solid var(--thumb-accent);
      }
      .w40 {
        width: 40%;
      }
      .w45 {
        width: 45%;
      }
      .w55 {
        width: 55%;
      }
      .w60 {
        width: 60%;
      }
      .w65 {
        width: 65%;
      }
      .w70 {
        width: 70%;
      }
    `,
  ],
})
export class ThemeThumbComponent {
  readonly theme = input.required<Pick<ThemeDefinition, 'tokens'>>();
  protected readonly vars = computed(() => thumbCssVars(this.theme()));
}
