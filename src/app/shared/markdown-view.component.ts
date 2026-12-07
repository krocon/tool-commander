import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';

import { BackendApi } from '../core/api/backend-api';
import { MarkdownBlock, MarkdownInline } from '../core/models/release.models';

@Component({
  selector: 'app-markdown-view',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="md-root">
      @if (blocks().length === 0) {
        <p class="md-empty">Keine Release Notes hinterlegt.</p>
      } @else {
        @for (block of blocks(); track $index) {
          @switch (block.kind) {
            @case ('heading') {
              <h3 class="md-heading" [attr.data-level]="block.level">
                @for (inl of block.inlines; track $index) {
                  @switch (inl.kind) {
                    @case ('text') {
                      {{ inl.text }}
                    }
                    @case ('strong') {
                      <strong>{{ inl.text }}</strong>
                    }
                    @case ('emphasis') {
                      <em>{{ inl.text }}</em>
                    }
                    @case ('code') {
                      <code>{{ inl.code }}</code>
                    }
                    @case ('link') {
                      <button type="button" class="md-link" (click)="openLink(inl)">
                        {{ inl.text }}
                      </button>
                    }
                  }
                }
              </h3>
            }
            @case ('paragraph') {
              <p class="md-p">
                @for (inl of block.inlines; track $index) {
                  @switch (inl.kind) {
                    @case ('text') {
                      {{ inl.text }}
                    }
                    @case ('strong') {
                      <strong>{{ inl.text }}</strong>
                    }
                    @case ('emphasis') {
                      <em>{{ inl.text }}</em>
                    }
                    @case ('code') {
                      <code>{{ inl.code }}</code>
                    }
                    @case ('link') {
                      <button type="button" class="md-link" (click)="openLink(inl)">
                        {{ inl.text }}
                      </button>
                    }
                  }
                }
              </p>
            }
            @case ('quote') {
              <blockquote class="md-quote">
                @for (inl of block.inlines; track $index) {
                  @switch (inl.kind) {
                    @case ('text') {
                      {{ inl.text }}
                    }
                    @case ('strong') {
                      <strong>{{ inl.text }}</strong>
                    }
                    @case ('emphasis') {
                      <em>{{ inl.text }}</em>
                    }
                    @case ('code') {
                      <code>{{ inl.code }}</code>
                    }
                    @case ('link') {
                      <button type="button" class="md-link" (click)="openLink(inl)">
                        {{ inl.text }}
                      </button>
                    }
                  }
                }
              </blockquote>
            }
            @case ('list') {
              @if (block.ordered) {
                <ol class="md-list">
                  @for (item of block.items; track $index) {
                    <li>
                      @for (inl of item; track $index) {
                        @switch (inl.kind) {
                          @case ('text') {
                            {{ inl.text }}
                          }
                          @case ('strong') {
                            <strong>{{ inl.text }}</strong>
                          }
                          @case ('emphasis') {
                            <em>{{ inl.text }}</em>
                          }
                          @case ('code') {
                            <code>{{ inl.code }}</code>
                          }
                          @case ('link') {
                            <button type="button" class="md-link" (click)="openLink(inl)">
                              {{ inl.text }}
                            </button>
                          }
                        }
                      }
                    </li>
                  }
                </ol>
              } @else {
                <ul class="md-list">
                  @for (item of block.items; track $index) {
                    <li>
                      @for (inl of item; track $index) {
                        @switch (inl.kind) {
                          @case ('text') {
                            {{ inl.text }}
                          }
                          @case ('strong') {
                            <strong>{{ inl.text }}</strong>
                          }
                          @case ('emphasis') {
                            <em>{{ inl.text }}</em>
                          }
                          @case ('code') {
                            <code>{{ inl.code }}</code>
                          }
                          @case ('link') {
                            <button type="button" class="md-link" (click)="openLink(inl)">
                              {{ inl.text }}
                            </button>
                          }
                        }
                      }
                    </li>
                  }
                </ul>
              }
            }
            @case ('codeBlock') {
              <pre class="md-pre"><code>{{ block.code }}</code></pre>
            }
          }
        }
      }
    </div>
  `,
  styles: [
    `
      .md-root {
        display: flex;
        flex-direction: column;
        gap: 8px;
        font-size: 13px;
        line-height: 1.5;
      }
      .md-empty {
        color: var(--text-muted);
        margin: 0;
      }
      .md-heading {
        margin: 6px 0 2px;
        font-size: 14px;
        color: var(--text-primary);
      }
      .md-p {
        margin: 0;
        color: var(--text-secondary);
      }
      .md-list {
        margin: 0;
        padding-left: 18px;
        color: var(--text-secondary);
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      .md-quote {
        margin: 0;
        padding: 4px 10px;
        border-left: 3px solid var(--accent);
        color: var(--text-secondary);
      }
      code {
        font-family: var(--font-mono);
        font-size: 12px;
        background: var(--bg-app);
        padding: 1px 4px;
        border-radius: 4px;
      }
      .md-pre {
        margin: 0;
        padding: 10px;
        background: var(--bg-app);
        border: 1px solid var(--border-subtle);
        border-radius: var(--radius-sm);
        overflow-x: auto;
      }
      .md-pre code {
        padding: 0;
        background: transparent;
      }
      .md-link {
        border: none;
        background: transparent;
        padding: 0;
        min-block-size: auto;
        min-inline-size: auto;
        color: var(--accent);
        text-decoration: underline;
        cursor: pointer;
      }
    `,
  ],
})
export class MarkdownViewComponent {
  readonly blocks = input.required<readonly MarkdownBlock[]>();
  private readonly api = inject(BackendApi);

  openLink(inline: Extract<MarkdownInline, { kind: 'link' }>): void {
    void this.api.openExternalUrl(inline.href);
  }
}
