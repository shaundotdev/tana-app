// Extends app.json with values that must stay out of git.
//
// GOOGLE_MAPS_ANDROID_KEY: Android draws maps with Google Maps, which needs an API key in the app.
// Set it as an EAS environment variable for builds (see the README). iOS uses Apple Maps and needs
// no key; Expo Go on Android has its own.
module.exports = ({ config }) => {
  const key = process.env.GOOGLE_MAPS_ANDROID_KEY;
  if (!key && process.env.EAS_BUILD_PLATFORM === 'android') {
    throw new Error('GOOGLE_MAPS_ANDROID_KEY is not set, so maps would crash on Android.');
  }
  return {
    ...config,
    plugins: [...(config.plugins ?? []), ['react-native-maps', { androidGoogleMapsApiKey: key }]],
  };
};
