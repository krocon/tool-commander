import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { FakeBackendApi } from '../../testing/fake-backend-api';
import { BackendApi } from '../core/api/backend-api';
import { MarkdownBlock } from '../core/models/release.models';
import { MarkdownViewComponent } from './markdown-view.component';

describe('MarkdownViewComponent', () => {
  it('renders structured AST without innerHTML and opens safe links via BackendApi', async () => {
    const fakeApi = new FakeBackendApi();
    await TestBed.configureTestingModule({
      imports: [MarkdownViewComponent],
      providers: [provideZonelessChangeDetection(), { provide: BackendApi, useValue: fakeApi }],
    }).compileComponents();

    const fixture = TestBed.createComponent(MarkdownViewComponent);
    const blocks: MarkdownBlock[] = [
      { kind: 'heading', level: 2, inlines: [{ kind: 'text', text: 'Änderungen' }] },
      {
        kind: 'list',
        ordered: false,
        items: [
          [
            { kind: 'text', text: 'Neu: ' },
            { kind: 'strong', text: 'Schnellsuche' },
            { kind: 'text', text: ' ' },
            { kind: 'link', text: 'GitHub', href: 'https://github.com/krocon/editlicious' },
          ],
        ],
      },
    ];
    fixture.componentRef.setInput('blocks', blocks);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Änderungen');
    expect(el.textContent).toContain('Schnellsuche');

    const linkBtn = el.querySelector('button.md-link') as HTMLButtonElement | null;
    expect(linkBtn).not.toBeNull();
    linkBtn?.click();
    expect(fakeApi.openedUrls).toEqual(['https://github.com/krocon/editlicious']);
  });
});
