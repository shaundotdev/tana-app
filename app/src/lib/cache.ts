import AsyncStorage from '@react-native-async-storage/async-storage';

import { api, type RouteDetail } from '@/lib/api';

const PREFIX = 'tana.cache.';

/** Saves a successful API response so the app still has it offline. */
export async function saveCache<T>(key: string, data: T) {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify({ savedAt: Date.now(), data }));
  } catch {
    // Storage full or unavailable: the app still works online.
  }
}

export async function loadCache<T>(key: string): Promise<{ savedAt: number; data: T } | null> {
  try {
    const raw = await AsyncStorage.getItem(PREFIX + key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export const ROUTES_KEY = 'routes';

/** Fetches and saves every route in the background, so the timetable is ready if the connection drops. */
export async function refreshRoutesCache() {
  try {
    const summaries = await api.routes();
    await saveCache(ROUTES_KEY, await Promise.all(summaries.map((r) => api.route(r.id))));
  } catch {
    // Offline already: keep whatever was saved before.
  }
}

/** Every route with its stops and timetable, from the last time the app was online. */
export async function cachedRoutes(): Promise<RouteDetail[] | null> {
  const hit = await loadCache<RouteDetail[]>(ROUTES_KEY);
  return hit && hit.data.length > 0 ? hit.data : null;
}
