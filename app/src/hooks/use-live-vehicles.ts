import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';

import type { LiveMessage, Vehicle } from '@/lib/api';
import { WS_URL } from '@/lib/config';

export type LiveStatus = 'connecting' | 'live' | 'offline';

type VehicleMap = Record<string, Vehicle>;

function apply(prev: VehicleMap, routeId: string, msg: LiveMessage): VehicleMap {
  switch (msg.type) {
    case 'snapshot': {
      // The snapshot is the whole truth for its route: drop that route's old buses first.
      const next: VehicleMap = {};
      for (const [id, v] of Object.entries(prev)) if (v.route_id !== routeId) next[id] = v;
      for (const v of msg.vehicles) next[v.vehicle_id] = v;
      return next;
    }
    case 'vehicle':
      return { ...prev, [msg.vehicle.vehicle_id]: msg.vehicle };
    case 'removed': {
      if (!(msg.vehicle_id in prev)) return prev;
      const next = { ...prev };
      delete next[msg.vehicle_id];
      return next;
    }
    default:
      return prev;
  }
}

/**
 * Live buses on the given routes, over one WebSocket per route. Sockets are open only while
 * the screen is focused and the app is in the foreground, and reconnect with backoff.
 */
export function useLiveVehicles(routeIds: string[]) {
  const [vehicles, setVehicles] = useState<VehicleMap>({});
  const [openSockets, setOpenSockets] = useState(0);
  const [failing, setFailing] = useState(false);
  const [focused, setFocused] = useState(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const key = routeIds.join(',');

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => setAppActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!focused || !appActive || key === '') return;
    let disposed = false;
    const sockets: WebSocket[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];

    const connect = (routeId: string, attempt: number) => {
      const ws = new WebSocket(`${WS_URL}/live/routes/${encodeURIComponent(routeId)}`);
      sockets.push(ws);
      let opened = false;
      ws.onopen = () => {
        opened = true;
        setOpenSockets((n) => n + 1);
        setFailing(false);
      };
      ws.onmessage = (e) => {
        let msg: LiveMessage;
        try {
          msg = JSON.parse(String(e.data));
        } catch {
          return;
        }
        setVehicles((prev) => apply(prev, routeId, msg));
      };
      ws.onclose = () => {
        if (opened) setOpenSockets((n) => Math.max(0, n - 1));
        if (disposed) return;
        const next = opened ? 0 : attempt + 1;
        if (next >= 2) setFailing(true);
        // 1 s, 2 s, 4 s ... capped at 30 s. A sleeping Render service takes ~1 min to wake.
        timers.push(setTimeout(() => connect(routeId, next), Math.min(30_000, 1000 * 2 ** next)));
      };
    };

    key.split(',').forEach((id) => connect(id, 0));
    return () => {
      disposed = true;
      timers.forEach(clearTimeout);
      sockets.forEach((ws) => ws.close());
    };
  }, [focused, appActive, key]);

  const list = useMemo(() => Object.values(vehicles), [vehicles]);
  const status: LiveStatus = openSockets > 0 ? 'live' : failing ? 'offline' : 'connecting';
  return { vehicles: list, status };
}
