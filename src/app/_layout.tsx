import { Sora_400Regular, Sora_600SemiBold, Sora_700Bold, useFonts } from '@expo-google-fonts/sora'
import {
  Stack,
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
  useRootNavigationState,
  useRouter,
  useSegments,
} from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect } from 'react'
import { Platform } from 'react-native'

import '@/global.css'

import { UndoToast } from '@/components'
import { ErrorBoundary } from '@/components/error'
import { ShareReceiver } from '@/components/ShareReceiver'
import { useAuth, useCloudSync, useIsDark, useNewSavesReminder, useSharePopup } from '@/hooks'
import { getColors } from '@/lib'
import { useThemeHydration } from '@/stores'

if (Platform.OS !== 'web') {
  SplashScreen.preventAutoHideAsync()
}

// Keep Home underneath when a link or notification opens another screen first.
export const unstable_settings = { anchor: 'index' }

/** Background work for a signed-in user, and messages shown above every screen. */
function AppServices({ userId, ready }: { userId: string | null; ready: boolean }) {
  useNewSavesReminder(ready && userId !== null)
  useSharePopup(userId, ready)
  if (!userId || !ready) return null
  return (
    <>
      <ShareReceiver />
      <UndoToast />
    </>
  )
}

export default function RootLayout() {
  const isDark = useIsDark()
  const themeReady = useThemeHydration()
  const [fontsLoaded, fontError] = useFonts({ Sora_400Regular, Sora_600SemiBold, Sora_700Bold })
  const { user, initializing: authInitializing } = useAuth()
  const libraryReady = useCloudSync(user?.uid ?? null)
  const router = useRouter()
  const segments = useSegments()
  const navigationState = useRootNavigationState()

  const isAuthRoute = segments[0] === 'login' || segments[0] === 'register'
  const ready = themeReady && libraryReady && !authInitializing && (fontsLoaded || fontError !== null)

  useEffect(() => {
    if (ready) SplashScreen.hideAsync()
  }, [ready])

  useEffect(() => {
    if (!navigationState?.key || authInitializing) return

    if (!user && !isAuthRoute) {
      router.replace('/login')
    } else if (user && isAuthRoute) {
      router.replace('/')
    }
  }, [authInitializing, isAuthRoute, navigationState?.key, router, user])

  // Hold the splash screen until everything the first frame needs has loaded.
  // Web renders immediately: its static output has no splash screen.
  if (!ready && Platform.OS !== 'web') {
    return null
  }

  const colors = getColors(isDark)
  const base = isDark ? DarkTheme : DefaultTheme
  const navigationTheme = {
    ...base,
    colors: { ...base.colors, background: colors.background, text: colors.text },
  }

  return (
    <ErrorBoundary>
      <ThemeProvider value={navigationTheme}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          {/* Swiping sideways moves between links here, so only the edge goes back. */}
          <Stack.Screen name="save/[id]" options={{ fullScreenGestureEnabled: false }} />
          <Stack.Screen
            name="review"
            options={{ presentation: 'fullScreenModal', animation: 'slide_from_bottom' }}
          />
          <Stack.Screen
            name="share"
            options={{
              presentation: 'transparentModal',
              animation: 'none',
              contentStyle: { backgroundColor: 'transparent' },
            }}
          />
        </Stack>
        <AppServices userId={user?.uid ?? null} ready={ready} />
      </ThemeProvider>
    </ErrorBoundary>
  )
}
