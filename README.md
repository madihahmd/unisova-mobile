# UniSova Mobile

The UniSova mobile app: student housing, roommates, marketplace and services.
Built with Expo (React Native) and Expo Router.

## Requirements

- Node.js (LTS version)
- One of:
  - Android Studio with an emulator, or
  - the Expo Go app on an Android or iOS phone

## Getting started

```
git clone https://github.com/madihahmd/unisova-mobile.git
cd unisova-mobile
npm install
npx expo start
```

Then press `a` to open the app in the Android emulator, or scan the QR code with Expo Go on your phone.

## Choosing the server

By default the app connects to the **staging** server (test data, safe to experiment with).

To change it, copy `.env.example` to a new file named `.env.local` and keep the line you need:

| Server | Line in `.env.local` | Matches |
|---|---|---|
| Staging | `EXPO_PUBLIC_API_URL=https://unisova-backend-dev.up.railway.app` | staging.unisova.com |
| Production | `EXPO_PUBLIC_API_URL=https://unistay-backend-production.up.railway.app` | www.unisova.com |

On production, anything you post or change is live and visible to real users.

After changing `.env.local`, restart with:

```
npx expo start -c
```

`.env.local` stays on your machine and is not committed.

## Project structure

```
src/
  app/          screens and navigation (Expo Router)
  api/          calls to the backend
  components/   shared UI pieces
  constants/    config, theme and option lists
  contexts/     sign-in and saved-items state
  data/         university and marketplace data
  hooks/        shared hooks
  types/        TypeScript types
  utils/        helpers (validation, uploads, formatting)
assets/         app icons and splash image
```

## Checking the code

```
npx tsc --noEmit
```
