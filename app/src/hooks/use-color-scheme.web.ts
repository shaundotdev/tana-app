/** The app uses one light, pastel theme regardless of the phone's dark mode setting. */
export function useColorScheme() {
  return 'light' as const;
}
