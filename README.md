# thannu


Built with [Expo](https://expo.dev) and React Native. Sign-in uses Firebase and the library is kept in MongoDB Atlas, through the small server in `server/`. **Follow [SETUP.md](SETUP.md) to fill in your own Firebase and MongoDB settings.**

Uses **[development builds](https://docs.expo.dev/develop/development-builds/introduction/)**: you compile the app once (locally or in the cloud with EAS), install it on your simulator or phone, and from then on iterate with instant JavaScript reloads. Expo Go is not supported — this app ships native modules, and the incoming share receiver requires a custom native build.

## What's inside

- **Expo SDK 57** (React Native 0.86, React 19.2.3) with **expo-router** file-based routing and typed routes
- **Development-build workflow** — `expo-dev-client` plus an `eas.json` with development, preview, and production build profiles
- **Design token theme system** — semantic colors, spacing, typography, and radius scales in `src/lib/theme.ts`, with full light/dark support
- **Persisted theme picker** — light/dark/system mode on the Settings tab, stored with Zustand + AsyncStorage and restored on launch (the splash screen holds until the saved theme loads, so there's no wrong-theme flash)
- **UI primitives** — `Button`, `Card`, `Input`, and `Text` components built on the theme tokens, exercised by a "Design preview" section on the home screen so a restyle is visible immediately
- **Shared `Screen` scaffold** — safe areas, tab-bar clearance, and wide-screen max width handled in one place
- **Error boundaries** — a global boundary in the root layout plus a `ScreenErrorBoundary` wrapping every screen
- **Local storage** — `@react-native-async-storage/async-storage` with typed helpers in `src/lib/storage.ts`
- **Common device capabilities pre-installed** — camera, photo picker, media library, location, haptics, video, SVG, gradients, blur, clipboard, sharing, file system, and WebView, with permissions pre-configured — their native code is already in your development build, so reaching for them never requires a rebuild
- **Incoming link sharing** — share a web link from Instagram, TikTok, YouTube, X, Reddit, Pinterest, Safari, or another app into Thannu; it is saved to **Unsorted** and appears as an unreviewed save. This is link-only for now; shared images and videos are not imported.
- **TypeScript strict mode**, ESLint, and the **React Compiler** (automatic memoization)
- **CLAUDE.md** — project conventions so your AI assistant writes correct, current Expo code

## Requirements

- [Node.js](https://nodejs.org) 22.24 or newer
- For local builds: Xcode (Mac only) for iOS, Android Studio for Android
- Or a free [Expo account](https://expo.dev) to compile in the cloud with [EAS Build](https://docs.expo.dev/build/introduction/) — no Xcode or Android Studio needed

## Get started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Build and install the app once. Locally, with Xcode / Android Studio installed:

   ```bash
   npm run ios       # iOS Simulator
   npm run android   # Android Emulator
   ```

   Or in the cloud with EAS (link your Expo account first, then build):

   ```bash
   npm install -g eas-cli   # once
   eas init
   eas build --profile development --platform ios       # iPhone
   eas build --profile development --platform android   # Android device
   ```

3. Develop:

   ```bash
   npm start
   ```

   The dev server connects to your installed development build — from here on it's instant reloads. Press `w` to open the web version.

After enabling or changing the incoming share receiver in `app.json`, rebuild the native app so iOS gets the share extension and Android gets the `SEND` intent filters. Expo Go cannot appear in the system share sheet for this project. On iOS the share menu opens a small native popup (`targets/share-popup`) that saves without opening the app; on Android the app opens with only the save popup showing.

To try the app in Expo Go, run `npx expo start --go` and scan the QR code.

## Project structure

```
src/
├── app/            # Screens — each file is a route
├── components/
│   ├── ui/         # Sticker, IconButton, BottomSheet, Text, Input
│   ├── error/      # Error boundaries
│   └── Screen      # Shared screen scaffold (safe areas, max width)
├── hooks/          # Theme, cloud sync, saving links
├── lib/            # theme.ts (design tokens), files, dialogs, link sources
├── services/       # Backup and import, link previews, reminders, Firebase sign-in, server client
└── stores/         # Zustand stores (links, collections, settings, theme)
server/             # API between the app and MongoDB Atlas (Node, Express)
```

## Where to make changes

- Screens live in `src/app/` — each file is a route ([file-based routing](https://docs.expo.dev/router/introduction/)); wrap screen content in the shared `Screen` component
- Colors, spacing, and typography all come from `src/lib/theme.ts` — change the tokens there and the whole app follows
- Reusable components live in `src/components/ui/`
- Global state goes in `src/stores/` (see `themeStore.ts` for the persisted-store pattern)

Add new libraries with `npx expo install <package>` (not plain `npm install`) so versions stay compatible with the SDK.

## Useful commands

```bash
npm run lint       # ESLint
npm run typecheck  # TypeScript
npm run server     # API server on port 4000

# Server tests. Use a local MongoDB, never the real one.
TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm run server:test
```

## License

© Kealy Studio. Provided to students of the App Dev with AI course for use in their own projects. Not for redistribution as a starter kit.
