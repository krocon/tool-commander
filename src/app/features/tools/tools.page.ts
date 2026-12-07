import { ChangeDetectionStrategy, Component } from '@angular/core';

import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-tools-page',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="empty-view" aria-labelledby="tools-heading">
      <div class="empty-icon">
        <app-icon name="wrench" [size]="28" />
      </div>
      <h1 id="tools-heading">Tools</h1>
      <p>
        Hier werden in Prompt 003 alle 8 Commander-Apps sowie lokal installierte Versionen und
        GitHub-Releases verwaltet.
      </p>
    </section>
  `,
  styles: [
    `
      .empty-view {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        text-align: center;
        gap: 10px;
        padding: 48px 24px;
        color: var(--text-secondary);
      }
      .empty-icon {
        width: 52px;
        height: 52px;
        border-radius: var(--radius-lg);
        background: var(--accent-soft);
        color: var(--accent);
        display: grid;
        place-items: center;
      }
      h1 {
        margin: 0;
        font-size: 16px;
        color: var(--text-primary);
      }
      p {
        margin: 0;
        max-width: 340px;
        color: var(--text-secondary);
      }
    `,
  ],
})
export class ToolsPage {}
