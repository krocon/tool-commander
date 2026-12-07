import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ThemeMode, WindowMode } from '../../core/models/app.models';
import { SettingsStore } from '../../core/settings/settings.store';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="settings-page" aria-labelledby="settings-heading">
      <h1 id="settings-heading">Einstellungen</h1>

      @if (store.error(); as err) {
        <div class="alert" role="alert">{{ err }}</div>
      }

      <div class="card">
        <h2>Erscheinungsbild & Fenster</h2>

        <div class="row">
          <label for="theme-select">Farbschema</label>
          <select
            id="theme-select"
            [value]="store.settings().theme"
            (change)="onThemeChange($event)"
          >
            <option value="system">System</option>
            <option value="dark">Dunkel</option>
            <option value="light">Hell</option>
          </select>
        </div>

        <div class="row">
          <label for="window-mode-select">Fenster-Modus</label>
          <select
            id="window-mode-select"
            [value]="store.settings().windowMode"
            (change)="onWindowModeChange($event)"
          >
            <option value="popover">Menüleisten-Popover</option>
            <option value="window">Vollfenster</option>
          </select>
        </div>
      </div>

      <div class="card">
        <h2>Katalog & Updates</h2>

        <div class="row">
          <label for="auto-check-toggle">Automatisch nach Updates suchen</label>
          <input
            id="auto-check-toggle"
            type="checkbox"
            [checked]="store.settings().autoCheckUpdates"
            (change)="onBoolChange('autoCheckUpdates', $event)"
          />
        </div>

        <div class="row">
          <label for="interval-select">Prüfintervall</label>
          <select
            id="interval-select"
            [value]="store.settings().updateCheckIntervalMinutes"
            (change)="onIntervalChange($event)"
          >
            <option value="30">Alle 30 Minuten</option>
            <option value="60">Stündlich</option>
            <option value="240">Alle 4 Stunden</option>
            <option value="1440">Täglich</option>
          </select>
        </div>

        <div class="row">
          <label for="companion-toggle">Dev-Commander-Begleit-Apps anzeigen</label>
          <input
            id="companion-toggle"
            type="checkbox"
            [checked]="store.settings().showCompanionTools"
            (change)="onBoolChange('showCompanionTools', $event)"
          />
        </div>

        <div class="row">
          <label for="keep-versions-select">Vorversionen für Rollback behalten</label>
          <select
            id="keep-versions-select"
            [value]="store.settings().keepPreviousVersions"
            (change)="onKeepVersionsChange($event)"
          >
            <option value="0">Keine</option>
            <option value="1">1 Version</option>
            <option value="2">2 Versionen</option>
            <option value="3">3 Versionen</option>
            <option value="5">5 Versionen</option>
          </select>
        </div>
      </div>

      @if (store.appInfo(); as info) {
        <div class="card meta">
          <h2>System</h2>
          <dl>
            <dt>Version</dt>
            <dd>v{{ info.version }} ({{ info.os }}/{{ info.arch }})</dd>
            <dt>Datenverzeichnis</dt>
            <dd class="mono">{{ info.appDataDir }}</dd>
          </dl>
        </div>
      }
    </section>
  `,
  styles: [
    `
      .settings-page {
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      h1 {
        margin: 0;
        font-size: 16px;
      }
      h2 {
        margin: 0 0 10px;
        font-size: 13px;
        color: var(--text-secondary);
        font-weight: 600;
      }
      .card {
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        padding: 12px 14px;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
      }
      select {
        background: var(--bg-app);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 4px 8px;
      }
      input[type='checkbox'] {
        width: 18px;
        height: 18px;
        cursor: pointer;
      }
      .alert {
        padding: 10px 12px;
        border-radius: var(--radius-sm);
        background: var(--status-danger-bg);
        color: var(--status-danger);
      }
      dl {
        margin: 0;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 6px 12px;
      }
      dt {
        color: var(--text-muted);
      }
      dd {
        margin: 0;
        word-break: break-all;
      }
      .mono {
        font-family: var(--font-mono);
        font-size: 11px;
      }
    `,
  ],
})
export class SettingsPage {
  readonly store = inject(SettingsStore);

  onThemeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as ThemeMode;
    void this.store.patch({ theme: value });
  }

  onWindowModeChange(event: Event): void {
    const value = (event.target as HTMLSelectElement).value as WindowMode;
    void this.store.patch({ windowMode: value });
  }

  onBoolChange(key: 'autoCheckUpdates' | 'showCompanionTools', event: Event): void {
    const checked = (event.target as HTMLInputElement).checked;
    void this.store.patch({ [key]: checked });
  }

  onIntervalChange(event: Event): void {
    const minutes = Number((event.target as HTMLSelectElement).value);
    void this.store.patch({ updateCheckIntervalMinutes: minutes });
  }

  onKeepVersionsChange(event: Event): void {
    const count = Number((event.target as HTMLSelectElement).value);
    void this.store.patch({ keepPreviousVersions: count });
  }
}
