import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { SearchFiltersModal } from '../components/SearchFilters';

type Ctx = {
  openFilters: () => void;
};

const SearchFiltersCtx = createContext<Ctx | null>(null);

export function SearchFiltersProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openFilters = useCallback(() => setOpen(true), []);

  const value = useMemo(() => ({ openFilters }), [openFilters]);

  return (
    <SearchFiltersCtx.Provider value={value}>
      {children}
      <SearchFiltersModal open={open} onClose={() => setOpen(false)} />
    </SearchFiltersCtx.Provider>
  );
}

export function useSearchFilters() {
  return useContext(SearchFiltersCtx);
}
