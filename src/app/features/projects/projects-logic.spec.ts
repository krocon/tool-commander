import { ProjectEntry } from '../../core/models/project.models';
import { filterProjects, shortenHomePath } from './projects-logic';

describe('projects-logic', () => {
  it('shortens home paths and filters/sorts pinned and git projects', () => {
    expect(shortenHomePath('/Users/marckronberg/dev.nosync/tool-commander')).toBe(
      '~/dev.nosync/tool-commander',
    );
    expect(shortenHomePath('/home/alice/work')).toBe('~/work');

    const entries: ProjectEntry[] = [
      {
        path: '/Users/marc/a',
        name: 'zebra',
        kind: 'gitRepo',
        gitBranch: 'main',
        sourceToolIds: ['dev-commander'],
        defaultToolId: 'dev-commander',
        pinned: true,
        lastAccessedAt: null,
      },
      {
        path: '/Users/marc/b',
        name: 'alpha',
        kind: 'folder',
        gitBranch: null,
        sourceToolIds: ['files-and-folders'],
        defaultToolId: 'files-and-folders',
        pinned: false,
        lastAccessedAt: null,
      },
    ];

    expect(filterProjects(entries, '', 'all').map((e) => e.name)).toEqual(['zebra', 'alpha']);
    expect(filterProjects(entries, '', 'git').map((e) => e.name)).toEqual(['zebra']);
    expect(filterProjects(entries, 'alpha', 'all').map((e) => e.name)).toEqual(['alpha']);
  });
});
