// Backend URL. Set EXPO_PUBLIC_API_URL in .env.local to switch environments:
//   dev:  https://unisova-backend-dev.up.railway.app
//   prod: https://unistay-backend-production.up.railway.app
// Restart with `npx expo start -c` after changing it.
export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? "https://unisova-backend-dev.up.railway.app"
).replace(/\/+$/, "");

// Website used for links the app hands off to (messages, Terms, Privacy).
// Follows the backend: staging API -> staging site, production API ->
// unisova.com. Override with EXPO_PUBLIC_WEB_URL if needed.
export const WEB_URL = (
  process.env.EXPO_PUBLIC_WEB_URL ??
  (API_URL.includes("unistay-backend-production")
    ? "https://www.unisova.com"
    : "https://staging.unisova.com")
).replace(/\/+$/, "");
