import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  inject,
  viewChild,
} from '@angular/core';

import { ActionService } from '../../core/actions/action.service';
import { I18nService, TranslationKey } from '../../core/i18n/i18n.service';
import { IconComponent } from '../../shared/icon.component';
import { ToolsStore } from '../tools/tools.store';
import { ProjectFilterMode, shortenHomePath } from './projects-logic';
import { ProjectsStore } from './projects.store';

@Component({
  selector: 'app-projects-page',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="projects-page" aria-labelledby="projects-heading">
      <h1 id="projects-heading" class="visually-hidden">{{ i18n.t('nav.projects') }}</h1>

      <div class="toolbar">
        <div class="search-box">
          <app-icon name="search" [size]="14" />
          <input
            #searchInput
            type="search"
            class="search-input"
            [attr.aria-label]="i18n.t('projects.searchAria')"
            [placeholder]="i18n.t('projects.searchPlaceholder')"
            [value]="store.searchQuery()"
            (input)="onSearch($event)"
          />
        </div>
        <button type="button" class="btn-secondary" (click)="store.addRootViaPicker()">
          <app-icon name="plus" [size]="14" />
          <span>{{ i18n.t('projects.addFolder') }}</span>
        </button>
        <button
          type="button"
          class="icon-btn"
          [attr.aria-label]="i18n.t('projects.rescanAria')"
          (click)="store.load(true)"
        >
          <app-icon name="refresh" [size]="14" />
        </button>
      </div>

      <div class="filter-bar" role="group" [attr.aria-label]="i18n.t('projects.filterAria')">
        @for (mode of filterModes; track mode.id) {
          <button
            type="button"
            class="pill"
            [class.active]="store.filterMode() === mode.id"
            [attr.aria-pressed]="store.filterMode() === mode.id"
            (click)="store.filterMode.set(mode.id)"
          >
            {{ i18n.t(mode.labelKey) }}
          </button>
        }
      </div>

      @if (store.roots().length > 0) {
        <div class="roots-bar">
          @for (root of store.roots(); track root.id) {
            <span class="root-chip">
              <app-icon name="folder" [size]="12" />
              <span class="mono">{{ shorten(root.path) }}</span>
              <button
                type="button"
                class="chip-close"
                [attr.aria-label]="root.path"
                (click)="store.removeRoot(root.id)"
              >
                <app-icon name="x" [size]="11" />
              </button>
            </span>
          }
        </div>
      }

      @if (store.error(); as err) {
        <div class="banner error" role="alert">{{ err }}</div>
      }
      @if (store.notice(); as note) {
        <div class="banner info" role="status">{{ note }}</div>
      }

      @if (store.loading() && store.entries().length === 0) {
        <p class="empty-msg">{{ i18n.t('projects.scanning') }}</p>
      } @else if (store.filtered().length === 0) {
        <div class="empty-card">
          <p>{{ i18n.t('projects.emptyHint') }}</p>
          <button type="button" class="btn-primary" (click)="store.addRootViaPicker()">
            <app-icon name="plus" [size]="14" />
            <span>{{ i18n.t('projects.addRootBtn') }}</span>
          </button>
        </div>
      } @else {
        <ul class="project-list">
          @for (entry of store.filtered(); track entry.path) {
            <li class="project-row">
              <button
                type="button"
                class="row-main"
                (click)="store.open(entry.path, entry.defaultToolId)"
              >
                <img [src]="iconForTool(entry.defaultToolId)" alt="" width="28" height="28" />
                <span class="row-text">
                  <span class="row-top">
                    <span class="proj-name">{{ entry.name }}</span>
                    @if (entry.gitBranch) {
                      <span class="branch-badge">
                        <app-icon name="git-branch" [size]="11" />
                        <span>{{ entry.gitBranch }}</span>
                      </span>
                    }
                  </span>
                  <span class="proj-path mono" [title]="entry.path">{{ shorten(entry.path) }}</span>
                </span>
              </button>

              <div class="row-actions">
                <select
                  class="tool-select"
                  [attr.aria-label]="i18n.t('projects.defaultToolFor', { name: entry.name })"
                  [value]="entry.defaultToolId"
                  (change)="onToolSelect(entry.path, $event)"
                >
                  @for (t of toolsStore.tools(); track t.tool.id) {
                    @if (t.tool.parentToolId === null) {
                      <option [value]="t.tool.id">{{ t.tool.name }}</option>
                    }
                  }
                </select>
                <button
                  type="button"
                  class="icon-btn"
                  [class.pinned]="entry.pinned"
                  [attr.aria-pressed]="entry.pinned"
                  [attr.aria-label]="
                    entry.pinned
                      ? entry.name + ' ' + i18n.t('tools.unpin')
                      : entry.name + ' ' + i18n.t('tools.pin')
                  "
                  (click)="store.togglePin(entry)"
                >
                  <app-icon [name]="entry.pinned ? 'pin-off' : 'pin'" [size]="14" />
                </button>
                <button
                  type="button"
                  class="icon-btn"
                  [attr.aria-label]="i18n.t('projects.revealInFinder', { name: entry.name })"
                  (click)="store.reveal(entry.path)"
                >
                  <app-icon name="folder-open" [size]="14" />
                </button>
              </div>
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
        container-name: projects;
      }
      .projects-page {
        padding: 10px 12px;
        display: flex;
        flex-direction: column;
        gap: 8px;

        @media (prefers-reduced-motion: no-preference) {
          animation: tc-fade-in 180ms var(--ease-out);
        }
      }
      .toolbar {
        display: flex;
        gap: 6px;
        align-items: center;
        min-width: 0;
        flex-shrink: 0;
      }
      .search-box {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 7px;
        padding: 0 9px;
        background: var(--bg-surface);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        min-height: 30px;
        color: var(--text-muted);
        transition: border-color var(--dur-fast) var(--ease-out);
      }
      .search-box:focus-within {
        border-color: var(--focus-ring);
      }
      .search-input {
        flex: 1;
        border: none;
        background: transparent;
        color: var(--text-primary);
        outline: none;
        min-width: 0;
      }
      .filter-bar,
      .roots-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 5px;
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
        white-space: nowrap;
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
      .root-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 2px 7px;
        border-radius: var(--radius-sm);
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        font-size: 11px;
        color: var(--text-secondary);
        max-width: 100%;
      }
      .root-chip .mono {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .chip-close {
        border: none;
        background: transparent;
        color: var(--text-muted);
        cursor: pointer;
        padding: 0;
        min-block-size: 18px;
        min-inline-size: 18px;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .banner {
        padding: 7px 10px;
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
      .empty-card {
        padding: 22px 14px;
        text-align: center;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 9px;
      }
      .empty-msg {
        text-align: center;
        color: var(--text-muted);
        padding: 20px 0;
      }
      .project-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .project-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 6px 9px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        transition:
          background-color var(--dur-fast) var(--ease-out),
          border-color var(--dur-fast) var(--ease-out);
      }
      .project-row:hover {
        background: var(--bg-surface-hover);
        border-color: var(--border-strong);
      }
      .row-main {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: center;
        gap: 9px;
        border: none;
        background: transparent;
        text-align: left;
        cursor: pointer;
        padding: 0;
      }
      .row-main img {
        border-radius: 6px;
        object-fit: contain;
        flex-shrink: 0;
      }
      .row-text {
        display: flex;
        flex-direction: column;
        min-width: 0;
        gap: 1px;
      }
      .row-top {
        display: flex;
        align-items: center;
        gap: 5px;
        flex-wrap: nowrap;
        min-width: 0;
      }
      .proj-name {
        font-weight: 600;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
      }
      .branch-badge {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-family: var(--font-mono);
        font-size: 10.5px;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--accent-soft);
        color: var(--accent);
        white-space: nowrap;
        flex-shrink: 0;
        max-width: 150px;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .proj-path {
        color: var(--text-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .row-actions {
        display: flex;
        align-items: center;
        gap: 3px;
        flex-shrink: 0;
      }
      .tool-select {
        background: var(--bg-app);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        padding: 3px 6px;
        font-size: 11px;
        max-width: 120px;
      }
      .btn-primary,
      .btn-secondary {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 4px 10px;
        border-radius: var(--radius-sm);
        font-weight: 600;
        font-size: 12px;
        cursor: pointer;
        border: 1px solid transparent;
        white-space: nowrap;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .btn-primary {
        background: var(--accent);
        color: var(--accent-fg);
      }
      .btn-primary:hover {
        background: var(--accent-hover);
      }
      .btn-secondary {
        background: var(--bg-surface);
        color: var(--text-primary);
        border-color: var(--border-strong);
      }
      .btn-secondary:hover {
        background: var(--bg-surface-hover);
      }
      .icon-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 26px;
        height: 26px;
        border-radius: var(--radius-sm);
        border: 1px solid transparent;
        background: transparent;
        color: var(--text-secondary);
        cursor: pointer;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .icon-btn:hover {
        background: var(--bg-app);
        color: var(--text-primary);
      }
      .icon-btn.pinned {
        color: var(--accent);
      }
      .mono {
        font-family: var(--font-mono);
        font-size: 11px;
      }

      @container projects (max-width: 540px) {
        .projects-page {
          padding: 7px 8px;
          gap: 5px;
        }
        .toolbar {
          gap: 4px;
        }
        .search-box {
          min-height: 28px;
          padding: 0 8px;
          font-size: 12px;
        }
        .btn-secondary {
          padding: 4px 8px;
          font-size: 11.5px;
          min-block-size: 28px;
        }
        .filter-bar,
        .roots-bar {
          gap: 4px;
        }
        .pill {
          padding: 2px 8px;
          font-size: 11px;
          min-block-size: 23px;
        }
        .root-chip {
          padding: 1px 6px;
          font-size: 10.5px;
        }
        .project-list {
          gap: 3px;
        }
        .project-row {
          padding: 5px 7px;
          gap: 5px;
          border-radius: var(--radius-sm);
        }
        .row-main {
          gap: 7px;
        }
        .row-main img {
          width: 22px;
          height: 22px;
        }
        .proj-name {
          font-size: 12.5px;
        }
        .branch-badge {
          font-size: 10px;
          padding: 0 5px;
          max-width: 92px;
        }
        .proj-path {
          font-size: 10.5px;
        }
        .tool-select {
          max-width: 92px;
          padding: 2px 4px;
          font-size: 10.5px;
        }
        .icon-btn {
          width: 24px;
          height: 24px;
          min-block-size: 24px;
          min-inline-size: 24px;
        }
      }
    `,
  ],
})
export class ProjectsPage implements OnInit {
  readonly store = inject(ProjectsStore);
  readonly toolsStore = inject(ToolsStore);
  readonly i18n = inject(I18nService);
  private readonly actions = inject(ActionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  readonly filterModes: readonly { id: ProjectFilterMode; labelKey: TranslationKey }[] = [
    { id: 'all', labelKey: 'projects.filterAll' },
    { id: 'pinned', labelKey: 'projects.filterPinned' },
    { id: 'git', labelKey: 'projects.filterGit' },
  ];

  ngOnInit(): void {
    void this.toolsStore.load();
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

  onSearch(event: Event): void {
    this.store.searchQuery.set((event.target as HTMLInputElement).value);
  }

  onToolSelect(path: string, event: Event): void {
    const toolId = (event.target as HTMLSelectElement).value;
    void this.store.setPreferredTool(path, toolId);
  }

  iconForTool(toolId: string): string {
    return this.toolsStore.tools().find((t) => t.tool.id === toolId)?.tool.iconKey ?? 'icon.svg';
  }

  shorten = shortenHomePath;
}
