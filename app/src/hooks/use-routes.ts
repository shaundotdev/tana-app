import { useCallback, useEffect, useState } from 'react';

import { api, type RouteDetail } from '@/lib/api';

type State =
  | { status: 'loading'; routes: RouteDetail[] }
  | { status: 'ready'; routes: RouteDetail[] }
  | { status: 'error'; routes: RouteDetail[]; message: string };

/** Every route with its line and stops. Day 9 adds an AsyncStorage cache for offline use. */
export function useRoutes() {
  const [state, setState] = useState<State>({ status: 'loading', routes: [] });

  const load = useCallback(async () => {
    setState((s) => ({ status: 'loading', routes: s.routes }));
    try {
      const summaries = await api.routes();
      const routes = await Promise.all(summaries.map((r) => api.route(r.id)));
      setState({ status: 'ready', routes });
    } catch (e) {
      setState((s) => ({ status: 'error', routes: s.routes, message: (e as Error).message }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
