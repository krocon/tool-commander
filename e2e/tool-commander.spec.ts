import { expect, Locator, Page, test } from '@playwright/test';

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface BootOptions {
  theme?: 'dark' | 'light';
  windowMode?: 'popover' | 'window';
  showSelfUpdate?: boolean;
  failLaunchToolIds?: string[];
}

async function bootApp(page: Page, options: BootOptions = {}): Promise<void> {
  await page.addInitScript((cfg) => {
    const win = window as unknown as Record<string, unknown>;
    win['__TC_E2E_MODE__'] = true;
    win['__TC_E2E_CONFIG__'] = cfg;
  }, options);
  await page.goto('/tools');
  await expect(page.getByRole('heading', { name: /^Installiert \(/ })).toBeVisible();
}

test.describe('Tool Commander E2E Suite', () => {
  test('Scenario 1: Tools catalog, search, category filter, pinning & AppIconic status', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1040, height: 720 });
    await bootApp(page, { theme: 'dark', windowMode: 'window' });

    for (const appName of [
      'Dev Commander',
      'Editlicious',
      'Schema Commander',
      'Files and Folders',
      'Log Commander',
      'Color Commander',
      'Screenshot Commander',
      'Network Commander',
      'AppIconic',
      'Task Commander',
      'Comic Commander',
      'FLAC Commander',
      'Photo Commander',
    ]) {
      await expect(page.getByText(appName, { exact: true }).first()).toBeVisible();
    }

    await expect(page.getByText('Noch kein Release')).toBeVisible();

    const search = page.getByLabel('Tools durchsuchen');
    await search.fill('Schema');
    await expect(page.getByText('Schema Commander').first()).toBeVisible();
    await expect(page.getByText('Network Commander')).toHaveCount(0);

    await search.fill('');
    await page.getByRole('button', { name: 'Datenbanken' }).click();
    await expect(page.getByText('Schema Commander').first()).toBeVisible();
    await page.getByRole('button', { name: 'Alle', exact: true }).click();

    await page.getByLabel('Editlicious anheften').click();
    await expect(page.getByLabel('Editlicious lösen')).toBeVisible();
  });

  test('Scenario 2: Update all, Release Notes XSS safety, rollback & uninstall dialog', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1040, height: 720 });
    await bootApp(page, { theme: 'dark', windowMode: 'window' });

    await expect(page.getByRole('button', { name: 'Alle aktualisieren' })).toBeVisible();

    await page
      .getByRole('button', { name: /editlicious/i })
      .first()
      .click();
    await page.getByRole('button', { name: 'Was ist neu?' }).click();

    const dialog = page.locator('dialog[open]');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText(/Sicheres AST-Rendering/i)).toBeVisible();
    const xssValue = await page.evaluate(() => (window as unknown as { __xss?: unknown }).__xss);
    expect(xssValue).toBeUndefined();
    await expect(dialog.locator('a[href^="javascript:"]')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Schließen', exact: true }).click();
    await expect(dialog).toHaveCount(0);

    await page.getByRole('button', { name: 'Alle aktualisieren' }).click();
    await expect(page.getByText(/Batch-Update abgeschlossen/i)).toBeVisible();

    await page
      .getByRole('button', { name: /Dev Commander/i })
      .first()
      .click();
    await page.getByRole('button', { name: 'Rollback / Aktivieren' }).click();
    await expect(page.getByText(/auf v0\.9\.5 umgeschaltet/i)).toBeVisible();

    await page.getByRole('button', { name: 'Entfernen' }).first().click();
    const confirmDialog = page.locator('dialog[open]');
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole('button', { name: 'Abbrechen' }).click();
  });

  test('Scenario 3: Projects Hub with Git branches, search & pinning', async ({ page }) => {
    await page.setViewportSize({ width: 1040, height: 720 });
    await bootApp(page, { theme: 'dark', windowMode: 'window' });

    await page.getByRole('link', { name: 'Projekte' }).click();
    await expect(page.getByText('tool-commander').first()).toBeVisible();
    await expect(page.getByText('feat/query-plan')).toBeVisible();

    const projSearch = page.getByLabel('Projekte durchsuchen');
    await projSearch.fill('schema');
    await expect(page.getByText('schema-commander').first()).toBeVisible();
    await expect(page.getByText('/Users/marckronberg/dev.nosync/editlicious')).toHaveCount(0);
  });

  test('Scenario 4: Settings, theme toggle, storage cleanup & custom GitHub app', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1040, height: 720 });
    await bootApp(page, { theme: 'dark', windowMode: 'window' });

    await page.getByLabel('Einstellungen öffnen').click();
    await expect(page.getByRole('heading', { name: 'Einstellungen' })).toBeVisible();

    await page.getByLabel('Farbschema', { exact: true }).selectOption('light');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');

    const langSelect = page.locator('#language-select');
    await langSelect.selectOption('en');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await page.getByRole('link', { name: 'Tools' }).click();
    await expect(page.getByText('Cross-platform IDE with Super-Editor, LSP & Git')).toBeVisible();
    await page.getByLabel('Open settings').click();
    await langSelect.selectOption('fr');
    await expect(page.getByRole('heading', { name: 'Paramètres' })).toBeVisible();
    await langSelect.selectOption('es');
    await expect(page.getByRole('heading', { name: 'Ajustes' })).toBeVisible();
    await langSelect.selectOption('pl');
    await expect(page.getByRole('heading', { name: 'Ustawienia' })).toBeVisible();
    await langSelect.selectOption('ru');
    await expect(page.getByRole('heading', { name: 'Настройки' })).toBeVisible();
    await langSelect.selectOption('de');
    await expect(page.getByRole('heading', { name: 'Einstellungen' })).toBeVisible();

    await page.getByRole('button', { name: 'Download-Cache leeren' }).click();
    await expect(page.getByText(/Cache geleert/i)).toBeVisible();

    await page.getByLabel('GitHub Repo').fill('comic-commander');
    await page.getByRole('button', { name: 'Von GitHub erkennen' }).click();
    await expect(page.getByLabel('App-Name', { exact: true })).toHaveValue('Comic Commander');
    await page.getByRole('button', { name: 'Hinzufügen' }).click();
    await expect(page.getByText(/dem Katalog hinzugefügt/i)).toBeVisible();

    await page.getByRole('link', { name: 'Tools' }).click();
    await expect(page.getByText('Comic Commander').first()).toBeVisible();
  });

  test('Scenario 5: Activity filtering, self-update banner & diagnostics', async ({ page }) => {
    await page.setViewportSize({ width: 1040, height: 720 });
    await bootApp(page, { theme: 'dark', windowMode: 'window', showSelfUpdate: true });

    await expect(page.getByText(/Tool Commander v0\.2\.0 verfügbar/i)).toBeVisible();

    await page.getByRole('link', { name: 'Aktivität' }).click();
    await expect(page.getByText('Download unterbrochen')).toBeVisible();
    await page.getByRole('button', { name: 'Fehler' }).click();
    await expect(page.getByText('Download unterbrochen')).toBeVisible();

    await page.getByLabel('Einstellungen öffnen').click();
    await expect(page.getByText('SQLite-Datenbank')).toBeVisible();
    await expect(page.getByText('Schema v6 (64 KB)')).toBeVisible();
  });

  test('Scenario 6: Keyboard navigation & zero horizontal overflow in Popover (440x680) and Window (1040x720) in Dark & Light', async ({
    page,
  }) => {
    for (const theme of ['dark', 'light'] as const) {
      for (const vp of [
        { width: 440, height: 680, windowMode: 'popover' as const },
        { width: 1040, height: 720, windowMode: 'window' as const },
      ]) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await bootApp(page, { theme, windowMode: vp.windowMode });
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);

        for (const route of ['/tools', '/projects', '/activity', '/settings']) {
          if (route === '/projects') {
            await page.getByRole('link', { name: 'Projekte' }).click();
          } else if (route === '/activity') {
            await page.getByRole('link', { name: 'Aktivität' }).click();
          } else if (route === '/settings') {
            await page.getByLabel('Einstellungen öffnen').click();
          } else {
            await page.getByRole('link', { name: 'Tools' }).click();
          }

          const overflow = await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          );
          expect(
            overflow,
            `Horizontal overflow on ${route} (${vp.width}x${vp.height}, ${theme})`,
          ).toBeLessThanOrEqual(0);
        }
      }
    }

    await page.getByRole('link', { name: 'Tools' }).click();
    await page.keyboard.press('Tab');
    await page.keyboard.press('ArrowDown');
    await expect(page.locator(':focus')).toBeVisible();
  });

  test('Scenario 7: Multi-theme visual picker with live preview, filter & compact 380px width', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1040, height: 720 });
    await bootApp(page, { theme: 'dark', windowMode: 'window' });

    await page.getByRole('button', { name: /Farbschema wählen/i }).click();
    const picker = page.locator('dialog.theme-picker-dialog[open]');
    await expect(picker).toBeVisible();

    const filterInput = picker.getByLabel('Farbschemata filtern');
    await filterInput.fill('solarized');
    const solarizedCard = picker.getByRole('option', { name: /Solarized Light/i });
    await expect(solarizedCard).toBeVisible();

    await solarizedCard.hover();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-theme-id', 'solarized-light');

    await solarizedCard.click();
    await picker.getByRole('button', { name: 'Übernehmen' }).click();
    await expect(picker).toHaveCount(0);
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect(page.locator('html')).toHaveAttribute('data-theme-id', 'solarized-light');

    // Verify compact minimum window width (380x560) has zero horizontal overflow
    await page.setViewportSize({ width: 380, height: 560 });
    for (const route of ['/tools', '/projects', '/activity', '/settings']) {
      if (route === '/projects') {
        await page.getByRole('link', { name: 'Projekte' }).click();
      } else if (route === '/activity') {
        await page.getByRole('link', { name: 'Aktivität' }).click();
      } else if (route === '/settings') {
        await page.getByLabel('Einstellungen öffnen').click();
      } else {
        await page.getByRole('link', { name: 'Tools' }).click();
      }
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `Horizontal overflow on ${route} (380x560)`).toBeLessThanOrEqual(0);
    }
  });

  test('Scenario 8: Status line is a fixed footer – the list never moves, confirmations fade, errors stay', async ({
    page,
  }) => {
    const box = async (locator: Locator): Promise<Box> => {
      const rect = await locator.boundingBox();
      expect(rect).not.toBeNull();
      return rect as Box;
    };

    // Fake timers: the 12 s of a confirmation pass with `fastForward` instead of waiting.
    await page.clock.install();
    // No fade-in of the panes: positions are measured right after the page is there.
    await page.emulateMedia({ reducedMotion: 'reduce' });

    for (const vp of [
      { width: 440, height: 680, windowMode: 'popover' as const },
      { width: 1040, height: 720, windowMode: 'window' as const },
    ]) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await bootApp(page, {
        theme: 'dark',
        windowMode: vp.windowMode,
        failLaunchToolIds: ['schema-commander'],
      });

      const statusBar = page.locator('app-status-bar footer');
      const info = statusBar.getByRole('status');
      const alert = statusBar.getByRole('alert');
      const heading = page.getByRole('heading', { name: /^Installiert \(/ });
      const firstRow = page.locator('.tool-row').first();
      const listPane = page.locator('.list-pane');

      // The footer is there before anything was reported: empty, at the very bottom of the window.
      await expect(statusBar).toBeVisible();
      await expect(info).toHaveText('');
      await expect(alert).toHaveText('');
      const barBefore = await box(statusBar);
      const headingBefore = await box(heading);
      const rowBefore = await box(firstRow);
      expect(barBefore.y + barBefore.height).toBe(vp.height);
      expect(barBefore.width).toBe(vp.width);

      // (1) A confirmation appears: nothing above moves, (2) and it sits in the footer below the list.
      await page.getByRole('button', { name: 'Files and Folders Öffnen' }).click();
      await expect(info).toHaveText('Files and Folders wurde gestartet.');
      await expect(statusBar).toHaveAttribute('data-kind', 'info');
      expect(await box(firstRow)).toEqual(rowBefore);
      expect(await box(heading)).toEqual(headingBefore);
      expect(await box(statusBar)).toEqual(barBefore);
      const paneBox = await box(listPane);
      expect(paneBox.y + paneBox.height).toBeLessThanOrEqual(barBefore.y);
      await expect(page.locator('.list-pane').getByText('wurde gestartet')).toHaveCount(0);

      // (3) It is still there after 11 s and gone after 12 s – again without moving the list.
      await page.clock.fastForward(11_000);
      await expect(info).toHaveText('Files and Folders wurde gestartet.');
      await page.clock.fastForward(1_100);
      await expect(info).toHaveText('');
      await expect(statusBar).toHaveAttribute('data-kind', 'idle');
      expect(await box(firstRow)).toEqual(rowBefore);
      expect(await box(statusBar)).toEqual(barBefore);

      // A new message restarts the timer: 8 s + new message + 8 s is still inside its 12 s.
      await page.getByRole('button', { name: 'Files and Folders Öffnen' }).click();
      await expect(info).toHaveText('Files and Folders wurde gestartet.');
      await page.clock.fastForward(8_000);
      await page.getByRole('button', { name: 'Dev Commander Öffnen' }).click();
      await expect(info).toHaveText('Dev Commander wurde gestartet.');
      await page.clock.fastForward(8_000);
      await expect(info).toHaveText('Dev Commander wurde gestartet.');

      // An error replaces it, is announced as an alert and stays – even after minutes.
      await page.getByRole('button', { name: 'Schema Commander Öffnen' }).click();
      await expect(alert).toHaveText('Tool schema-commander konnte nicht gestartet werden.');
      await expect(info).toHaveText('');
      await expect(statusBar).toHaveAttribute('data-kind', 'error');
      await page.clock.fastForward(5 * 60_000);
      await expect(alert).toHaveText('Tool schema-commander konnte nicht gestartet werden.');
      expect(await box(firstRow)).toEqual(rowBefore);
      expect(await box(statusBar)).toEqual(barBefore);

      // The same footer on the other tabs: the error is still shown, at the same place.
      await page.getByRole('link', { name: 'Aktivität' }).click();
      await expect(page.getByRole('heading', { name: 'Aktivität' })).toBeVisible();
      await expect(alert).toHaveText('Tool schema-commander konnte nicht gestartet werden.');
      expect(await box(statusBar)).toEqual(barBefore);

      // A message of that tab lands in the footer too and does not move the tab's content.
      const activityHead = page.locator('.activity-page .page-head');
      const activityList = page.locator('.activity-page .page-head + *');
      const headBefore = await box(activityHead);
      const listBefore = await box(activityList);
      await page.getByRole('button', { name: '>30d leeren' }).click();
      await expect(info).toHaveText(/ältere Einträge entfernt\./);
      await expect(alert).toHaveText('');
      expect(await box(activityHead)).toEqual(headBefore);
      expect((await box(activityList)).y).toBe(listBefore.y);

      // Closing by hand empties the footer but keeps it in place.
      await statusBar.getByRole('button', { name: 'Meldung schließen' }).click();
      await expect(info).toHaveText('');
      await expect(statusBar).toHaveAttribute('data-kind', 'idle');
      expect(await box(statusBar)).toEqual(barBefore);
    }
  });
});
