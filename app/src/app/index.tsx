import { Redirect } from 'expo-router';

// Rider mode is the default entry point; driver mode is reachable via the mode switch.
export default function Index() {
  return <Redirect href="/home" />;
}
