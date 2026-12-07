import { Injectable, computed, effect, inject } from '@angular/core';

import { SettingsStore } from '../settings/settings.store';
import { DE_TRANSLATIONS, EN_TRANSLATIONS, TranslationKey } from './translations.de-en';
import { ES_TRANSLATIONS, FR_TRANSLATIONS } from './translations.fr-es';
import { PL_TRANSLATIONS, RU_TRANSLATIONS } from './translations.pl-ru';

export type SupportedLocale = 'de' | 'en' | 'fr' | 'es' | 'pl' | 'ru';
export type LanguageSetting = 'system' | SupportedLocale;

export interface LanguageOption {
  code: LanguageSetting;
  nativeLabel: string;
}

export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'system', nativeLabel: 'System' },
  { code: 'de', nativeLabel: 'Deutsch' },
  { code: 'en', nativeLabel: 'English' },
  { code: 'fr', nativeLabel: 'Français' },
  { code: 'es', nativeLabel: 'Español' },
  { code: 'pl', nativeLabel: 'Polski' },
  { code: 'ru', nativeLabel: 'Русский' },
];

export const TRANSLATION_CATALOGS: Record<SupportedLocale, Record<TranslationKey, string>> = {
  de: DE_TRANSLATIONS,
  en: EN_TRANSLATIONS,
  fr: FR_TRANSLATIONS,
  es: ES_TRANSLATIONS,
  pl: PL_TRANSLATIONS,
  ru: RU_TRANSLATIONS,
};

export function resolveLocale(setting: string, systemLang?: string): SupportedLocale {
  const normalized = setting.trim().toLowerCase();
  if (
    normalized === 'de' ||
    normalized === 'en' ||
    normalized === 'fr' ||
    normalized === 'es' ||
    normalized === 'pl' ||
    normalized === 'ru'
  ) {
    return normalized;
  }

  const candidate = (systemLang ?? (typeof navigator !== 'undefined' ? navigator.language : 'en'))
    .trim()
    .toLowerCase();

  if (candidate.startsWith('de')) return 'de';
  if (candidate.startsWith('fr')) return 'fr';
  if (candidate.startsWith('es')) return 'es';
  if (candidate.startsWith('pl')) return 'pl';
  if (candidate.startsWith('ru')) return 'ru';
  return 'en';
}

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly settingsStore = inject(SettingsStore);

  readonly languageSetting = computed<LanguageSetting>(() => {
    const raw = this.settingsStore.settings().language;
    return raw === 'system' ||
      raw === 'de' ||
      raw === 'en' ||
      raw === 'fr' ||
      raw === 'es' ||
      raw === 'pl' ||
      raw === 'ru'
      ? raw
      : 'de';
  });

  readonly locale = computed<SupportedLocale>(() => resolveLocale(this.languageSetting()));

  constructor() {
    effect(() => {
      const loc = this.locale();
      if (typeof document !== 'undefined') {
        document.documentElement.lang = loc;
      }
    });
  }

  t(key: TranslationKey, params?: Record<string, string | number>): string {
    const dict = TRANSLATION_CATALOGS[this.locale()] ?? EN_TRANSLATIONS;
    let template = dict[key] ?? EN_TRANSLATIONS[key] ?? key;
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        template = template.replaceAll(`{${k}}`, String(v));
      }
    }
    return template;
  }

  async setLanguage(language: LanguageSetting): Promise<void> {
    await this.settingsStore.patch({ language });
  }
}

export type { TranslationKey };
