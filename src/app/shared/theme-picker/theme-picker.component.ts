import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { I18nService } from '../../core/i18n/i18n.service';
import { ThemeDefinition, ThemeMode } from '../../core/theme/builtin-themes';
import { ThemeService } from '../../core/theme/theme.service';
import { IconComponent } from '../icon.component';
import { PickerCard, PickerGroup, PolarityFilter, matchesThemeFilter } from './theme-picker-logic';
import { ThemeThumbComponent } from './theme-thumb.component';

const FALLBACK_COLUMNS = 3;

interface PickerSection {
  readonly group: PickerGroup;
  readonly label: string;
  readonly cards: readonly PickerCard[];
}

@Component({
  selector: 'app-theme-picker',
  standalone: true,
  imports: [IconComponent, ThemeThumbComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog
      #dialogEl
      class="theme-picker-dialog"
      aria-labelledby="tc-theme-picker-title"
      (cancel)="onNativeCancel($event)"
      (pointerdown)="onBackdropPointerDown($event)"
    >
      @if (theme.pickerOpen()) {
        <div class="picker-shell">
          <header class="picker-head">
            <div class="title-wrap">
              <app-icon name="palette" [size]="15" />
              <h1 id="tc-theme-picker-title">{{ i18n.t('theme.pickerTitle') }}</h1>
              <span
                class="count"
                role="status"
                [attr.aria-label]="
                  i18n.t('theme.countOf', { shown: shownCount(), total: totalCount() })
                "
              >
                {{ shownCount() }} / {{ totalCount() }}
              </span>
            </div>
            <button
              type="button"
              class="close-btn"
              [attr.aria-label]="i18n.t('tools.closeDialog')"
              (click)="cancel()"
            >
              <app-icon name="x" [size]="15" />
            </button>
          </header>

          <div class="filter-bar">
            <div class="search-field">
              <app-icon name="search" [size]="13" />
              <input
                #filterInput
                type="text"
                spellcheck="false"
                autocomplete="off"
                [attr.aria-label]="i18n.t('theme.filterAria')"
                [placeholder]="i18n.t('theme.filterPlaceholder')"
                [value]="filter()"
                (input)="onFilter($any($event.target).value)"
                (keydown)="onFilterKey($event)"
              />
              @if (filter() !== '') {
                <button
                  type="button"
                  class="clear-btn"
                  tabindex="-1"
                  [attr.aria-label]="i18n.t('theme.filterClear')"
                  (click)="clearFilter()"
                >
                  <app-icon name="x" [size]="12" />
                </button>
              }
            </div>

            <div
              class="polarity-pills"
              role="group"
              [attr.aria-label]="
                i18n.t('settings.themeDark') + ' / ' + i18n.t('settings.themeLight')
              "
            >
              <button
                type="button"
                class="pol-pill"
                [class.active]="polarity() === 'all'"
                [attr.aria-pressed]="polarity() === 'all'"
                (click)="setPolarity('all')"
              >
                {{ i18n.t('theme.filterAll') }}
              </button>
              <button
                type="button"
                class="pol-pill"
                [class.active]="polarity() === 'dark'"
                [attr.aria-pressed]="polarity() === 'dark'"
                (click)="setPolarity('dark')"
              >
                {{ i18n.t('settings.themeDark') }}
              </button>
              <button
                type="button"
                class="pol-pill"
                [class.active]="polarity() === 'light'"
                [attr.aria-pressed]="polarity() === 'light'"
                (click)="setPolarity('light')"
              >
                {{ i18n.t('settings.themeLight') }}
              </button>
            </div>
          </div>

          <div
            class="picker-grid"
            role="listbox"
            tabindex="-1"
            [attr.aria-label]="i18n.t('theme.listAria')"
            [attr.aria-activedescendant]="current() ? optionId(current()!) : null"
            (keydown)="onGridKey($event)"
            (pointerleave)="onGridPointerLeave()"
          >
            @for (section of sections(); track section.group) {
              <div class="section" role="group" [attr.aria-label]="section.label">
                @if (section.group !== 'system') {
                  <div class="section-head" aria-hidden="true">{{ section.label }}</div>
                }
                <div class="cards" [class.system-row]="section.group === 'system'">
                  @for (card of section.cards; track card.id) {
                    <div
                      class="card"
                      role="option"
                      [id]="optionId(card.id)"
                      [attr.data-id]="card.id"
                      [attr.aria-selected]="card.id === current()"
                      [class.chosen]="card.id === current()"
                      [tabindex]="card.id === current() ? 0 : -1"
                      (click)="choose(card.id)"
                      (keydown.space)="$event.preventDefault(); choose(card.id)"
                      (dblclick)="commit()"
                      (pointerenter)="onCardHover(card.id)"
                    >
                      <div class="thumb-frame">
                        @if (card.id === 'system') {
                          <div class="split-thumb">
                            <app-theme-thumb [theme]="theme.systemPair.light" />
                            <app-theme-thumb [theme]="theme.systemPair.dark" />
                          </div>
                        } @else if (themeOf(card.id); as def) {
                          <app-theme-thumb [theme]="def" />
                        }
                        @if (card.id === current()) {
                          <span class="chosen-mark" aria-hidden="true">
                            <app-icon name="check" [size]="11" />
                          </span>
                        }
                      </div>
                      <div class="card-meta">
                        <span class="card-name">{{ card.name }}</span>
                        @if (card.id !== 'system') {
                          @if (themeOf(card.id); as def) {
                            <span class="card-badges">
                              <span
                                class="swatch-dot"
                                [style.background]="def.tokens['--accent']"
                                aria-hidden="true"
                              ></span>
                              <span class="kind">
                                {{
                                  card.dark ? i18n.t('theme.wordDark') : i18n.t('theme.wordLight')
                                }}
                              </span>
                            </span>
                          }
                        }
                      </div>
                    </div>
                  }
                </div>
              </div>
            }

            @if (visibleCards().length === 0) {
              <p class="empty" role="status">{{ i18n.t('theme.empty') }}</p>
            }
          </div>

          <footer class="picker-foot">
            <p class="hint">{{ i18n.t('theme.hint') }}</p>
            <div class="actions">
              <button type="button" class="btn-ghost" (click)="cancel()">
                {{ i18n.t('common.cancel') }}
              </button>
              <button
                type="button"
                class="btn-primary"
                [disabled]="current() === null"
                (click)="commit()"
              >
                {{ i18n.t('theme.apply') }}
              </button>
            </div>
          </footer>
        </div>
      }
    </dialog>
  `,
  styles: [
    `
      .theme-picker-dialog {
        max-width: min(740px, calc(100vw - 20px));
        width: 100%;
        container-type: inline-size;
      }
      .picker-shell {
        display: flex;
        flex-direction: column;
        max-height: min(82vh, 620px);
        background: var(--bg-elevated);
        color: var(--text-primary);
      }
      .picker-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 10px 14px;
        border-bottom: 1px solid var(--border-subtle);
        flex-shrink: 0;
      }
      .title-wrap {
        display: flex;
        align-items: center;
        gap: 8px;
        min-width: 0;
      }
      h1 {
        margin: 0;
        font-size: 14px;
        font-weight: 600;
      }
      .count {
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        color: var(--text-muted);
        background: var(--bg-app);
        border: 1px solid var(--border-subtle);
        padding: 1px 6px;
        border-radius: 999px;
      }
      .close-btn {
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
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .close-btn:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .filter-bar {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 14px;
        border-bottom: 1px solid var(--border-subtle);
        background: var(--bg-surface);
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      .search-field {
        flex: 1;
        min-width: 140px;
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 0 8px;
        min-height: 28px;
        background: var(--bg-app);
        border: 1px solid var(--border-strong);
        border-radius: var(--radius-sm);
        color: var(--text-muted);
      }
      .search-field:focus-within {
        border-color: var(--focus-ring);
      }
      .search-field input {
        flex: 1;
        min-width: 0;
        border: none;
        background: transparent;
        color: var(--text-primary);
        outline: none;
        font-size: 12px;
      }
      .clear-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 20px;
        height: 20px;
        min-block-size: 20px;
        min-inline-size: 20px;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: transparent;
        color: var(--text-muted);
        cursor: pointer;
      }
      .clear-btn:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .polarity-pills {
        display: flex;
        align-items: center;
        gap: 4px;
        flex-shrink: 0;
      }
      .pol-pill {
        border: 1px solid var(--border-subtle);
        background: var(--bg-app);
        color: var(--text-secondary);
        border-radius: 999px;
        padding: 2px 9px;
        min-block-size: 24px;
        font-size: 11px;
        font-weight: 500;
        cursor: pointer;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out),
          border-color var(--dur-fast) var(--ease-out);
      }
      .pol-pill:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .pol-pill.active {
        background: var(--accent-soft);
        color: var(--accent);
        border-color: var(--accent);
      }
      .picker-grid {
        flex: 1;
        min-height: 0;
        overflow-y: auto;
        padding: 10px 14px 12px;
        display: flex;
        flex-direction: column;
        gap: 12px;
        outline: none;
      }
      .section {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .section-head {
        font-size: 10.5px;
        font-weight: 600;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--text-muted);
      }
      .cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(158px, 1fr));
        gap: 8px;
      }
      .cards.system-row {
        grid-template-columns: minmax(144px, 210px);
      }
      .card {
        display: flex;
        flex-direction: column;
        gap: 5px;
        padding: 6px;
        border-radius: var(--radius-md);
        border: 1.5px solid var(--border-subtle);
        background: var(--bg-surface);
        cursor: pointer;
        transition:
          border-color var(--dur-fast) var(--ease-out),
          background-color var(--dur-fast) var(--ease-out),
          box-shadow var(--dur-fast) var(--ease-out);

        @media (prefers-reduced-motion: no-preference) {
          transition:
            border-color var(--dur-fast) var(--ease-out),
            background-color var(--dur-fast) var(--ease-out),
            transform var(--dur-fast) var(--ease-out),
            box-shadow var(--dur-fast) var(--ease-out);
        }
      }
      .card:hover {
        border-color: var(--border-strong);
        background: var(--bg-surface-hover);

        @media (prefers-reduced-motion: no-preference) {
          transform: translateY(-1px);
        }
      }
      .card.chosen {
        border-color: var(--accent);
        background: var(--accent-soft);
        box-shadow: 0 0 0 1px var(--accent);
      }
      .card:focus-visible {
        outline: 2px solid var(--focus-ring);
        outline-offset: 2px;
      }
      .thumb-frame {
        position: relative;
        width: 100%;
        height: 76px;
      }
      .split-thumb {
        width: 100%;
        height: 100%;
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 3px;
      }
      .chosen-mark {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        display: grid;
        place-items: center;
        background: var(--accent);
        color: var(--accent-fg);
        box-shadow: var(--shadow-sm);
      }
      .card-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 4px;
        padding: 0 2px;
        min-width: 0;
      }
      .card-name {
        font-size: 11.5px;
        font-weight: 600;
        color: var(--text-primary);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .card-badges {
        display: inline-flex;
        align-items: center;
        gap: 3px;
        flex-shrink: 0;
      }
      .swatch-dot {
        width: 7px;
        height: 7px;
        border-radius: 50%;
        forced-color-adjust: none;
      }
      .kind {
        font-size: 10px;
        color: var(--text-muted);
      }
      .empty {
        margin: 20px 0;
        text-align: center;
        color: var(--text-muted);
        font-size: 12px;
      }
      .picker-foot {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 9px 14px;
        border-top: 1px solid var(--border-subtle);
        background: var(--bg-surface);
        flex-shrink: 0;
        flex-wrap: wrap;
      }
      .hint {
        margin: 0;
        font-size: 11px;
        color: var(--text-muted);
      }
      .actions {
        display: flex;
        align-items: center;
        gap: 6px;
        margin-left: auto;
      }
      .btn-ghost,
      .btn-primary {
        padding: 5px 12px;
        border-radius: var(--radius-sm);
        font-size: 12px;
        font-weight: 600;
        cursor: pointer;
        border: 1px solid transparent;
        transition:
          background-color var(--dur-fast) var(--ease-out),
          color var(--dur-fast) var(--ease-out);
      }
      .btn-ghost {
        background: transparent;
        color: var(--text-secondary);
        border-color: var(--border-strong);
      }
      .btn-ghost:hover {
        background: var(--bg-surface-hover);
        color: var(--text-primary);
      }
      .btn-primary {
        background: var(--accent);
        color: var(--accent-fg);
      }
      .btn-primary:hover {
        background: var(--accent-hover);
      }
      .btn-primary:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      @container (max-width: 480px) {
        .picker-head {
          padding: 7px 10px;
        }
        .filter-bar {
          padding: 6px 10px;
          gap: 6px;
        }
        .picker-grid {
          padding: 8px 10px 10px;
          gap: 9px;
        }
        .cards {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 6px;
        }
        .cards.system-row {
          grid-template-columns: 1fr;
        }
        .card {
          padding: 4px;
          gap: 4px;
        }
        .thumb-frame {
          height: 64px;
        }
        .card-name {
          font-size: 11px;
        }
        .picker-foot {
          padding: 7px 10px;
          gap: 6px;
        }
        .hint {
          display: none;
        }
      }
    `,
  ],
})
export class ThemePickerComponent {
  readonly theme = inject(ThemeService);
  readonly i18n = inject(I18nService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly dialogEl = viewChild<ElementRef<HTMLDialogElement>>('dialogEl');
  readonly filterInput = viewChild<ElementRef<HTMLInputElement>>('filterInput');

  protected readonly filter = signal('');
  protected readonly polarity = signal<PolarityFilter>('all');
  protected readonly current = signal<ThemeMode | null>(null);

  protected readonly sections = computed<readonly PickerSection[]>(() => {
    const f = this.filter();
    const pol = this.polarity();
    const lightWord = this.i18n.t('theme.wordLight');
    const darkWord = this.i18n.t('theme.wordDark');

    const systemCard: PickerCard = {
      id: 'system',
      name: this.i18n.t('theme.followSystem'),
      dark: this.theme.systemPrefersDark(),
      group: 'system',
    };

    const modernCards: PickerCard[] = [];
    const editorCards: PickerCard[] = [];
    for (const def of this.theme.themes) {
      const card: PickerCard = {
        id: def.id,
        name: def.name,
        dark: def.dark,
        group: def.group,
      };
      if (def.group === 'modern') {
        modernCards.push(card);
      } else {
        editorCards.push(card);
      }
    }

    const raw: PickerSection[] = [
      { group: 'system', label: this.i18n.t('theme.followSystem'), cards: [systemCard] },
      { group: 'modern', label: this.i18n.t('theme.groupModern'), cards: modernCards },
      { group: 'editor', label: this.i18n.t('theme.groupEditor'), cards: editorCards },
    ];

    return raw
      .map((sec) => ({
        ...sec,
        cards: sec.cards.filter((card) =>
          matchesThemeFilter(card, f, pol, {
            light: lightWord,
            dark: darkWord,
            group: sec.label,
          }),
        ),
      }))
      .filter((sec) => sec.cards.length > 0);
  });

  protected readonly visibleCards = computed(() => this.sections().flatMap((s) => s.cards));
  protected readonly shownCount = computed(
    () => this.visibleCards().filter((c) => c.id !== 'system').length,
  );
  protected readonly totalCount = computed(() => this.theme.themes.length);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.theme.preview.set(null);
    });

    effect(() => {
      const open = this.theme.pickerOpen();
      const dlg = this.dialogEl()?.nativeElement;
      if (!dlg) {
        return;
      }
      if (open && !dlg.open) {
        this.filter.set('');
        this.polarity.set('all');
        this.current.set(this.theme.mode());
        dlg.showModal();
        setTimeout(() => this.focusCurrent(), 0);
      } else if (!open && dlg.open) {
        dlg.close();
      }
    });
  }

  protected themeOf(id: ThemeMode): ThemeDefinition | undefined {
    return id === 'system' ? undefined : this.theme.find(id);
  }

  protected optionId(id: ThemeMode): string {
    return `tc-theme-option-${id}`;
  }

  protected onFilter(value: string): void {
    this.filter.set(value);
    this.syncSelectionAfterFilter();
  }

  protected setPolarity(pol: PolarityFilter): void {
    this.polarity.set(pol);
    this.syncSelectionAfterFilter();
  }

  protected clearFilter(): void {
    this.onFilter('');
    this.filterInput()?.nativeElement.focus();
  }

  protected onFilterKey(evt: KeyboardEvent): void {
    if (evt.key === 'ArrowDown' && this.visibleCards().length > 0) {
      evt.preventDefault();
      this.focusCurrent();
    } else if (evt.key === 'Enter' && this.current() !== null) {
      evt.preventDefault();
      this.commit();
    }
  }

  protected onGridKey(evt: KeyboardEvent): void {
    const cards = this.visibleCards();
    if (cards.length === 0) {
      return;
    }
    const idx = cards.findIndex((c) => c.id === this.current());
    const cols = this.measureColumns();
    const deltas: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: cols,
      ArrowUp: -cols,
    };

    if (evt.key in deltas) {
      evt.preventDefault();
      if (evt.key === 'ArrowUp' && idx >= 0 && idx < cols) {
        this.filterInput()?.nativeElement.focus();
        return;
      }
      const next = Math.min(cards.length - 1, Math.max(0, (idx < 0 ? 0 : idx) + deltas[evt.key]));
      this.selectPreview(cards[next].id);
      this.focusCurrent();
    } else if (evt.key === 'Home' || evt.key === 'End') {
      evt.preventDefault();
      this.selectPreview(cards[evt.key === 'Home' ? 0 : cards.length - 1].id);
      this.focusCurrent();
    } else if (evt.key === 'Enter' && !evt.repeat) {
      evt.preventDefault();
      this.commit();
    } else if (
      evt.key.length === 1 &&
      evt.key !== ' ' &&
      !evt.ctrlKey &&
      !evt.metaKey &&
      !evt.altKey
    ) {
      evt.preventDefault();
      this.onFilter(this.filter() + evt.key);
      this.filterInput()?.nativeElement.focus();
    }
  }

  protected choose(id: ThemeMode): void {
    this.selectPreview(id);
    this.focusCurrent();
  }

  protected onCardHover(id: ThemeMode): void {
    this.theme.preview.set(this.theme.resolveModeToTheme(id));
  }

  protected onGridPointerLeave(): void {
    const selected = this.current();
    this.theme.preview.set(selected ? this.theme.resolveModeToTheme(selected) : null);
  }

  protected commit(): void {
    const id = this.current();
    if (!id) {
      return;
    }
    this.theme.preview.set(null);
    void this.theme.selectTheme(id);
    this.theme.closePicker();
  }

  protected cancel(): void {
    this.theme.closePicker();
  }

  protected onNativeCancel(event: Event): void {
    event.preventDefault();
    this.cancel();
  }

  protected onBackdropPointerDown(event: PointerEvent): void {
    if (event.target === this.dialogEl()?.nativeElement) {
      this.cancel();
    }
  }

  private selectPreview(id: ThemeMode | null): void {
    this.current.set(id);
    this.theme.preview.set(id ? this.theme.resolveModeToTheme(id) : null);
  }

  private syncSelectionAfterFilter(): void {
    const cards = this.visibleCards();
    if (cards.length > 0 && !cards.some((c) => c.id === this.current())) {
      this.selectPreview(cards[0].id);
    } else if (cards.length === 0) {
      this.selectPreview(null);
    }
  }

  private measureColumns(): number {
    const cards = [
      ...this.host.nativeElement.querySelectorAll<HTMLElement>('.cards:not(.system-row) .card'),
    ];
    const first = cards[0];
    if (!first) {
      return FALLBACK_COLUMNS;
    }
    const top = first.offsetTop;
    const row = cards.filter((c) => c.offsetTop === top);
    return row.length === 0 || (top === 0 && row.length === cards.length)
      ? FALLBACK_COLUMNS
      : row.length;
  }

  private focusCurrent(): void {
    const id = this.current();
    const el = id
      ? this.host.nativeElement.querySelector<HTMLElement>(`[data-id="${CSS.escape(id)}"]`)
      : null;
    el?.focus();
    el?.scrollIntoView?.({ block: 'nearest' });
  }
}
