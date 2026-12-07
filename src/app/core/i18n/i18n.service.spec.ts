import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { FakeBackendApi } from '../../../testing/fake-backend-api';
import { BackendApi } from '../api/backend-api';
import { SettingsStore } from '../settings/settings.store';
import { I18nService, resolveLocale, SupportedLocale, TRANSLATION_CATALOGS } from './i18n.service';
import { DE_TRANSLATIONS, TranslationKey } from './translations.de-en';

describe('I18nService', () => {
  it('resolves explicit and system locales with fallback', () => {
    expect(resolveLocale('en', 'de-DE')).toBe('en');
    expect(resolveLocale('fr', 'de-DE')).toBe('fr');
    expect(resolveLocale('es', 'de-DE')).toBe('es');
    expect(resolveLocale('pl', 'de-DE')).toBe('pl');
    expect(resolveLocale('ru', 'de-DE')).toBe('ru');
    expect(resolveLocale('system', 'de-AT')).toBe('de');
    expect(resolveLocale('system', 'fr-FR')).toBe('fr');
    expect(resolveLocale('system', 'es-ES')).toBe('es');
    expect(resolveLocale('system', 'pl-PL')).toBe('pl');
    expect(resolveLocale('system', 'ru-RU')).toBe('ru');
    expect(resolveLocale('system', 'ja-JP')).toBe('en');
  });

  it('has complete non-empty translations for all 6 languages', () => {
    const keys = Object.keys(DE_TRANSLATIONS) as TranslationKey[];
    const locales: SupportedLocale[] = ['de', 'en', 'fr', 'es', 'pl', 'ru'];
    for (const loc of locales) {
      for (const key of keys) {
        expect(TRANSLATION_CATALOGS[loc][key]?.trim().length).toBeGreaterThan(0);
      }
    }
  });

  it('updates reactive translations and interpolates parameters on language switch', async () => {
    const fakeApi = new FakeBackendApi();
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), { provide: BackendApi, useValue: fakeApi }],
    });
    const settings = TestBed.inject(SettingsStore);
    const i18n = TestBed.inject(I18nService);
    await settings.init();

    expect(i18n.locale()).toBe('de');
    expect(i18n.t('nav.projects')).toBe('Projekte');

    await i18n.setLanguage('en');
    expect(i18n.locale()).toBe('en');
    expect(i18n.t('nav.projects')).toBe('Projects');
    expect(i18n.t('tools.updateToVersion', { version: '1.0.0' })).toBe('Update to v1.0.0');

    await i18n.setLanguage('pl');
    expect(i18n.t('nav.tools')).toBe('Narzędzia');

    await i18n.setLanguage('ru');
    expect(i18n.t('nav.settings')).toBe('Настройки');
  });
});
