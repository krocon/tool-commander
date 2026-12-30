import { makeSampleTools } from '../../../testing/fake-backend-api';
import {
  InstalledVersion,
  localizedToolDescription,
  localizedToolTagline,
} from '../../core/models/tool.models';
import {
  filterAndGroupTools,
  findConflictingExternalInstallations,
  isExternalConflicting,
} from './tools-logic';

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

  it('orders the 13 suite apps in the canonical order', () => {
    const sample = makeSampleTools()[0];
    const shuffledIds = [
      'photo-commander',
      'task-commander',
      'flac-commander',
      'comic-commander',
      'editlicious',
      'app-iconic',
      'screenshot-commander',
      'files-and-folders',
      'schema-commander',
      'network-commander',
      'color-commander',
      'log-commander',
      'dev-commander',
    ];
    const items = shuffledIds.map((id) => {
      const clone = structuredClone(sample);
      clone.tool.id = id;
      clone.tool.name = id;
      clone.preference.toolId = id;
      clone.preference.pinned = false;
      return clone;
    });

    const grouped = filterAndGroupTools(items, {
      query: '',
      category: 'all',
      showCompanions: false,
    });

    expect(grouped.installed.map((t) => t.tool.id)).toEqual([
      'dev-commander',
      'log-commander',
      'schema-commander',
      'color-commander',
      'screenshot-commander',
      'app-iconic',
      'network-commander',
      'files-and-folders',
      'editlicious',
      'task-commander',
      'comic-commander',
      'flac-commander',
      'photo-commander',
    ]);
  });

  it('resolves localized catalog taglines/descriptions and searches across active locale', () => {
    const tools = makeSampleTools();
    const editlicious = tools[1].tool;
    expect(localizedToolTagline(editlicious, 'en')).toBe('Text editor for huge files');
    expect(localizedToolTagline(editlicious, 'fr')).toBe(
      'Éditeur de texte pour fichiers volumineux',
    );
    expect(localizedToolDescription(editlicious, 'ru')).toBe('Минималистичный текстовый редактор.');
    expect(localizedToolTagline(editlicious, 'ja')).toBe('Text editor for huge files');

    const frSearch = filterAndGroupTools(tools, {
      query: 'volumineux',
      category: 'all',
      showCompanions: false,
      locale: 'fr',
    });
    expect(frSearch.flat.map((t) => t.tool.id)).toEqual(['editlicious']);
  });

  it('detects outdated or unsigned external macOS copies conflicting with a managed install', () => {
    const sample = structuredClone(makeSampleTools()[0]);
    const managed: InstalledVersion = {
      toolId: 'files-and-folders',
      version: '1.13.0',
      installPath:
        '/Users/marc/Library/Application Support/tc/apps/fnf/1.13.0/Files and Folders.app',
      executablePath:
        '/Users/marc/Library/Application Support/tc/apps/fnf/1.13.0/Files and Folders.app/Contents/MacOS/fnf',
      source: 'managed',
      isActive: true,
      installedAt: '2026-12-20T14:00:00Z',
      sizeBytes: 70_000_000,
      sha256: 'abc',
      codeSigned: true,
    };
    const oldExternal: InstalledVersion = {
      ...managed,
      version: '1.10.0',
      installPath: '/Applications/Files and Folders.app',
      executablePath: '/Applications/Files and Folders.app/Contents/MacOS/fnf',
      source: 'external',
      isActive: false,
      codeSigned: false,
    };
    const sameUnsignedExternal: InstalledVersion = {
      ...oldExternal,
      version: '1.13.0',
      codeSigned: false,
    };
    const syncedSignedExternal: InstalledVersion = {
      ...oldExternal,
      version: '1.13.0',
      codeSigned: true,
    };

    expect(isExternalConflicting(oldExternal, managed)).toBe(true);
    expect(isExternalConflicting(sameUnsignedExternal, managed)).toBe(true);
    expect(isExternalConflicting(syncedSignedExternal, managed)).toBe(false);
    expect(isExternalConflicting(oldExternal, oldExternal)).toBe(false);

    sample.activeInstallation = managed;
    sample.installations = [managed, oldExternal, syncedSignedExternal];
    expect(findConflictingExternalInstallations(sample)).toEqual([oldExternal]);
  });
});
