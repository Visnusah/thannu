/**
 * On Android, expo-sharing opens the app through `thannu://expo-sharing`. That
 * is not a screen: open Home and let ShareReceiver show the save popup.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }) {
  try {
    const parsed = new URL(path, 'thannu://app')
    if (parsed.hostname === 'expo-sharing' || parsed.pathname === '/expo-sharing') {
      return '/'
    }
  } catch {
    // Keep the original path when an external app sends a malformed URL.
  }

  return path
}
