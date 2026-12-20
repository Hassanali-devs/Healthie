import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { onUnlocked } from '@/src/gamification/signal';
import { useApp } from '@/src/state/app';
import { hasUnreadInbox } from './inbox';

/** Whether the bell has something new. Rechecks on focus, on returning to the app, and when a badge lands. */
export function useUnreadInbox(): boolean {
  const { db, account } = useApp();
  const [unread, setUnread] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!db || !account) return undefined;
      let live = true;
      const check = () => {
        hasUnreadInbox(db, account.id)
          .then((next) => { if (live) setUnread(next); })
          .catch(() => undefined);
      };
      check();
      const app = AppState.addEventListener('change', (state) => { if (state === 'active') check(); });
      const stopUnlocks = onUnlocked(check);
      return () => {
        live = false;
        app.remove();
        stopUnlocks();
      };
    }, [db, account]),
  );

  return unread;
}
