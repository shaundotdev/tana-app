import { useCallback, useEffect, useState } from 'react';

import { api, type RouteDetail } from '@/lib/api';
import { cachedRoutes, ROUTES_KEY, saveCache } from '@/lib/cache';

type State =
  | { status: 'loading'; routes: RouteDetail[]; offline: boolean }
  | { status: 'ready'; routes: RouteDetail[]; offline: boolean }
  | { status: 'error'; routes: RouteDetail[]; offline: boolean; message: string };

/**
 * Every route with its line, stops and timetable. Saved on the phone after each successful
 * load, and served from there when the server can't be reached (`offline: true`).
 */
export function useRoutes() {
  const [state, setState] = useState<State>({ status: 'loading', routes: [], offline: false });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading' }));
    try {
      const summaries = await api.routes();
      const routes = await Promise.all(summaries.map((r) => api.route(r.id)));
      saveCache(ROUTES_KEY, routes);
      setState({ status: 'ready', routes, offline: false });
    } catch (e) {
      const cached = await cachedRoutes();
      if (cached) setState({ status: 'ready', routes: cached, offline: true });
      else setState((s) => ({ ...s, status: 'error', message: (e as Error).message }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
