import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { api, type StopDepartures } from '@/lib/api';

const REFRESH_MS = 20_000;
const LIMIT = 10;

type State = {
  status: 'loading' | 'ready' | 'error';
  data: StopDepartures | null;
  updatedAt: number | null;
  message?: string;
};

/** The next buses at one stop, refreshed every 20 s while the screen is focused. */
export function useStopDepartures(id: string | undefined) {
  const [state, setState] = useState<State>({ status: 'loading', data: null, updatedAt: null });

  const load = useCallback(
    async (quiet = false) => {
      if (!id) return;
      if (!quiet) setState((s) => ({ ...s, status: 'loading' }));
      try {
        const data = await api.departures(id, LIMIT);
        setState({ status: 'ready', data, updatedAt: Date.now() });
      } catch (e) {
        // A failed background refresh keeps the last departures on screen.
        if (!quiet) setState((s) => ({ ...s, status: 'error', message: (e as Error).message }));
      }
    },
    [id],
  );

  useEffect(() => {
    load();
  }, [load]);

  useFocusEffect(
    useCallback(() => {
      const t = setInterval(() => load(true), REFRESH_MS);
      return () => clearInterval(t);
    }, [load]),
  );

  return { ...state, reload: load };
}
