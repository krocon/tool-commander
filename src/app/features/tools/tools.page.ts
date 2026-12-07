import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { ActionService } from '../../core/actions/action.service';
import { ToolOverview } from '../../core/models/tool.models';
import { IconComponent } from '../../shared/icon.component';
import { CATEGORY_OPTIONS, CategoryFilter, categoryLabel } from './tools-logic';
import { ToolsStore } from './tools.store';

@Component({
  selector: 'app-tools-page',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(keydown)': 'onListKeydown($event)',
  },
  template: `
    <div class="tools-layout">
      <section class="list-pane" aria-labelledby="tools-heading">
        <h1 id="tools-heading" class="visually-hidden">Tools</h1>

        <div class="toolbar">
          <div class="search-box">
            <app-icon name="search" [size]="14" />
            <input
              #searchInput
              type="search"
              class="search-input"
              aria-label="Tools durchsuchen"
              placeholder="Tools suchen… (⌘K)"
              [value]="store.searchQuery()"
              (input)="onSearchInput($event)"
            />
          </div>
          <button
            type="button"
            class="icon-btn"
            aria-label="Lokale Installationen neu scannen"
            [disabled]="store.loading()"
            (click)="store.load(true)"
          >
            <app-icon name="refresh" [size]="15" />
          </button>
        </div>

        <div class="category-bar" role="group" aria-label="Kategorien">
          @for (cat of categories; track cat.id) {
            <button
              type="button"
              class="pill"
              [class.active]="store.selectedCategory() === cat.id"
              [attr.aria-pressed]="store.selectedCategory() === cat.id"
              (click)="selectCategory(cat.id)"
            >
              {{ cat.label }}
            </button>
          }
        </div>

        @if (store.error(); as err) {
          <div class="banner error" role="alert">{{ err }}</div>
        }
        @if (store.notice(); as note) {
          <div class="banner info" role="status">{{ note }}</div>
        }

        @if (store.loading() && store.tools().length === 0) {
          <p class="empty-msg">Scanne lokale Apps…</p>
        } @else if (store.grouped().flat.length === 0) {
          <p class="empty-msg">Keine passenden Tools für diese Filter gefunden.</p>
        } @else {
          @if (store.grouped().installed.length > 0) {
            <h2 class="group-title">Installiert ({{ store.grouped().installed.length }})</h2>
            <ul class="tool-list">
              @for (entry of store.grouped().installed; track entry.tool.id) {
                <li
                  class="tool-row"
                  [class.selected]="store.selectedTool()?.tool.id === entry.tool.id"
                >
                  <button
                    type="button"
                    class="row-main"
                    (click)="selectTool(entry)"
                    (dblclick)="store.launch(entry.tool.id)"
                  >
                    <span class="app-icon-wrap">
                      <img [src]="entry.tool.iconKey" alt="" width="34" height="34" />
                      @if (entry.isRunning) {
                        <span class="running-dot" title="Läuft"></span>
                        <span class="visually-hidden">Läuft</span>
                      }
                    </span>
                    <span class="row-text">
                      <span class="row-top">
                        <span class="tool-name">{{ entry.tool.name }}</span>
                        @if (entry.activeInstallation; as active) {
                          <span class="ver-badge">v{{ active.version }}</span>
                          <span class="source-tag">
                            {{ active.source === 'managed' ? 'Verwaltet' : 'Lokal' }}
                          </span>
                        }
                      </span>
                      <span class="tool-tagline">{{ entry.tool.tagline }}</span>
                    </span>
                  </button>

                  <div class="row-actions">
                    <button
                      type="button"
                      class="btn-primary"
                      [attr.aria-label]="entry.tool.name + ' öffnen'"
                      (click)="store.launch(entry.tool.id)"
                    >
                      Öffnen
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      [class.pinned]="entry.preference.pinned"
                      [attr.aria-pressed]="entry.preference.pinned"
                      [attr.aria-label]="
                        entry.preference.pinned
                          ? entry.tool.name + ' lösen'
                          : entry.tool.name + ' anheften'
                      "
                      (click)="store.togglePin(entry.tool.id, !entry.preference.pinned)"
                    >
                      <app-icon [name]="entry.preference.pinned ? 'pin-off' : 'pin'" [size]="14" />
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      [attr.aria-label]="'Details zu ' + entry.tool.name"
                      (click)="openDetail(entry)"
                    >
                      <app-icon name="chevron-right" [size]="15" />
                    </button>
                  </div>
                </li>
              }
            </ul>
          }

          @if (store.grouped().available.length > 0) {
            <h2 class="group-title">Verfügbar ({{ store.grouped().available.length }})</h2>
            <ul class="tool-list">
              @for (entry of store.grouped().available; track entry.tool.id) {
                <li
                  class="tool-row"
                  [class.selected]="store.selectedTool()?.tool.id === entry.tool.id"
                >
                  <button type="button" class="row-main" (click)="selectTool(entry)">
                    <span class="app-icon-wrap">
                      <img [src]="entry.tool.iconKey" alt="" width="34" height="34" />
                    </span>
                    <span class="row-text">
                      <span class="row-top">
                        <span class="tool-name">{{ entry.tool.name }}</span>
                        <span class="cat-tag">{{ getCategoryLabel(entry.tool.category) }}</span>
                      </span>
                      <span class="tool-tagline">{{ entry.tool.tagline }}</span>
                    </span>
                  </button>

                  <div class="row-actions">
                    <button
                      type="button"
                      class="btn-secondary"
                      [attr.aria-label]="'GitHub-Repository von ' + entry.tool.name + ' öffnen'"
                      (click)="store.openRepo(entry.tool.id)"
                    >
                      GitHub
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      [class.pinned]="entry.preference.pinned"
                      [attr.aria-pressed]="entry.preference.pinned"
                      [attr.aria-label]="
                        entry.preference.pinned
                          ? entry.tool.name + ' lösen'
                          : entry.tool.name + ' anheften'
                      "
                      (click)="store.togglePin(entry.tool.id, !entry.preference.pinned)"
                    >
                      <app-icon [name]="entry.preference.pinned ? 'pin-off' : 'pin'" [size]="14" />
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      [attr.aria-label]="'Details zu ' + entry.tool.name"
                      (click)="openDetail(entry)"
                    >
                      <app-icon name="chevron-right" [size]="15" />
                    </button>
                  </div>
                </li>
              }
            </ul>
          }
        }
      </section>

      @if (store.selectedTool(); as detail) {
        <aside
          class="detail-pane"
          [class.mobile-open]="mobileDetailOpen()"
          aria-label="Tool-Details"
        >
          <div class="detail-head">
            <button
              type="button"
              class="btn-ghost mobile-back"
              (click)="mobileDetailOpen.set(false)"
            >
              Zurück
            </button>
            <div class="detail-title-row">
              <img [src]="detail.tool.iconKey" alt="" width="44" height="44" class="detail-icon" />
              <div>
                <h2>{{ detail.tool.name }}</h2>
                <p class="detail-repo">
                  {{ detail.tool.githubOwner }}/{{ detail.tool.githubRepo }}
                </p>
              </div>
            </div>
          </div>

          <p class="detail-desc">{{ detail.tool.description }}</p>

          <div class="detail-actions">
            @if (detail.activeInstallation) {
              <button type="button" class="btn-primary" (click)="store.launch(detail.tool.id)">
                <app-icon name="play" [size]="14" />
                <span>Öffnen</span>
              </button>
              <button type="button" class="btn-ghost" (click)="store.reveal(detail.tool.id)">
                <app-icon name="folder-open" [size]="14" />
                <span>Im Finder zeigen</span>
              </button>
            }
            <button type="button" class="btn-ghost" (click)="store.openRepo(detail.tool.id)">
              <app-icon name="external-link" [size]="14" />
              <span>GitHub</span>
            </button>
          </div>

          <dl class="detail-meta">
            <dt>Kategorie</dt>
            <dd>{{ getCategoryLabel(detail.tool.category) }}</dd>
            <dt>Bundle-ID</dt>
            <dd class="mono">{{ detail.tool.bundleIdentifier }}</dd>
            <dt>Status</dt>
            <dd>
              @if (detail.isRunning) {
                Läuft (PID {{ detail.runningPids.join(', ') }})
              } @else if (detail.activeInstallation) {
                Installiert (v{{ detail.activeInstallation.version }})
              } @else {
                Nicht lokal installiert
              }
            </dd>
            @if (detail.activeInstallation; as active) {
              <dt>Pfad</dt>
              <dd class="mono">{{ active.installPath }}</dd>
            }
          </dl>
        </aside>
      }
    </div>
  `,
  styles: [
    `
      .tools-layout {
        display: grid;
        grid-template-columns: 1fr;
        height: 100%;
        position: relative;
      }
      @media (min-width: 820px) {
        .tools-layout {
          grid-template-columns: minmax(380px, 1.3fr) minmax(300px, 0.9fr);
        }
      }
      .list-pane {
        padding: 12px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .toolbar {
        display: flex;
        gap: 6px;
        align-items: center;
      }
      .search-box {
        flex: 1;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 0 10px;
        background: var(--bg-surface);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        min-height: 32px;
        color: var(--text-muted);
      }
      .search-input {
        flex: 1;
        border: none;
        background: transparent;
        color: var(--text-primary);
        outline: none;
        min-width: 0;
      }
      .category-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
      }
      .pill {
        border: 1px solid var(--border-subtle);
        background: var(--bg-surface);
        color: var(--text-secondary);
        border-radius: 999px;
        padding: 2px 10px;
        font-size: 12px;
        cursor: pointer;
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
      .banner {
        padding: 8px 10px;
        border-radius: var(--radius-sm);
        font-size: 12px;
      }
      .banner.error {
        background: var(--status-danger-bg);
        color: var(--status-danger);
      }
      .banner.info {
        background: var(--status-info-bg);
        color: var(--status-info);
      }
      .group-title {
        margin: 6px 2px 2px;
        font-size: 11px;
        text-transform: uppercase;
        letter-spacing: 0.05em;
        color: var(--text-muted);
      }
      .tool-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .tool-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 8px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
      }
      .tool-row:hover {
        background: var(--bg-surface-hover);
      }
      .tool-row.selected {
        border-color: var(--accent);
      }
      .row-main {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 10px;
        border: none;
        background: transparent;
        text-align: left;
        padding: 2px;
        cursor: pointer;
      }
      .app-icon-wrap {
        position: relative;
        width: 34px;
        height: 34px;
        flex-shrink: 0;
        display: grid;
        place-items: center;
      }
      .app-icon-wrap img {
        border-radius: 7px;
        object-fit: contain;
      }
      .running-dot {
        position: absolute;
        right: -2px;
        bottom: -2px;
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: var(--status-success);
        border: 2px solid var(--bg-surface);
      }
      .row-text {
        display: flex;
        flex-direction: column;
        min-width: 0;
        gap: 2px;
      }
      .row-top {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
      }
      .tool-name {
        font-weight: 600;
        color: var(--text-primary);
      }
      .ver-badge {
        font-family: var(--font-mono);
        font-size: 11px;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--accent-soft);
        color: var(--accent);
      }
      .source-tag,
      .cat-tag {
        font-size: 11px;
        color: var(--text-muted);
      }
      .tool-tagline {
        font-size: 12px;
        color: var(--text-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .row-actions {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      .btn-primary,
      .btn-secondary,
      .btn-ghost {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        border-radius: var(--radius-sm);
        cursor: pointer;
        font-size: 12px;
        font-weight: 600;
        border: 1px solid transparent;
      }
      .btn-primary {
        background: var(--accent);
        color: var(--accent-fg);
      }
      .btn-primary:hover {
        background: var(--accent-hover);
      }
      .btn-secondary {
        background: var(--bg-app);
        color: var(--text-primary);
        border-color: var(--border-strong);
      }
      .btn-secondary:hover {
        background: var(--bg-surface-hover);
      }
      .btn-ghost {
        background: transparent;
        color: var(--text-secondary);
        border-color: var(--border-subtle);
      }
      .btn-ghost:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 28px;
        height: 28px;
        border-radius: var(--radius-sm);
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-secondary);
        cursor: pointer;
      }
      .icon-btn:hover {
        background: var(--bg-app);
        color: var(--text-primary);
      }
      .icon-btn.pinned {
        color: var(--accent);
      }
      .empty-msg {
        text-align: center;
        color: var(--text-muted);
        padding: 32px 12px;
      }
      .detail-pane {
        border-left: 1px solid var(--border-subtle);
        background: var(--bg-surface);
        padding: 16px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 14px;
      }
      .mobile-back {
        display: none;
        align-self: flex-start;
      }
      @media (max-width: 819px) {
        .detail-pane {
          display: none;
          position: absolute;
          inset: 0;
          border-left: none;
          z-index: 10;
        }
        .detail-pane.mobile-open {
          display: flex;
        }
        .mobile-back {
          display: inline-flex;
        }
      }
      .detail-head {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .detail-title-row {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      .detail-title-row h2 {
        margin: 0;
        font-size: 16px;
      }
      .detail-repo {
        margin: 2px 0 0;
        font-size: 12px;
        font-family: var(--font-mono);
        color: var(--text-muted);
      }
      .detail-icon {
        border-radius: 10px;
        object-fit: contain;
      }
      .detail-desc {
        margin: 0;
        color: var(--text-secondary);
      }
      .detail-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .detail-meta {
        margin: 0;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 8px 12px;
        font-size: 12px;
      }
      .detail-meta dt {
        color: var(--text-muted);
      }
      .detail-meta dd {
        margin: 0;
        word-break: break-word;
      }
      .mono {
        font-family: var(--font-mono);
        font-size: 11px;
      }
    `,
  ],
})
export class ToolsPage implements OnInit {
  readonly store = inject(ToolsStore);
  private readonly actions = inject(ActionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = CATEGORY_OPTIONS;
  readonly mobileDetailOpen = signal(false);
  readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');

  ngOnInit(): void {
    void this.store.load();

    const cleanups = [
      this.actions.register('FOCUS_SEARCH', () => {
        this.searchInput()?.nativeElement.focus();
      }),
      this.actions.register('REFRESH_ALL', () => this.store.load(true)),
    ];
    this.destroyRef.onDestroy(() => {
      for (const cleanup of cleanups) {
        cleanup();
      }
    });
  }

  onSearchInput(event: Event): void {
    this.store.searchQuery.set((event.target as HTMLInputElement).value);
  }

  selectCategory(cat: CategoryFilter): void {
    this.store.selectedCategory.set(cat);
  }

  selectTool(entry: ToolOverview): void {
    this.store.selectedToolId.set(entry.tool.id);
  }

  openDetail(entry: ToolOverview): void {
    this.store.selectedToolId.set(entry.tool.id);
    this.mobileDetailOpen.set(true);
  }

  getCategoryLabel = categoryLabel;

  onListKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.store.moveSelection(1);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.store.moveSelection(-1);
    } else if (event.key === 'Enter' && document.activeElement?.tagName !== 'BUTTON') {
      const selected = this.store.selectedTool();
      if (selected?.activeInstallation) {
        event.preventDefault();
        void this.store.launch(selected.tool.id);
      }
    }
  }
}
