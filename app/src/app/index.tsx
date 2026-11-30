import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';

import { type AppMode, getSavedMode } from '@/lib/mode';

/** Reopens the app in the last-used mode (rider by default). */
export default function Index() {
  const [mode, setMode] = useState<AppMode | null>(null);

  useEffect(() => {
    getSavedMode().then(setMode);
  }, []);

  if (mode === null) return null; // splash screen is still showing
  return <Redirect href={mode === 'driver' ? '/driver' : '/home'} />;
}
