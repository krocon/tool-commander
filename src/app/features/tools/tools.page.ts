import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  OnInit,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { ActionService } from '../../core/actions/action.service';
import { BackendApi } from '../../core/api/backend-api';
import { I18nService, TranslationKey } from '../../core/i18n/i18n.service';
import { ToolRelease } from '../../core/models/release.models';
import {
  CatalogTool,
  InstalledVersion,
  ToolOverview,
  localizedToolDescription,
  localizedToolTagline,
} from '../../core/models/tool.models';
import { ConfirmDialogComponent } from '../../shared/confirm-dialog.component';
import { IconComponent } from '../../shared/icon.component';
import { MarkdownViewComponent } from '../../shared/markdown-view.component';
import { formatBytes } from '../activity/downloads-logic';
import {
  CATEGORY_OPTIONS,
  CategoryFilter,
  findConflictingExternalInstallations,
  isExternalConflicting,
} from './tools-logic';
import { ToolSettingsPanelComponent } from './tool-settings-panel';
import { ToolsStore } from './tools.store';

@Component({
  selector: 'app-tools-page',
  standalone: true,
  imports: [
    IconComponent,
    MarkdownViewComponent,
    ConfirmDialogComponent,
    ToolSettingsPanelComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(keydown)': 'onListKeydown($event)',
  },
  template: `
    <div class="tools-layout">
      <section class="list-pane" aria-labelledby="tools-heading">
        <h1 id="tools-heading" class="visually-hidden">{{ i18n.t('nav.tools') }}</h1>

        <div class="toolbar">
          <div class="search-box">
            <app-icon name="search" [size]="14" />
            <input
              #searchInput
              type="search"
              class="search-input"
              [attr.aria-label]="i18n.t('tools.searchAria')"
              [placeholder]="i18n.t('tools.searchPlaceholder')"
              [value]="store.searchQuery()"
              (input)="onSearchInput($event)"
            />
          </div>
          <button
            type="button"
            class="btn-secondary refresh-btn"
            [disabled]="store.refreshingReleases()"
            [attr.aria-label]="
              store.refreshingReleases() ? i18n.t('tools.checking') : i18n.t('tools.checkReleases')
            "
            [title]="
              store.refreshingReleases() ? i18n.t('tools.checking') : i18n.t('tools.checkReleases')
            "
            (click)="store.refreshReleases(false)"
          >
            <app-icon name="refresh" [size]="14" [class.spinning]="store.refreshingReleases()" />
            <span class="refresh-label">{{
              store.refreshingReleases() ? i18n.t('tools.checking') : i18n.t('tools.checkReleases')
            }}</span>
          </button>
        </div>

        <div class="category-bar" role="group" [attr.aria-label]="i18n.t('tools.categoriesAria')">
          @for (cat of categories; track cat.id) {
            <button
              type="button"
              class="pill"
              [class.active]="store.selectedCategory() === cat.id"
              [attr.aria-pressed]="store.selectedCategory() === cat.id"
              (click)="selectCategory(cat.id)"
            >
              {{ getCategoryLabel(cat.id) }}
            </button>
          }
        </div>

        @if (store.updatesAvailable().length > 0) {
          <div class="banner update" role="status">
            <span>
              <strong>{{ store.updatesAvailable().length }}</strong>
              {{
                store.updatesAvailable().length === 1
                  ? i18n.t('tools.updateAvailableOne')
                  : i18n.t('tools.updateAvailableMany')
              }}
            </span>
            @if (bannerUpdating()) {
              <span class="updating-label">
                <app-icon name="refresh" [size]="12" class="spinning" />
                <span>{{ i18n.t('tools.updating') }}</span>
              </span>
            } @else {
              <button type="button" class="btn-primary" (click)="store.updateAll()">
                {{ i18n.t('tools.updateAll') }}
              </button>
            }
          </div>
        }

        @if (store.loading() && store.tools().length === 0) {
          <p class="empty-msg">{{ i18n.t('tools.scanning') }}</p>
        } @else if (store.grouped().flat.length === 0) {
          <p class="empty-msg">{{ i18n.t('tools.emptyFilter') }}</p>
        } @else {
          @if (store.grouped().installed.length > 0) {
            <h2 class="group-title">
              {{ i18n.t('tools.installed') }} ({{ store.grouped().installed.length }})
            </h2>
            <ul class="tool-list">
              @for (entry of store.grouped().installed; track entry.tool.id) {
                @let busy = store.activeInstallByTool()[entry.tool.id];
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
                        <span class="running-dot" [title]="i18n.t('tools.running')"></span>
                        <span class="visually-hidden">{{ i18n.t('tools.running') }}</span>
                      }
                    </span>
                    <span class="row-text">
                      <span class="row-top">
                        <span class="tool-name">{{ entry.tool.name }}</span>
                        @if (entry.updateStatus.status === 'updateAvailable') {
                          <span class="ver-badge update-badge">
                            v{{ entry.updateStatus.current }} → v{{ entry.updateStatus.latest }}
                          </span>
                        } @else if (entry.activeInstallation; as active) {
                          <span class="ver-badge">v{{ active.version }}</span>
                        }
                      </span>
                      <span class="tool-tagline">
                        {{ busy ? busy.message : getToolTagline(entry.tool) }}
                      </span>
                    </span>
                  </button>

                  <div class="row-actions">
                    @if (busy) {
                      <span class="busy-tag">{{ busy.phase }}</span>
                    } @else if (entry.updateStatus.status === 'updateAvailable') {
                      <button
                        type="button"
                        class="btn-primary"
                        [disabled]="store.updatingAll()"
                        [attr.aria-label]="entry.tool.name + ' ' + i18n.t('tools.update')"
                        (click)="store.update(entry.tool.id)"
                      >
                        {{ i18n.t('tools.update') }}
                      </button>
                      <button
                        type="button"
                        class="icon-btn update-launch-btn"
                        [attr.aria-label]="entry.tool.name + ' ' + i18n.t('tools.open')"
                        (click)="store.launch(entry.tool.id)"
                      >
                        <app-icon name="play" [size]="14" />
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="btn-tonal"
                        [attr.aria-label]="entry.tool.name + ' ' + i18n.t('tools.open')"
                        (click)="store.launch(entry.tool.id)"
                      >
                        {{ i18n.t('tools.open') }}
                      </button>
                    }
                    <button
                      type="button"
                      class="icon-btn"
                      [class.pinned]="entry.preference.pinned"
                      [attr.aria-pressed]="entry.preference.pinned"
                      [attr.aria-label]="
                        entry.preference.pinned
                          ? entry.tool.name + ' ' + i18n.t('tools.unpin')
                          : entry.tool.name + ' ' + i18n.t('tools.pin')
                      "
                      (click)="store.togglePin(entry.tool.id, !entry.preference.pinned)"
                    >
                      <app-icon [name]="entry.preference.pinned ? 'pin-off' : 'pin'" [size]="14" />
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      [attr.aria-label]="i18n.t('tools.detailsFor', { name: entry.tool.name })"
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
            <h2 class="group-title">
              {{ i18n.t('tools.available') }} ({{ store.grouped().available.length }})
            </h2>
            <ul class="tool-list">
              @for (entry of store.grouped().available; track entry.tool.id) {
                @let busy = store.activeInstallByTool()[entry.tool.id];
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
                        @if (entry.updateStatus.status === 'notInstalled') {
                          <span class="ver-badge">v{{ entry.updateStatus.latest }}</span>
                        } @else if (entry.updateStatus.status === 'noReleasePublished') {
                          <span class="muted-tag">{{ i18n.t('tools.noReleaseYet') }}</span>
                        } @else {
                          <span class="cat-tag">{{ getCategoryLabel(entry.tool.category) }}</span>
                        }
                      </span>
                      <span class="tool-tagline">
                        {{ busy ? busy.message : getToolTagline(entry.tool) }}
                      </span>
                    </span>
                  </button>

                  <div class="row-actions">
                    @if (busy) {
                      <span class="busy-tag">{{ busy.phase }}</span>
                    } @else if (entry.latestRelease?.assets?.primaryAsset) {
                      <button
                        type="button"
                        class="btn-tonal"
                        [attr.aria-label]="entry.tool.name + ' ' + i18n.t('tools.install')"
                        (click)="store.install(entry.tool.id)"
                      >
                        {{ i18n.t('tools.install') }}
                      </button>
                    } @else {
                      <button
                        type="button"
                        class="btn-secondary"
                        [attr.aria-label]="entry.tool.name + ' GitHub'"
                        (click)="store.openRepo(entry.tool.id)"
                      >
                        GitHub
                      </button>
                    }
                    <button
                      type="button"
                      class="icon-btn"
                      [class.pinned]="entry.preference.pinned"
                      [attr.aria-pressed]="entry.preference.pinned"
                      [attr.aria-label]="
                        entry.preference.pinned
                          ? entry.tool.name + ' ' + i18n.t('tools.unpin')
                          : entry.tool.name + ' ' + i18n.t('tools.pin')
                      "
                      (click)="store.togglePin(entry.tool.id, !entry.preference.pinned)"
                    >
                      <app-icon [name]="entry.preference.pinned ? 'pin-off' : 'pin'" [size]="14" />
                    </button>
                    <button
                      type="button"
                      class="icon-btn"
                      [attr.aria-label]="i18n.t('tools.detailsFor', { name: entry.tool.name })"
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
          [attr.aria-label]="i18n.t('tools.detailsAria')"
        >
          <div class="detail-head">
            <button
              type="button"
              class="btn-ghost mobile-back"
              (click)="mobileDetailOpen.set(false)"
            >
              {{ i18n.t('tools.back') }}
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

          <p class="detail-desc">{{ getToolDescription(detail.tool) }}</p>

          @let detailBusy = store.activeInstallByTool()[detail.tool.id];
          <div class="detail-actions">
            @if (detailBusy) {
              <span class="updating-label detail-updating">
                <app-icon name="refresh" [size]="12" class="spinning" />
                <span>{{
                  detail.updateStatus.status === 'updateAvailable'
                    ? i18n.t('tools.updating')
                    : detailBusy.message
                }}</span>
              </span>
            } @else if (detail.updateStatus.status === 'updateAvailable') {
              <button
                type="button"
                class="btn-primary"
                [disabled]="store.updatingAll()"
                (click)="store.update(detail.tool.id)"
              >
                <app-icon name="download" [size]="14" />
                <span>{{
                  i18n.t('tools.updateToVersion', { version: detail.updateStatus.latest })
                }}</span>
              </button>
            }
            @if (detail.activeInstallation) {
              <button
                type="button"
                [class]="
                  detail.updateStatus.status === 'updateAvailable' ? 'btn-ghost' : 'btn-primary'
                "
                (click)="store.launch(detail.tool.id)"
              >
                <app-icon name="play" [size]="14" />
                <span>{{ i18n.t('tools.open') }}</span>
              </button>
              <button type="button" class="btn-ghost" (click)="store.reveal(detail.tool.id)">
                <app-icon name="folder-open" [size]="14" />
                <span>{{ i18n.t('tools.revealInFinder') }}</span>
              </button>
            } @else if (!detailBusy && detail.latestRelease?.assets?.primaryAsset) {
              <button type="button" class="btn-primary" (click)="store.install(detail.tool.id)">
                <app-icon name="download" [size]="14" />
                <span>{{ i18n.t('tools.install') }}</span>
              </button>
            }
            @if (detail.latestRelease; as latest) {
              <button type="button" class="btn-ghost" (click)="openReleaseNotes(latest)">
                <app-icon name="info" [size]="14" />
                <span>{{ i18n.t('tools.whatsNewBtn') }}</span>
              </button>
            }
            <button type="button" class="btn-ghost" (click)="store.openRepo(detail.tool.id)">
              <app-icon name="external-link" [size]="14" />
              <span>GitHub</span>
            </button>
          </div>

          @if (store.devWorkspacesByTool()[detail.tool.id]; as devInfo) {
            <div class="dev-box">
              <div class="release-main">
                <span class="ver-badge">DEV · {{ devInfo.branch ?? 'git' }}</span>
                @if (devInfo.localVersion) {
                  <span class="mono">v{{ devInfo.localVersion }}</span>
                }
              </div>
              <div class="mono muted-tag">{{ devInfo.repoPath }}</div>
              @if (devInfo.localBundlePath) {
                <button
                  type="button"
                  class="btn-secondary"
                  (click)="store.launchLocalDev(detail.tool.id)"
                >
                  {{ i18n.t('tools.launchLocalBuild') }}
                </button>
              }
            </div>
          }

          @for (ext of conflictingExternals(detail); track ext.installPath) {
            <div class="conflict-box" role="status">
              <div class="conflict-head">
                <app-icon name="shield-alert" [size]="15" />
                <strong>{{ i18n.t('tools.externalConflictTitle') }}</strong>
              </div>
              <p class="conflict-msg">
                {{
                  i18n.t('tools.externalConflictMessage', {
                    version: ext.version,
                    path: ext.installPath,
                    activeVersion: detail.activeInstallation?.version ?? '',
                  })
                }}
              </p>
              <div class="conflict-actions">
                @if (detail.activeInstallation; as active) {
                  <button
                    type="button"
                    class="btn-primary"
                    (click)="store.syncExternal(detail.tool.id, ext.installPath)"
                  >
                    {{ i18n.t('tools.syncExternal', { version: active.version }) }}
                  </button>
                }
                <button
                  type="button"
                  class="btn-ghost"
                  (click)="confirmRemoveExternal(detail, ext)"
                >
                  {{ i18n.t('tools.removeExternal') }}
                </button>
              </div>
            </div>
          }

          @if (detail.installations.length > 0) {
            <div class="releases-block">
              <h3>{{ i18n.t('tools.installedVersions') }} ({{ detail.installations.length }})</h3>
              <ul class="release-list">
                @for (inst of detail.installations; track inst.installPath + inst.version) {
                  <li class="release-item">
                    <div class="release-main">
                      <span class="ver-badge">v{{ inst.version }}</span>
                      @if (inst.isActive) {
                        <span class="active-tag">{{ i18n.t('tools.active') }}</span>
                      }
                      <span class="muted-tag">
                        {{
                          inst.source === 'managed'
                            ? i18n.t('tools.managed')
                            : i18n.t('tools.external')
                        }}
                        @if (inst.sizeBytes > 0) {
                          · {{ fmtBytes(inst.sizeBytes) }}
                        }
                        @if (inst.codeSigned === false) {
                          · {{ i18n.t('tools.unsigned') }}
                        }
                      </span>
                    </div>
                    <div class="release-sub">
                      <button
                        type="button"
                        class="btn-link"
                        (click)="store.launch(detail.tool.id, inst.version)"
                      >
                        {{ i18n.t('tools.open') }}
                      </button>
                      @if (inst.source === 'managed' && !inst.isActive) {
                        <button
                          type="button"
                          class="btn-link"
                          (click)="store.switchVersion(detail.tool.id, inst.version)"
                        >
                          {{ i18n.t('tools.rollbackActivate') }}
                        </button>
                      }
                      @if (inst.source === 'managed') {
                        <button
                          type="button"
                          class="btn-link danger"
                          (click)="confirmUninstall(detail, inst)"
                        >
                          {{ i18n.t('tools.remove') }}
                        </button>
                      } @else if (inst.source === 'external') {
                        @if (
                          isConflicting(inst, detail.activeInstallation) &&
                          detail.activeInstallation
                        ) {
                          <button
                            type="button"
                            class="btn-link"
                            (click)="store.syncExternal(detail.tool.id, inst.installPath)"
                          >
                            {{
                              i18n.t('tools.syncExternal', {
                                version: detail.activeInstallation.version,
                              })
                            }}
                          </button>
                        }
                        <button
                          type="button"
                          class="btn-link danger"
                          (click)="confirmRemoveExternal(detail, inst)"
                        >
                          {{ i18n.t('tools.remove') }}
                        </button>
                      }
                    </div>
                  </li>
                }
              </ul>
            </div>
          }

          <div class="releases-block">
            <h3>
              {{ i18n.t('tools.availableReleases') }} ({{ store.selectedToolReleases().length }})
            </h3>
            @if (store.selectedToolReleases().length === 0) {
              <p class="empty-inline">
                @if (detail.updateStatus.status === 'noReleasePublished') {
                  {{ i18n.t('tools.noReleaseGithub') }}
                } @else {
                  {{ i18n.t('tools.noCachedReleases') }}
                }
              </p>
            } @else {
              <ul class="release-list">
                @for (rel of store.selectedToolReleases(); track rel.tagName) {
                  <li class="release-item">
                    <div class="release-main">
                      <span class="ver-badge">v{{ rel.version }}</span>
                      @if (rel.isPrerelease) {
                        <span class="pre-tag">{{ i18n.t('tools.prerelease') }}</span>
                      }
                      @if (rel.assets.checksumAsset) {
                        <span class="check-tag" title="SHA256SUMS.txt">
                          <app-icon name="shield-check" [size]="12" />
                          <span>SHA-256</span>
                        </span>
                      }
                    </div>
                    <div class="release-sub">
                      @if (rel.assets.primaryAsset; as asset) {
                        <span class="mono">{{ asset.name }} ({{ fmtBytes(asset.size) }})</span>
                      } @else {
                        <span class="muted-tag">{{ i18n.t('tools.noPlatformAsset') }}</span>
                      }
                      <div class="inline-actions">
                        @if (rel.assets.primaryAsset) {
                          <button
                            type="button"
                            class="btn-link"
                            (click)="store.install(detail.tool.id, rel.version, true)"
                          >
                            {{ i18n.t('tools.install') }}
                          </button>
                        }
                        <button type="button" class="btn-link" (click)="openReleaseNotes(rel)">
                          {{ i18n.t('tools.notes') }}
                        </button>
                      </div>
                    </div>
                  </li>
                }
              </ul>
            }
          </div>

          <app-tool-settings-panel [overview]="detail" />

          <dl class="detail-meta">
            <dt>{{ i18n.t('tools.category') }}</dt>
            <dd>{{ getCategoryLabel(detail.tool.category) }}</dd>
            <dt>{{ i18n.t('tools.bundleId') }}</dt>
            <dd class="mono">{{ detail.tool.bundleIdentifier }}</dd>
            @if (detail.activeInstallation; as active) {
              <dt>{{ i18n.t('tools.path') }}</dt>
              <dd class="mono">{{ active.installPath }}</dd>
            }
          </dl>
        </aside>
      }
    </div>

    <dialog #notesDialog aria-labelledby="notes-dialog-title">
      @if (activeNotes(); as rel) {
        <div class="dialog-inner">
          <div class="dialog-head">
            <h1 id="notes-dialog-title">{{ rel.title }} (v{{ rel.version }})</h1>
            <button
              type="button"
              class="icon-btn"
              [attr.aria-label]="i18n.t('tools.closeDialog')"
              (click)="closeReleaseNotes()"
            >
              <app-icon name="x" [size]="16" />
            </button>
          </div>
          <div class="dialog-body">
            <app-markdown-view [blocks]="rel.releaseNotesAst" />
          </div>
          <div class="dialog-foot">
            <button type="button" class="btn-ghost" (click)="openReleaseUrl(rel.htmlUrl)">
              {{ i18n.t('tools.openOnGithub') }}
            </button>
            <button type="button" class="btn-primary" (click)="closeReleaseNotes()">
              {{ i18n.t('tools.close') }}
            </button>
          </div>
        </div>
      }
    </dialog>

    <app-confirm-dialog #confirmDialog />
  `,
  styles: [
    `
      .tools-layout {
        display: grid;
        grid-template-columns: 1fr;
        height: 100%;
        position: relative;
        container-type: inline-size;
        container-name: tools;
      }
      @media (min-width: 740px) {
        .tools-layout {
          grid-template-columns: minmax(320px, 1.25fr) minmax(290px, 0.95fr);
        }
      }
      .list-pane {
        padding: 10px 12px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
        container-type: inline-size;
        container-name: listpane;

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
      .spinning {
        @media (prefers-reduced-motion: no-preference) {
          animation: tc-spin 0.9s linear infinite;
        }
      }
      .category-bar {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
        min-width: 0;
        flex-shrink: 0;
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
        flex-shrink: 0;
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
      .banner {
        padding: 7px 10px;
        border-radius: var(--radius-sm);
        font-size: 12px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        border: 1px solid transparent;
        flex-shrink: 0;
      }
      .banner.update {
        background: var(--status-success-bg);
        color: var(--status-success);
        border-color: color-mix(in oklab, var(--status-success) 25%, transparent);
      }
      .updating-label {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 5px 2px;
        min-block-size: 26px;
        font-size: 12px;
        font-weight: 500;
        color: inherit;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .detail-updating {
        color: var(--text-secondary);
      }
      .group-title {
        margin: 4px 2px 0;
        font-size: 10.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--text-muted);
        flex-shrink: 0;
      }
      .tool-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
        flex-shrink: 0;
      }
      .tool-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 5px 8px;
        background: var(--bg-surface);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-md);
        transition:
          background-color var(--dur-fast) var(--ease-out),
          border-color var(--dur-fast) var(--ease-out),
          box-shadow var(--dur-fast) var(--ease-out);
      }
      .tool-row:hover {
        background: var(--bg-surface-hover);
        border-color: var(--border-strong);
      }
      .tool-row.selected {
        border-color: var(--accent);
        box-shadow: inset 3px 0 0 var(--accent);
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
        padding: 2px;
        cursor: pointer;
      }
      .app-icon-wrap {
        position: relative;
        width: 30px;
        height: 30px;
        flex-shrink: 0;
        display: grid;
        place-items: center;
      }
      .app-icon-wrap img {
        width: 100%;
        height: 100%;
        border-radius: 7px;
        object-fit: contain;
      }
      .running-dot {
        position: absolute;
        right: -2px;
        bottom: -2px;
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: var(--status-success);
        border: 2px solid var(--bg-surface);

        @media (prefers-reduced-motion: no-preference) {
          animation: tc-pulse 2.8s var(--ease-out) infinite;
        }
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
      .tool-name {
        font-weight: 600;
        color: var(--text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        min-width: 0;
      }
      .ver-badge {
        font-family: var(--font-mono);
        font-size: 10.5px;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--accent-soft);
        color: var(--accent);
        white-space: nowrap;
        flex-shrink: 0;
      }
      .update-badge,
      .active-tag {
        background: var(--status-success-bg);
        color: var(--status-success);
        font-size: 10.5px;
        padding: 1px 6px;
        border-radius: 999px;
        white-space: nowrap;
        flex-shrink: 0;
      }
      .busy-tag {
        font-size: 10.5px;
        padding: 2px 7px;
        border-radius: 999px;
        background: var(--status-info-bg);
        color: var(--status-info);
        white-space: nowrap;
      }
      .cat-tag,
      .muted-tag {
        font-size: 11px;
        color: var(--text-muted);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .pre-tag {
        font-size: 10.5px;
        padding: 1px 6px;
        border-radius: 999px;
        background: var(--status-warning-bg);
        color: var(--status-warning);
      }
      .check-tag {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        font-size: 11px;
        color: var(--status-success);
      }
      .tool-tagline {
        font-size: 11.5px;
        color: var(--text-secondary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .row-actions,
      .inline-actions {
        display: flex;
        align-items: center;
        gap: 3px;
        flex-shrink: 0;
      }
      .btn-primary,
      .btn-tonal,
      .btn-secondary,
      .btn-ghost {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 5px;
        padding: 4px 10px;
        border-radius: var(--radius-sm);
        cursor: pointer;
        font-size: 12px;
        font-weight: 600;
        border: 1px solid transparent;
        white-space: nowrap;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out),
          border-color var(--dur-fast) var(--ease-out);

        @media (prefers-reduced-motion: no-preference) {
          transition:
            background-color var(--dur-fast) var(--ease-out),
            color var(--dur-fast) var(--ease-out),
            border-color var(--dur-fast) var(--ease-out),
            transform var(--dur-fast) var(--ease-out);
        }
      }
      .btn-primary:active:not(:disabled),
      .btn-tonal:active:not(:disabled),
      .btn-secondary:active:not(:disabled),
      .btn-ghost:active:not(:disabled) {
        @media (prefers-reduced-motion: no-preference) {
          transform: scale(0.97);
        }
      }
      .btn-primary {
        background: var(--accent);
        color: var(--accent-fg);
      }
      .btn-primary:hover:not(:disabled) {
        background: var(--accent-hover);
      }
      .btn-tonal {
        background: var(--accent-soft);
        color: var(--accent);
        border-color: color-mix(in oklab, var(--accent) 28%, var(--border-subtle));
      }
      .btn-tonal:hover:not(:disabled) {
        background: var(--accent);
        color: var(--accent-fg);
        border-color: transparent;
      }
      .btn-secondary {
        background: var(--bg-surface);
        color: var(--text-primary);
        border-color: var(--border-strong);
      }
      .btn-secondary:hover:not(:disabled) {
        background: var(--bg-surface-hover);
      }
      .btn-ghost {
        background: transparent;
        color: var(--text-secondary);
        border-color: var(--border-subtle);
      }
      .btn-ghost:hover:not(:disabled) {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .btn-primary:disabled,
      .btn-tonal:disabled,
      .btn-secondary:disabled,
      .btn-ghost:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .btn-link {
        border: none;
        background: transparent;
        color: var(--accent);
        cursor: pointer;
        font-size: 12px;
        padding: 2px 4px;
      }
      .btn-link:hover {
        text-decoration: underline;
      }
      .btn-link.danger {
        color: var(--status-danger);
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
      .empty-msg {
        text-align: center;
        color: var(--text-muted);
        padding: 24px 12px;
      }
      .detail-pane {
        border-left: 1px solid var(--border-subtle);
        background: var(--bg-surface);
        padding: 14px;
        overflow-y: auto;
        display: flex;
        flex-direction: column;
        gap: 11px;
        min-width: 0;
        container-type: inline-size;
        container-name: detailpane;

        @media (prefers-reduced-motion: no-preference) {
          animation: tc-fade-in 180ms var(--ease-out);
        }
      }
      .mobile-back {
        display: none;
        align-self: flex-start;
      }
      @media (max-width: 739px) {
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
        gap: 8px;
      }
      .detail-title-row {
        display: flex;
        align-items: center;
        gap: 10px;
        min-width: 0;
      }
      .detail-title-row h2 {
        margin: 0;
        font-size: 15px;
      }
      .detail-repo {
        margin: 2px 0 0;
        font-size: 11.5px;
        font-family: var(--font-mono);
        color: var(--text-muted);
        word-break: break-all;
      }
      .detail-icon {
        border-radius: 9px;
        object-fit: contain;
        flex-shrink: 0;
      }
      .detail-desc {
        margin: 0;
        color: var(--text-secondary);
        font-size: 12.5px;
      }
      .detail-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .detail-meta {
        margin: 0;
        display: grid;
        grid-template-columns: auto 1fr;
        gap: 5px 10px;
        font-size: 11.5px;
      }
      .detail-meta dt {
        color: var(--text-muted);
      }
      .detail-meta dd {
        margin: 0;
        word-break: break-word;
      }
      .releases-block {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .releases-block h3 {
        margin: 0;
        font-size: 12.5px;
        color: var(--text-secondary);
      }
      .empty-inline {
        margin: 0;
        font-size: 12px;
        color: var(--text-muted);
      }
      .release-list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .release-item {
        padding: 7px 9px;
        background: var(--bg-app);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-sm);
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .release-main,
      .release-sub {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 6px;
        flex-wrap: wrap;
      }
      .mono {
        font-family: var(--font-mono);
        font-size: 11px;
      }
      .dev-box {
        padding: 7px 9px;
        border-radius: var(--radius-sm);
        background: var(--bg-app);
        border: 1px solid var(--border-subtle);
        display: flex;
        flex-direction: column;
        gap: 5px;
      }
      .conflict-box {
        padding: 9px 11px;
        border-radius: var(--radius-sm);
        background: var(--status-warning-bg);
        color: var(--status-warning);
        border: 1px solid color-mix(in oklab, var(--status-warning) 35%, transparent);
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 12px;
      }
      .conflict-head {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .conflict-msg {
        margin: 0;
        line-height: 1.4;
        word-break: break-word;
      }
      .conflict-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .dialog-inner {
        display: flex;
        flex-direction: column;
        max-height: 76vh;
      }
      .dialog-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        border-bottom: 1px solid var(--border-subtle);
      }
      .dialog-head h1 {
        margin: 0;
        font-size: 14px;
      }
      .dialog-body {
        padding: 12px 14px;
        overflow-y: auto;
      }
      .dialog-foot {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        padding: 9px 14px;
        border-top: 1px solid var(--border-subtle);
      }

      @container tools (max-width: 560px) {
        .list-pane {
          padding: 7px 8px;
          gap: 5px;
        }
        .detail-pane {
          padding: 10px;
          gap: 8px;
        }
      }

      /* Compact high-density layout for narrow windows & popover mode */
      @container listpane (max-width: 520px) {
        .toolbar {
          gap: 5px;
        }
        .search-box {
          min-height: 28px;
          padding: 0 8px;
          gap: 6px;
          font-size: 12px;
        }
        .refresh-btn {
          padding: 4px 7px;
          min-block-size: 28px;
        }
        .refresh-label {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip-path: inset(50%);
          white-space: nowrap;
        }
        .category-bar {
          flex-wrap: nowrap;
          overflow-x: auto;
          scrollbar-width: none;
          gap: 4px;
          padding-bottom: 1px;
        }
        .category-bar::-webkit-scrollbar {
          display: none;
        }
        .pill {
          padding: 2px 8px;
          font-size: 11px;
          min-block-size: 23px;
        }
        .banner {
          padding: 5px 8px;
          font-size: 11.5px;
          gap: 6px;
        }
        .group-title {
          margin: 2px 2px 0;
          font-size: 10px;
        }
        .tool-list {
          gap: 3px;
        }
        .tool-row {
          padding: 4px 6px;
          gap: 5px;
          border-radius: var(--radius-sm);
        }
        .row-main {
          gap: 7px;
          padding: 1px;
        }
        .app-icon-wrap {
          width: 26px;
          height: 26px;
        }
        .app-icon-wrap img {
          border-radius: 6px;
        }
        .running-dot {
          width: 8px;
          height: 8px;
        }
        .tool-name {
          font-size: 12.5px;
        }
        .ver-badge,
        .update-badge {
          font-size: 10px;
          padding: 0 5px;
        }
        .tool-tagline {
          font-size: 11px;
          line-height: 1.25;
        }
        .row-actions {
          gap: 2px;
        }
        .btn-primary,
        .btn-tonal,
        .btn-secondary,
        .btn-ghost {
          padding: 3px 8px;
          font-size: 11px;
          min-block-size: 24px;
        }
        .updating-label {
          padding: 4px 2px;
          font-size: 11px;
          min-block-size: 24px;
        }
        .icon-btn {
          width: 24px;
          height: 24px;
          min-block-size: 24px;
          min-inline-size: 24px;
        }
      }

      @container listpane (max-width: 410px) {
        .update-launch-btn {
          display: none;
        }
        .tool-row {
          padding: 4px 5px;
          gap: 4px;
        }
        .row-main {
          gap: 6px;
        }
        .btn-primary,
        .btn-tonal,
        .btn-secondary {
          padding: 3px 6px;
          font-size: 10.5px;
        }
        .updating-label {
          font-size: 10.5px;
        }
      }

      @container detailpane (max-width: 480px) {
        .detail-icon {
          width: 34px;
          height: 34px;
        }
        .detail-title-row h2 {
          font-size: 14px;
        }
        .detail-desc {
          font-size: 12px;
        }
        .detail-actions {
          gap: 5px;
        }
        .release-item {
          padding: 6px 8px;
        }
      }
    `,
  ],
})
export class ToolsPage implements OnInit {
  readonly store = inject(ToolsStore);
  private readonly api = inject(BackendApi);
  readonly i18n = inject(I18nService);
  private readonly actions = inject(ActionService);
  private readonly destroyRef = inject(DestroyRef);

  readonly categories = CATEGORY_OPTIONS;
  readonly mobileDetailOpen = signal(false);
  readonly activeNotes = signal<ToolRelease | null>(null);
  readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  readonly notesDialog = viewChild<ElementRef<HTMLDialogElement>>('notesDialog');
  readonly confirmDialog = viewChild<ConfirmDialogComponent>('confirmDialog');

  readonly bannerUpdating = computed(() => {
    if (this.store.updatingAll()) {
      return true;
    }
    const updates = this.store.updatesAvailable();
    const busy = this.store.activeInstallByTool();
    return updates.length > 0 && updates.every((entry) => Boolean(busy[entry.tool.id]));
  });

  ngOnInit(): void {
    void this.store.load();

    const cleanups = [
      this.actions.register('FOCUS_SEARCH', () => {
        this.searchInput()?.nativeElement.focus();
      }),
      this.actions.register('REFRESH_ALL', () => this.store.refreshReleases(false)),
    ];
    void this.api.onTrayCheckUpdates(() => {
      void this.store.refreshReleases(false);
    });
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
    void this.store.selectTool(entry.tool.id);
  }

  openDetail(entry: ToolOverview): void {
    void this.store.selectTool(entry.tool.id);
    this.mobileDetailOpen.set(true);
  }

  openReleaseNotes(release: ToolRelease): void {
    this.activeNotes.set(release);
    const dialog = this.notesDialog()?.nativeElement;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  closeReleaseNotes(): void {
    const dialog = this.notesDialog()?.nativeElement;
    if (dialog?.open) {
      dialog.close();
    }
    this.activeNotes.set(null);
  }

  async confirmUninstall(entry: ToolOverview, inst: InstalledVersion): Promise<void> {
    const dlg = this.confirmDialog();
    if (!dlg) {
      return;
    }
    const res = await dlg.open({
      title: this.i18n.t('tools.uninstallTitle', { name: entry.tool.name }),
      message: this.i18n.t('tools.uninstallMessage', {
        name: entry.tool.name,
        version: inst.version,
      }),
      confirmLabel: this.i18n.t('tools.uninstallConfirm'),
      danger: true,
      checkboxLabel: this.i18n.t('tools.uninstallCheckbox'),
    });
    if (res.confirmed) {
      await this.store.uninstall(entry.tool.id, inst.version, res.checked);
    }
  }

  async confirmRemoveExternal(entry: ToolOverview, inst: InstalledVersion): Promise<void> {
    const dlg = this.confirmDialog();
    if (!dlg) {
      return;
    }
    const res = await dlg.open({
      title: this.i18n.t('tools.removeExternalTitle', { name: entry.tool.name }),
      message: this.i18n.t('tools.removeExternalMessage', {
        name: entry.tool.name,
        version: inst.version,
        path: inst.installPath,
      }),
      confirmLabel: this.i18n.t('tools.removeExternalConfirm'),
      danger: true,
    });
    if (res.confirmed) {
      await this.store.removeExternal(entry.tool.id, inst.installPath);
    }
  }

  conflictingExternals(overview: ToolOverview): InstalledVersion[] {
    return findConflictingExternalInstallations(overview);
  }

  isConflicting(inst: InstalledVersion, active: InstalledVersion | null): boolean {
    return isExternalConflicting(inst, active);
  }

  openReleaseUrl(url: string): void {
    void this.api.openExternalUrl(url);
  }

  fmtBytes = formatBytes;

  getToolTagline(tool: CatalogTool): string {
    return localizedToolTagline(tool, this.i18n.locale());
  }

  getToolDescription(tool: CatalogTool): string {
    return localizedToolDescription(tool, this.i18n.locale());
  }

  getCategoryLabel(category: CategoryFilter): string {
    const keyMap: Record<CategoryFilter, TranslationKey> = {
      all: 'cat.all',
      ide: 'cat.ide',
      files: 'cat.files',
      database: 'cat.database',
      diagnostics: 'cat.diagnostics',
      design: 'cat.design',
      network: 'cat.network',
      media: 'cat.media',
    };
    return this.i18n.t(keyMap[category]);
  }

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
