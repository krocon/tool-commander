import { makeSampleTools } from '../../../testing/fake-backend-api';
import { filterAndGroupTools } from './tools-logic';

describe('tools-logic', () => {
  it('groups installed and available tools and sorts pinned first', () => {
    const tools = makeSampleTools();
    const secondInstalled = structuredClone(tools[1]);
    secondInstalled.tool.id = 'app-iconic';
    secondInstalled.tool.name = 'AppIconic';
    secondInstalled.activeInstallation = {
      toolId: 'app-iconic',
      version: '0.1.0',
      installPath: '/Applications/AppIconic.app',
      executablePath: '/Applications/AppIconic.app/Contents/MacOS/app-iconic',
      source: 'external',
      isActive: true,
      installedAt: '',
      sizeBytes: 0,
      sha256: null,
    };
    secondInstalled.installations = [secondInstalled.activeInstallation];

    const grouped = filterAndGroupTools([...tools, secondInstalled], {
      query: '',
      category: 'all',
      showCompanions: false,
    });

    expect(grouped.installed.map((t) => t.tool.id)).toEqual(['dev-commander', 'app-iconic']);
    expect(grouped.available.map((t) => t.tool.id)).toEqual(['editlicious']);
  });

  it('filters by query, category, and companion toggle', () => {
    const tools = makeSampleTools();
    const companion = structuredClone(tools[0]);
    companion.tool.id = 'dev-commander-shell';
    companion.tool.name = 'Shell Console';
    companion.tool.parentToolId = 'dev-commander';
    companion.activeInstallation = null;
    companion.installations = [];

    const hiddenComp = filterAndGroupTools([...tools, companion], {
      query: '',
      category: 'all',
      showCompanions: false,
    });
    expect(hiddenComp.flat.some((t) => t.tool.id === 'dev-commander-shell')).toBe(false);

    const shownComp = filterAndGroupTools([...tools, companion], {
      query: 'shell',
      category: 'ide',
      showCompanions: true,
    });
    expect(shownComp.flat.map((t) => t.tool.id)).toEqual(['dev-commander-shell']);
  });
});
