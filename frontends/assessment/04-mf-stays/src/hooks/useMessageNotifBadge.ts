import { useEffect, useState } from 'react';
import { staysApi } from '../api/client';
import { STAYS_NOTIFICATIONS_CHANGED } from '../constants/events';
import { useAuth } from '../context/AuthContext';

/** Unread message alerts for inbox badges and dots. */
export function useMessageNotifBadge() {
  const { user } = useAuth();
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (!user) {
      setCount(0);
      return;
    }
    const refresh = () => {
      staysApi
        .myNotifications({ unread: true, type: 'message' })
        .then((r) => setCount(r.data?.length ?? 0))
        .catch(() => setCount(0));
    };
    refresh();
    const timer = window.setInterval(refresh, 8_000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener(STAYS_NOTIFICATIONS_CHANGED, refresh);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener(STAYS_NOTIFICATIONS_CHANGED, refresh);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [user?.id]);

  return count;
}
