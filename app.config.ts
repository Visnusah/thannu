import type { ConfigContext, ExpoConfig } from 'expo/config'

/**
 * Expo evaluates this file at config time with `config` set to the parsed
 * app.json. We inject the Firebase web config into `extra` so it is baked
 * into the manifest and available in release builds, where `.env.local`
 * is not loaded.
 *
 * Values come from EXPO_PUBLIC_FIREBASE_* env vars (set in .env.local for
 * local dev, and sent to EAS with `npm run env:push` for builds).
 */
export default function appConfig({ config }: ConfigContext): ExpoConfig {
  const base = { ...config } as ExpoConfig
  // Better a build that stops here than an app nobody can sign in to.
  if (process.env.EAS_BUILD === 'true' && !process.env.EXPO_PUBLIC_FIREBASE_API_KEY) {
    throw new Error('The Firebase settings are missing from this build. Run "npm run env:push" first (SETUP.md, step 4).')
  }
  return {
    ...base,
    extra: {
      ...base.extra,
      firebase: {
        apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY ?? '',
        authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ?? '',
        projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ?? '',
        storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ?? '',
        messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ?? '',
        appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID ?? '',
        measurementId: process.env.EXPO_PUBLIC_FIREBASE_MEASUREMENT_ID ?? '',
      },
    },
  }
}
