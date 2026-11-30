import AsyncStorage from '@react-native-async-storage/async-storage';

export type AppMode = 'rider' | 'driver';

const KEY = 'tana.mode';

/** The app reopens in whichever mode was used last. */
export async function getSavedMode(): Promise<AppMode> {
  try {
    return (await AsyncStorage.getItem(KEY)) === 'driver' ? 'driver' : 'rider';
  } catch {
    return 'rider';
  }
}

export async function saveMode(mode: AppMode): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, mode);
  } catch {
    // Not fatal: the app just opens in rider mode next time.
  }
}
