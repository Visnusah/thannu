import { Alert, Platform } from 'react-native'

// react-native-web's Alert is a no-op, so confirmations silently do nothing in
// the browser. These helpers behave the same on every platform.

export function notify(title: string, message?: string): void {
  if (Platform.OS === 'web') {
    window.alert(message ? `${title}\n\n${message}` : title)
    return
  }
  Alert.alert(title, message)
}

/** Resolves true only when the user picks the confirm button. */
export function confirm({
  title,
  message,
  confirmLabel = 'OK',
  destructive = false,
}: {
  title: string
  message?: string
  confirmLabel?: string
  destructive?: boolean
}): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title))
  }
  return new Promise((resolve) => {
    Alert.alert(
      title,
      message,
      [
        { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
        {
          text: confirmLabel,
          style: destructive ? 'destructive' : 'default',
          onPress: () => resolve(true),
        },
      ],
      { cancelable: true, onDismiss: () => resolve(false) }
    )
  })
}
