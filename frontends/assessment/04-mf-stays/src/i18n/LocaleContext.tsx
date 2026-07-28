import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { en } from './en';
import { fa, t as interpolate, type LocaleKey } from './fa';

export type LocaleCode = 'fa' | 'en';

const STORAGE_KEY = 'sabat_locale';

type LocaleCtx = {
  locale: LocaleCode;
  setLocale: (code: LocaleCode) => void;
  toggleLocale: () => void;
  m: LocaleKey;
  t: typeof interpolate;
  dir: 'rtl' | 'ltr';
  isFa: boolean;
};

const Ctx = createContext<LocaleCtx | null>(null);

/** Imperative access for pure helpers (labels update on next render via useI18n). */
let runtimeLocale: LocaleCode = 'fa';
let runtimeMessages: LocaleKey = fa;

export function getLocaleCode(): LocaleCode {
  return runtimeLocale;
}

export function getMessages(): LocaleKey {
  return runtimeMessages;
}

function readStoredLocale(): LocaleCode {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'en' || raw === 'fa') return raw;
  } catch {
    /* ignore */
  }
  return 'fa';
}

function applyDocumentLocale(code: LocaleCode) {
  const dir = code === 'fa' ? 'rtl' : 'ltr';
  document.documentElement.lang = code === 'fa' ? 'fa' : 'en';
  document.documentElement.dir = dir;
  document.body.dataset.locale = code;
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(() =>
    typeof window === 'undefined' ? 'fa' : readStoredLocale(),
  );

  useEffect(() => {
    runtimeLocale = locale;
    runtimeMessages = locale === 'en' ? en : fa;
    applyDocumentLocale(locale);
    try {
      localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      /* ignore */
    }
  }, [locale]);

  runtimeLocale = locale;
  runtimeMessages = locale === 'en' ? en : fa;

  const setLocale = useCallback((code: LocaleCode) => {
    setLocaleState(code);
  }, []);

  const toggleLocale = useCallback(() => {
    setLocaleState((prev) => (prev === 'fa' ? 'en' : 'fa'));
  }, []);

  const value = useMemo<LocaleCtx>(
    () => ({
      locale,
      setLocale,
      toggleLocale,
      m: locale === 'en' ? en : fa,
      t: interpolate,
      dir: locale === 'fa' ? 'rtl' : 'ltr',
      isFa: locale === 'fa',
    }),
    [locale, setLocale, toggleLocale],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useI18n(): LocaleCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useI18n must be used within LocaleProvider');
  return ctx;
}

export function useLocale() {
  return useI18n();
}
