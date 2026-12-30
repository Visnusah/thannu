import AsyncStorage from '@react-native-async-storage/async-storage'
import * as firebaseAuthModule from '@firebase/auth'
import Constants from 'expo-constants'
import { getApp, getApps, initializeApp, type FirebaseApp } from 'firebase/app'
import {
  createUserWithEmailAndPassword,
  getAuth,
  initializeAuth,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  type Auth,
  type Persistence,
  type Unsubscribe,
  type User,
} from 'firebase/auth'
import { Platform } from 'react-native'

// Email and password sign-in with Firebase. Firebase keeps the passwords; the
// app only holds the session, and `api.ts` sends its ID token to our server.

// Exists in the React Native build of Firebase but not in its types.
const { getReactNativePersistence } = firebaseAuthModule as typeof firebaseAuthModule & {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Persistence
}

type FirebaseConfig = {
  apiKey: string
  authDomain: string
  projectId: string
  storageBucket: string
  messagingSenderId: string
  appId: string
}

// EAS builds get the values from app.config.ts, local ones from .env.local.
const fromBuild: Partial<FirebaseConfig> = Constants.expoConfig?.extra?.firebase ?? {}
const pick = (key: keyof FirebaseConfig, fromEnv: string | undefined): string =>
  (fromBuild[key] || fromEnv || '').trim()

const config: FirebaseConfig = {
  apiKey: pick('apiKey', process.env.EXPO_PUBLIC_FIREBASE_API_KEY),
  authDomain: pick('authDomain', process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN),
  projectId: pick('projectId', process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID),
  storageBucket: pick('storageBucket', process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET),
  messagingSenderId: pick('messagingSenderId', process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID),
  appId: pick('appId', process.env.EXPO_PUBLIC_FIREBASE_APP_ID),
}

/** False until every value from SETUP.md, step 1 has been filled in. */
export const isFirebaseConfigured = Object.values(config).every(Boolean)

function createAuth(app: FirebaseApp): Auth {
  if (Platform.OS === 'web') return getAuth(app)
  try {
    return initializeAuth(app, { persistence: getReactNativePersistence(AsyncStorage) })
  } catch (error) {
    // Fast refresh runs this file again while the first instance still exists.
    if ((error as { code?: string }).code === 'auth/already-initialized') return getAuth(app)
    throw error
  }
}

const auth: Auth | null = isFirebaseConfigured
  ? createAuth(getApps().length > 0 ? getApp() : initializeApp(config))
  : null

function requireAuth(): Auth {
  if (!auth) throw new Error('Firebase is not set up yet. Follow SETUP.md, step 1.')
  return auth
}

/** Calls `listener` now and whenever someone signs in or out. */
export function subscribeToAuthState(listener: (user: User | null) => void): Unsubscribe {
  if (auth) return onAuthStateChanged(auth, listener)
  listener(null)
  return () => undefined
}

export async function signIn(email: string, password: string): Promise<User> {
  return (await signInWithEmailAndPassword(requireAuth(), email.trim(), password)).user
}

export async function signUp(email: string, password: string): Promise<User> {
  return (await createUserWithEmailAndPassword(requireAuth(), email.trim(), password)).user
}

/**
 * Emails a link to choose a new password. Succeeds for an unknown address too,
 * so nobody can use this to find out who has an account.
 */
export async function sendPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(requireAuth(), email.trim())
  } catch (error) {
    if ((error as { code?: string }).code !== 'auth/user-not-found') throw error
  }
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(requireAuth())
}

/**
 * The ID token that proves to the server who is signed in. Fails when `userId`
 * is no longer that person, so one user's data never goes out as another's.
 */
export async function getIdToken(userId: string): Promise<string> {
  const user = auth?.currentUser
  if (user?.uid !== userId) throw new Error('This user is not signed in any more.')
  return user.getIdToken()
}

const errorMessages: Record<string, string> = {
  'auth/invalid-credential': 'That email or password is not right.',
  'auth/wrong-password': 'That email or password is not right.',
  'auth/user-not-found': 'That email or password is not right.',
  'auth/email-already-in-use': 'An account already uses that email. Try signing in.',
  'auth/invalid-email': 'Enter a valid email address.',
  'auth/weak-password': 'Use a password with at least 6 characters.',
  'auth/user-disabled': 'This account has been turned off.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment and try again.',
  'auth/network-request-failed': 'Check your internet connection and try again.',
  // Setup mistakes, see SETUP.md.
  'auth/operation-not-allowed': 'Email sign-in is turned off. Turn on Email/Password in the Firebase console.',
  'auth/configuration-not-found': 'Authentication is not turned on in this Firebase project yet.',
  'auth/invalid-api-key': 'The Firebase API key is not right. Check .env.local.',
  'auth/api-key-not-valid.-please-pass-a-valid-api-key.': 'The Firebase API key is not right. Check .env.local.',
}

export function getFirebaseErrorMessage(error: unknown): string {
  const code = (error as { code?: string } | null)?.code ?? ''
  if (errorMessages[code]) return errorMessages[code]
  return error instanceof Error && error.message ? error.message : 'Something went wrong. Please try again.'
}
