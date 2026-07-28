import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useI18n } from '../i18n/LocaleContext';
import {
  formatMoney,
  getCurrencyCode,
  persistCurrency,
  readStoredCurrency,
  setRuntimeCurrency,
  setRuntimePriceLocale,
  type CurrencyCode,
} from '../utils/formatPrice';

type CurrencyCtx = {
  currency: CurrencyCode;
  setCurrency: (code: CurrencyCode) => void;
  /** Format stored toman amounts for display (presentation only). */
  formatPrice: (amountToman: number, opts?: { suffix?: boolean }) => string;
};

const Ctx = createContext<CurrencyCtx | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { locale } = useI18n();
  const [currency, setCurrencyState] = useState<CurrencyCode>(() =>
    typeof window === 'undefined' ? 'irr' : readStoredCurrency(),
  );

  useEffect(() => {
    setRuntimeCurrency(currency);
    persistCurrency(currency);
  }, [currency]);

  useEffect(() => {
    setRuntimePriceLocale(locale);
  }, [locale]);

  setRuntimeCurrency(currency);
  setRuntimePriceLocale(locale);

  const setCurrency = useCallback((code: CurrencyCode) => {
    setCurrencyState(code);
  }, []);

  const formatPrice = useCallback(
    (amountToman: number, opts?: { suffix?: boolean }) => {
      // Depend on currency + locale so callers re-render with fresh formatting.
      void currency;
      void locale;
      return formatMoney(amountToman, opts);
    },
    [currency, locale],
  );

  const value = useMemo(
    () => ({ currency, setCurrency, formatPrice }),
    [currency, setCurrency, formatPrice],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCurrency(): CurrencyCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useCurrency must be used within CurrencyProvider');
  return ctx;
}

export type { CurrencyCode };
export { getCurrencyCode };
