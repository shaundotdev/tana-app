import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { Departure } from '@/lib/api';

/** "Tell me when this bus is N minutes from my stop." */
export type BusAlert = {
  id: string;
  stopId: string;
  stopName: string;
  routeId: string;
  routeName: string;
  routeColor: string;
  direction: Departure['direction'];
  headsign: string;
  tripId: string;
  /** Latest known arrival time at the stop; updated as live ETAs change. */
  time: string;
  leadMin: number;
  /** The scheduled phone notification, or null when notifications are off (in-app only). */
  notificationId: string | null;
};

const KEY = 'tana.alerts';
const CHANNEL = 'bus-alerts';
/** Reschedule only when the ETA moves by more than this, to avoid churn. */
const RESCHEDULE_MS = 30_000;

// A tiny external store: shared by every screen and the background watcher, persisted on the phone.
let alerts: BusAlert[] = [];
let loaded = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(alerts)).catch(() => {});
}

export function subscribeAlerts(listener: () => void) {
  listeners.add(listener);
  if (!loaded) {
    loaded = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (!raw) return;
        alerts = (JSON.parse(raw) as BusAlert[]).filter((a) => Date.parse(a.time) > Date.now() - 60_000);
        listeners.forEach((l) => l());
      })
      .catch(() => {});
  }
  return () => {
    listeners.delete(listener);
  };
}

export const getAlerts = () => alerts;

/** Call once at startup: show alerts as banners even while the app is open. */
export function configureNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    // Android 8+ needs a channel, and Android 13+ only prompts for permission once one exists.
    Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Bus alerts',
      importance: AndroidImportance.HIGH,
    }).catch(() => {});
  }
}

async function notificationsAllowed() {
  if (Platform.OS === 'web') return false;
  try {
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export const fireAt = (a: Pick<BusAlert, 'time' | 'leadMin'>) => Date.parse(a.time) - a.leadMin * 60_000;

async function schedule(a: BusAlert): Promise<string | null> {
  const at = fireAt(a);
  const minsLeft = Math.max(1, Math.round((Date.parse(a.time) - Math.max(at, Date.now())) / 60_000));
  try {
    return await Notifications.scheduleNotificationAsync({
      content: {
        title: `Bus to ${a.headsign} is close`,
        body: `It reaches ${a.stopName} in about ${minsLeft} min. Time to head to the stop.`,
        sound: true,
      },
      trigger:
        at <= Date.now() + 1000
          ? null // already within the chosen time: tell them now
          : { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at, channelId: CHANNEL },
    });
  } catch {
    return null;
  }
}

function cancel(a: BusAlert) {
  if (a.notificationId) Notifications.cancelScheduledNotificationAsync(a.notificationId).catch(() => {});
}

/** Sets an alert for one bus at one stop. Returns false when phone notifications are off. */
export async function addAlert(d: Departure, stop: { id: string; name: string }, leadMin: number) {
  const allowed = await notificationsAllowed();
  const alert: BusAlert = {
    id: `${stop.id}:${d.trip_id}:${Date.now()}`,
    stopId: stop.id,
    stopName: stop.name,
    routeId: d.route_id,
    routeName: d.route_name,
    routeColor: d.route_color,
    direction: d.direction,
    headsign: d.headsign,
    tripId: d.trip_id,
    time: d.time,
    leadMin,
    notificationId: null,
  };
  alert.notificationId = allowed ? await schedule(alert) : null;
  // One alert per bus per stop: a new one replaces the old.
  alerts
    .filter((a) => a.stopId === stop.id && a.tripId === d.trip_id)
    .forEach(cancel);
  alerts = [...alerts.filter((a) => !(a.stopId === stop.id && a.tripId === d.trip_id)), alert];
  emit();
  return allowed;
}

export function removeAlert(id: string) {
  const a = alerts.find((x) => x.id === id);
  if (!a) return;
  cancel(a);
  alerts = alerts.filter((x) => x.id !== id);
  emit();
}

/** How far a bus's ETA can plausibly move between checks. Beyond this it's a different run. */
const SAME_BUS_WINDOW_MS = 20 * 60_000;

/**
 * The departure in a fresh list that is this alert's bus: the same trip if it's still close to
 * the last known time, else the nearest run of the same route and direction. Once the bus has
 * passed, nothing matches and the alert expires, rather than jumping to a later run.
 */
export function matchDeparture(a: BusAlert, deps: Departure[]) {
  const t = Date.parse(a.time);
  const candidates = deps
    .filter((d) => d.route_id === a.routeId && d.direction === a.direction)
    .map((d) => ({ d, gap: Math.abs(Date.parse(d.time) - t) }))
    .filter(({ gap }) => gap < SAME_BUS_WINDOW_MS);
  return (
    candidates.find(({ d }) => d.trip_id === a.tripId)?.d ?? candidates.sort((x, y) => x.gap - y.gap)[0]?.d ?? null
  );
}

/** Follows the bus's latest ETA (a live bus replaces its timetable slot), rescheduling the notification. */
export async function refreshAlert(id: string, d: Departure) {
  const a = alerts.find((x) => x.id === id);
  if (!a) return;
  const moved = Math.abs(Date.parse(d.time) - Date.parse(a.time)) > RESCHEDULE_MS;
  const notYetFired = fireAt(a) > Date.now();
  let notificationId = a.notificationId;
  if (moved && notYetFired && a.notificationId) {
    cancel(a);
    notificationId = await schedule({ ...a, time: d.time });
  }
  alerts = alerts.map((x) => (x.id === id ? { ...x, time: d.time, tripId: d.trip_id, notificationId } : x));
  emit();
}

/** Drops alerts whose bus has been and gone. */
export function pruneAlerts(now = Date.now()) {
  const gone = alerts.filter((a) => Date.parse(a.time) < now - 60_000);
  if (gone.length === 0) return;
  gone.forEach(cancel);
  alerts = alerts.filter((a) => !gone.includes(a));
  emit();
}
