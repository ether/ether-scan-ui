import i18n from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import {initReactI18next} from 'react-i18next';
import type {BackendModule, ReadCallback} from 'i18next';

/**
 * One lazy chunk per locale file, exactly like Etherpad's admin UI: the glob is only used to look up
 * the loader function of a language, the file itself is fetched when that language is first needed.
 * Locale files are flat JSON documents (translatewiki style) named after the language code, e.g.
 * `src/locales/en.json`, `src/locales/de.json`. Adding a new file is enough for the language to show
 * up in the language picker and become selectable.
 */
const localeModules = import.meta.glob<{default: Record<string, string>}>('../locales/*.json');

/** `qqq.json` holds message documentation for translatewiki, it is not a translation. */
const isDocumentationFile = (path: string): boolean => path.endsWith('/qqq.json');

/** Extracts the language code (`en`) from a glob key (`../locales/en.json`). */
const languageOfPath = (path: string): string =>
    path.slice(path.lastIndexOf('/') + 1).replace(/\.json$/, '');

/** All languages we ship a locale file for, derived from the glob so new files appear automatically. */
export const availableLanguages = (): string[] =>
    Object.keys(localeModules)
        .filter((path) => !isDocumentationFile(path))
        .map(languageOfPath)
        .sort();

/**
 * Finds the glob key of the locale file of `language`. Translatewiki names its files after lowercase
 * codes ("pt-br", "zh-hans") while i18next canonicalises to "pt-BR", so the comparison is case
 * insensitive and keeps the exact code (region included) intact.
 */
const findLocalePath = (language: string): string | undefined => {
    const wanted = language.toLowerCase();

    return Object.keys(localeModules)
        .filter((candidate) => !isDocumentationFile(candidate))
        .find((candidate) => languageOfPath(candidate).toLowerCase() === wanted);
};

/** True when we ship a locale file for exactly this language code. */
const hasLocaleFile = (language: string): boolean => findLocalePath(language) !== undefined;

const loadLocale = async (language: string): Promise<Record<string, string>> => {
    const path = findLocalePath(language);

    // A missing file is not an error, the fallback chain simply takes over.
    if (!path) return {};

    const module = await localeModules[path]();
    return module.default ?? {};
};

/**
 * Fallback chain of a language code: first the base language of a regional variant ("pt-BR" -> "pt"),
 * but only when we actually ship that file, then English. Keeps i18next from asking for files that do
 * not exist while still falling back per language instead of straight to English.
 */
const fallbackChain = (code?: string): string[] => {
    const chain: string[] = [];
    // i18next also asks for the fallbacks before any language is known, then English is all we can do.
    const baseLanguage = code ? code.split(/[-_]/)[0] : '';

    if (baseLanguage && baseLanguage !== code && hasLocaleFile(baseLanguage)) chain.push(baseLanguage);
    if (hasLocaleFile('en')) chain.push('en');

    return chain;
};

/** localStorage key the chosen language is remembered under. */
const LANGUAGE_STORAGE_KEY = 'ether-scan-language';

/** Minimal i18next backend that reads translations from the Vite glob above. */
const viteLocalesBackend: BackendModule = {
    type: 'backend',
    callbackApi: true,
    init() {
        // nothing to set up, the loaders come from the glob
    },
    read(language: string, _namespace: string, callback: ReadCallback) {
        loadLocale(language)
            .then((data) => callback(null, data))
            .catch((error: unknown) => callback(error instanceof Error ? error : String(error), null));
    },
};

const initialization = i18n
    .use(viteLocalesBackend)
    .use(LanguageDetector)
    .use(initReactI18next)
    .init({
        // Exact locale codes are loaded ("pt-BR" reads pt-BR.json), the base language is added as an
        // explicit fallback where such a file exists.
        fallbackLng: fallbackChain,
        supportedLngs: availableLanguages(),
        load: 'currentOnly',
        // Our locale files use flat dotted keys ("scanner.instances.title"), so neither the key nor
        // the namespace separator may be interpreted.
        keySeparator: false,
        nsSeparator: false,
        interpolation: {
            // React escapes all rendered values already
            escapeValue: false,
        },
        detection: {
            order: ['localStorage', 'navigator', 'htmlTag'],
            caches: ['localStorage'],
            lookupLocalStorage: LANGUAGE_STORAGE_KEY,
        },
    });

/** Keeps `<html lang>` in sync with the language actually in use. */
const updateHtmlLang = (language: string): void => {
    if (language) document.documentElement.setAttribute('lang', language);
};

/** Remembers the language the user picked, so it survives a page reload. */
const rememberLanguage = (language: string): void => {
    try {
        window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch {
        // private mode / storage disabled - the language simply is not remembered
    }
};

updateHtmlLang(i18n.language);
i18n.on('languageChanged', (language: string) => {
    updateHtmlLang(language);
    rememberLanguage(language);
});
void initialization.then(() => updateHtmlLang(i18n.language));

/** Formats a date/time using the language currently selected by the user. */
export const formatDate = (date: string | number | Date, options?: Intl.DateTimeFormatOptions): string => {
    const parsed = new Date(date);
    // Never throw on unusable timestamps, just show what the API sent us.
    if (Number.isNaN(parsed.getTime())) return String(date);

    return new Intl.DateTimeFormat(i18n.language, options).format(parsed);
};

/** Formats a number using the language currently selected by the user. */
export const formatNumber = (value: number): string => new Intl.NumberFormat(i18n.language).format(value);

export default i18n;
