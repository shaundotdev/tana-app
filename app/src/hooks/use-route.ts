import { useCallback, useEffect, useState } from 'react';

import { api, type RouteDetail } from '@/lib/api';

type State =
  | { status: 'loading'; route: RouteDetail | null }
  | { status: 'ready'; route: RouteDetail }
  | { status: 'error'; route: RouteDetail | null; message: string };

/** One route with its line, stops and timetable summary. */
export function useRoute(id: string | undefined) {
  const [state, setState] = useState<State>({ status: 'loading', route: null });

  const load = useCallback(async () => {
    if (!id) return;
    setState((s) => ({ status: 'loading', route: s.route }));
    try {
      setState({ status: 'ready', route: await api.route(id) });
    } catch (e) {
      setState((s) => ({ status: 'error', route: s.route, message: (e as Error).message }));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}
