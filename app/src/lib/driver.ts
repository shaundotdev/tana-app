import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = 'tana.driverVehicleId';

/** A stable ID for this phone as a bus, so restarting a trip doesn't leave a ghost bus behind. */
export async function getDriverVehicleId() {
  const saved = await AsyncStorage.getItem(KEY);
  if (saved) return saved;
  const id = `phone-${Math.random().toString(36).slice(2, 8)}`;
  await AsyncStorage.setItem(KEY, id);
  return id;
}
