// Expo reads app.json first, then this file. Everything stays in app.json;
// this only adds the Android Google Maps key, taken from
// GOOGLE_MAPS_ANDROID_API_KEY in .env.local, so the key never goes into git.
// iPhone uses Apple Maps and needs no key.
module.exports = ({ config }) => {
  const mapsKey = process.env.GOOGLE_MAPS_ANDROID_API_KEY;
  if (!mapsKey) return config;
  return {
    ...config,
    android: {
      ...config.android,
      config: {
        ...(config.android && config.android.config),
        googleMaps: { apiKey: mapsKey },
      },
    },
  };
};
