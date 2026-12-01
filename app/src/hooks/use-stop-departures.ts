import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { api, type StopDepartures } from '@/lib/api';
import { cachedRoutes } from '@/lib/cache';
import { scheduledDepartures } from '@/lib/timetable';

const REFRESH_MS = 20_000;
const LIMIT = 10;

type State = {
  status: 'loading' | 'ready' | 'error';
  data: StopDepartures | null;
  updatedAt: number | null;
  /** True when the server couldn't be reached and these are timetable times worked out on the phone. */
  offline: boolean;
  message?: string;
};

/** The stop's timetable from saved route data, for when the server can't be reached. */
async function offlineDepartures(stopId: string): Promise<StopDepartures | null> {
  const routes = await cachedRoutes();
  const stop = routes?.flatMap((r) => r.stops).find((s) => s.stop_id === stopId);
  if (!routes || !stop) return null;
  return {
    stop: { id: stop.stop_id, name: stop.name, lat: stop.lat, lon: stop.lon },
    departures: scheduledDepartures(routes, stopId, Date.now(), LIMIT),
    note: '',
  };
}

/** The next buses at one stop, refreshed every 20 s while the screen is focused. */
export function useStopDepartures(id: string | undefined) {
  const [state, setState] = useState<State>({ status: 'loading', data: null, updatedAt: null, offline: false });

  const load = useCallback(
    async (quiet = false) => {
      if (!id) return;
      if (!quiet) setState((s) => ({ ...s, status: 'loading' }));
      try {
        const data = await api.departures(id, LIMIT);
        setState({ status: 'ready', data, updatedAt: Date.now(), offline: false });
      } catch (e) {
        const offline = await offlineDepartures(id);
        if (offline) setState({ status: 'ready', data: offline, updatedAt: Date.now(), offline: true });
        else if (!quiet) setState((s) => ({ ...s, status: 'error', message: (e as Error).message }));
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
