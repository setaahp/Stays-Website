import { useEffect, useState } from 'react';
import { staysApi, type ListingSession } from '../api/client';
import { openSessions } from '../utils/experienceSessions';

export function useListingSessions(listingId: number | null | undefined) {
  const [sessions, setSessions] = useState<ListingSession[]>([]);
  const [loading, setLoading] = useState(Boolean(listingId));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (listingId == null || listingId < 1) {
      setSessions([]);
      setLoading(false);
      setError(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    staysApi
      .getListingSessions(listingId)
      .then((r) => {
        if (cancelled) return;
        setSessions(openSessions(r.data));
      })
      .catch((e: Error) => {
        if (cancelled) return;
        setError(e.message);
        setSessions([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [listingId]);

  return { sessions, loading, error };
}
