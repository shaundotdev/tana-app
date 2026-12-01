import { useSyncExternalStore } from 'react';

import { getAlerts, subscribeAlerts } from '@/lib/alerts';

/** Every active "Notify me" alert, shared across screens. */
export function useAlerts() {
  return useSyncExternalStore(subscribeAlerts, getAlerts, getAlerts);
}
