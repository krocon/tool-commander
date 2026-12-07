import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';

import { I18nService } from '../../core/i18n/i18n.service';
import { ReleaseChannel, ToolOverview, ToolPreference } from '../../core/models/tool.models';
import { validateEnvEntry } from '../settings/storage-logic';
import { ToolsStore } from './tools.store';

@Component({
  selector: 'app-tool-settings-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <details class="tool-settings">
      <summary>{{ i18n.t('toolSettings.summary') }}</summary>

      <div class="ts-body">
        <div class="ts-row">
          <label [for]="'ch-' + overview().tool.id">{{ i18n.t('toolSettings.channel') }}</label>
          <select
            [id]="'ch-' + overview().tool.id"
            [value]="overview().preference.channel"
            (change)="onChannelChange($event)"
          >
            <option value="stable">Stable</option>
            <option value="prerelease">Pre-release</option>
          </select>
        </div>

        <div class="ts-row">
          <label [for]="'au-' + overview().tool.id">{{ i18n.t('toolSettings.autoUpdate') }}</label>
          <input
            [id]="'au-' + overview().tool.id"
            type="checkbox"
            [checked]="overview().preference.autoUpdate"
            (change)="onAutoUpdateChange($event)"
          />
        </div>

        <div class="ts-row">
          <label [for]="'kv-' + overview().tool.id">{{
            i18n.t('toolSettings.rollbackDepth')
          }}</label>
          <select
            [id]="'kv-' + overview().tool.id"
            [value]="keepValue()"
            (change)="onKeepChange($event)"
          >
            <option value="default">{{ i18n.t('toolSettings.globalDefault') }}</option>
            <option value="0">{{ i18n.t('toolSettings.none') }}</option>
            <option value="1">{{ i18n.t('toolSettings.oneVersion') }}</option>
            <option value="2">{{ i18n.t('toolSettings.nVersions', { count: 2 }) }}</option>
            <option value="3">{{ i18n.t('toolSettings.nVersions', { count: 3 }) }}</option>
            <option value="5">{{ i18n.t('toolSettings.nVersions', { count: 5 }) }}</option>
          </select>
        </div>

        <div class="ts-stack">
          <label [for]="'alias-' + overview().tool.id">{{ i18n.t('toolSettings.cliAlias') }}</label>
          <div class="ts-inline">
            <input
              [id]="'alias-' + overview().tool.id"
              type="text"
              class="ts-input"
              [value]="aliasDraft()"
              [placeholder]="overview().tool.defaultCliAlias"
              (input)="onAliasInput($event)"
            />
            <button type="button" class="ts-btn" (click)="saveAlias()">
              {{ i18n.t('toolSettings.save') }}
            </button>
          </div>
        </div>

        <div class="ts-stack">
          <label [for]="'arg-' + overview().tool.id">{{ i18n.t('toolSettings.customArgs') }}</label>
          <div class="ts-inline">
            <input
              [id]="'arg-' + overview().tool.id"
              type="text"
              class="ts-input"
              [placeholder]="i18n.t('toolSettings.argPlaceholder')"
              [value]="argDraft()"
              (input)="onArgInput($event)"
            />
            <button type="button" class="ts-btn" (click)="addArg()">
              {{ i18n.t('toolSettings.add') }}
            </button>
          </div>
          @if (overview().preference.customArgs.length > 0) {
            <ul class="chip-list">
              @for (arg of overview().preference.customArgs; track $index) {
                <li class="chip">
                  <span class="mono">{{ arg }}</span>
                  <button
                    type="button"
                    class="chip-rm"
                    [attr.aria-label]="arg"
                    (click)="removeArg($index)"
                  >
                    ×
                  </button>
                </li>
              }
            </ul>
          }
        </div>

        <div class="ts-stack">
          <span class="ts-label">{{ i18n.t('toolSettings.envVars') }}</span>
          <div class="ts-inline">
            <input
              type="text"
              class="ts-input"
              [attr.aria-label]="i18n.t('toolSettings.envKeyAria')"
              placeholder="KEY"
              [value]="envKeyDraft()"
              (input)="onEnvKeyInput($event)"
            />
            <input
              type="text"
              class="ts-input"
              [attr.aria-label]="i18n.t('toolSettings.envValAria')"
              placeholder="VALUE"
              [value]="envValDraft()"
              (input)="onEnvValInput($event)"
            />
            <button type="button" class="ts-btn" (click)="addEnv()">+</button>
          </div>
          @if (envError(); as err) {
            <p class="ts-err" role="alert">{{ err }}</p>
          }
          @if ((overview().preference.customEnv ?? []).length > 0) {
            <ul class="chip-list">
              @for (pair of overview().preference.customEnv ?? []; track pair[0]) {
                <li class="chip">
                  <span class="mono">{{ pair[0] }}={{ pair[1] }}</span>
                  <button
                    type="button"
                    class="chip-rm"
                    [attr.aria-label]="pair[0]"
                    (click)="removeEnv(pair[0])"
                  >
                    ×
                  </button>
                </li>
              }
            </ul>
          }
        </div>

        <div class="ts-actions">
          <button type="button" class="ts-btn" (click)="store.openAppDataDir(overview().tool.id)">
            {{ i18n.t('toolSettings.openAppData') }}
          </button>
          <button
            type="button"
            class="ts-btn"
            (click)="store.pruneInactiveForTool(overview().tool.id)"
          >
            {{ i18n.t('toolSettings.pruneOld') }}
          </button>
          @if (overview().tool.isCustom) {
            <button
              type="button"
              class="ts-btn danger"
              (click)="store.deleteCustomTool(overview().tool.id)"
            >
              {{ i18n.t('toolSettings.deleteCustom') }}
            </button>
          }
        </div>
      </div>
    </details>
  `,
  styles: [
    `
      .tool-settings {
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        background: var(--bg-app);
        padding: 7px 9px;
      }
      summary {
        cursor: pointer;
        font-size: 12px;
        font-weight: 600;
        color: var(--text-secondary);
      }
      .ts-body {
        margin-top: 8px;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ts-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        font-size: 12px;
      }
      .ts-stack {
        display: flex;
        flex-direction: column;
        gap: 4px;
        font-size: 12px;
      }
      .ts-label {
        color: var(--text-secondary);
      }
      .ts-inline {
        display: flex;
        gap: 5px;
      }
      .ts-input,
      select {
        background: var(--bg-surface);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 4px 7px;
        font-size: 12px;
      }
      .ts-input {
        flex: 1;
        min-width: 60px;
      }
      .ts-btn {
        background: var(--bg-surface);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 3px 8px;
        font-size: 11px;
        cursor: pointer;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .ts-btn:hover {
        background: var(--bg-surface-hover);
      }
      .ts-btn.danger {
        color: var(--status-danger);
      }
      .chip-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-sm);
        padding: 2px 6px;
        font-size: 11px;
      }
      .chip-rm {
        border: none;
        background: transparent;
        cursor: pointer;
        padding: 0 2px;
        min-block-size: 18px;
        min-inline-size: 18px;
        color: var(--text-secondary);
      }
      .ts-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
        padding-top: 3px;
      }
      .ts-err {
        margin: 0;
        font-size: 11px;
        color: var(--status-danger);
      }
      .mono {
        font-family: var(--font-mono);
      }
    `,
  ],
})
export class ToolSettingsPanelComponent {
  readonly overview = input.required<ToolOverview>();
  protected readonly store = inject(ToolsStore);
  protected readonly i18n = inject(I18nService);

  protected readonly argDraft = signal('');
  protected readonly envKeyDraft = signal('');
  protected readonly envValDraft = signal('');
  protected readonly envError = signal<string | null>(null);
  protected readonly aliasOverride = signal<string | null>(null);

  protected readonly aliasDraft = computed(
    () => this.aliasOverride() ?? this.overview().preference.cliAlias ?? '',
  );

  protected readonly keepValue = computed(() => {
    const val = this.overview().preference.keepVersionsOverride;
    return val === null || val === undefined ? 'default' : String(val);
  });

  protected onChannelChange(event: Event): void {
    const channel = (event.target as HTMLSelectElement).value as ReleaseChannel;
    void this.savePatch({ channel });
  }

  protected onAutoUpdateChange(event: Event): void {
    const autoUpdate = (event.target as HTMLInputElement).checked;
    void this.savePatch({ autoUpdate });
  }

  protected onKeepChange(event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    const keepVersionsOverride = raw === 'default' ? null : Number.parseInt(raw, 10);
    void this.savePatch({ keepVersionsOverride });
  }

  protected onAliasInput(event: Event): void {
    this.aliasOverride.set((event.target as HTMLInputElement).value);
  }

  protected saveAlias(): void {
    const trimmed = this.aliasDraft().trim();
    this.aliasOverride.set(null);
    void this.savePatch({ cliAlias: trimmed.length > 0 ? trimmed : null });
  }

  protected onArgInput(event: Event): void {
    this.argDraft.set((event.target as HTMLInputElement).value);
  }

  protected addArg(): void {
    const val = this.argDraft().trim();
    if (!val) {
      return;
    }
    const next = [...this.overview().preference.customArgs, val];
    this.argDraft.set('');
    void this.savePatch({ customArgs: next });
  }

  protected removeArg(idx: number): void {
    const next = this.overview().preference.customArgs.filter((_, i) => i !== idx);
    void this.savePatch({ customArgs: next });
  }

  protected onEnvKeyInput(event: Event): void {
    this.envKeyDraft.set((event.target as HTMLInputElement).value);
  }

  protected onEnvValInput(event: Event): void {
    this.envValDraft.set((event.target as HTMLInputElement).value);
  }

  protected addEnv(): void {
    const key = this.envKeyDraft().trim();
    const val = this.envValDraft();
    const err = validateEnvEntry(key, val);
    if (err) {
      this.envError.set(err);
      return;
    }
    this.envError.set(null);
    const existing = (this.overview().preference.customEnv ?? []).filter(([k]) => k !== key);
    const next: [string, string][] = [...existing, [key, val]];
    this.envKeyDraft.set('');
    this.envValDraft.set('');
    void this.savePatch({ customEnv: next });
  }

  protected removeEnv(key: string): void {
    const next = (this.overview().preference.customEnv ?? []).filter(([k]) => k !== key);
    void this.savePatch({ customEnv: next });
  }

  private async savePatch(patch: Partial<ToolPreference>): Promise<void> {
    const current = this.overview().preference;
    await this.store.updatePreference({
      ...current,
      customEnv: current.customEnv ?? [],
      keepVersionsOverride: current.keepVersionsOverride ?? null,
      cliAlias: current.cliAlias ?? null,
      ...patch,
    });
  }
}
