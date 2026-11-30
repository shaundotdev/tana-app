import { router } from 'expo-router';

import { Segmented } from '@/components/ui';
import { type AppMode, saveMode } from '@/lib/mode';

/** Rider / Driver switch. Remembers the choice and swaps the whole navigation stack. */
export function ModeSwitch({ current }: { current: AppMode }) {
  const choose = async (mode: AppMode) => {
    if (mode === current) return;
    await saveMode(mode);
    router.replace(mode === 'rider' ? '/home' : '/driver');
  };

  return (
    <Segmented
      value={current}
      onChange={choose}
      options={[
        { value: 'rider', label: 'Rider', icon: 'rider', hint: 'Mopalami' },
        { value: 'driver', label: 'Driver', icon: 'driver', hint: 'Mokgweetsi' },
      ]}
    />
  );
}
