import { isRunningInExpoGo } from 'expo'
import { Platform } from 'react-native'

const REMINDER_ID = 'thannu-new-saves'
const CHANNEL_ID = 'reminders'

/** The web has no local notifications, and Expo Go on Android dropped the module. */
const supported = Platform.OS !== 'web' && !(Platform.OS === 'android' && isRunningInExpoGo())

/**
 * Loaded on demand. In Expo Go the module prints two general notices about push
 * messages, which Thannu does not use, so those are left out of the log.
 */
async function load() {
  if (!isRunningInExpoGo()) return import('expo-notifications')
  const warn = console.warn
  console.warn = (...args: unknown[]) => {
    if (!String(args[0]).includes('expo-notifications')) warn(...args)
  }
  try {
    return await import('expo-notifications')
  } finally {
    console.warn = warn
  }
}

export type ReminderPermission = 'granted' | 'denied' | 'unavailable'

export async function requestReminderPermission(): Promise<ReminderPermission> {
  if (!supported) return 'unavailable'
  try {
    const Notifications = await load()
    const current = await Notifications.getPermissionsAsync()
    if (current.granted) return 'granted'
    if (!current.canAskAgain) return 'denied'
    return (await Notifications.requestPermissionsAsync()).granted ? 'granted' : 'denied'
  } catch (error) {
    console.warn('[reminders] Notifications unavailable:', error)
    return 'unavailable'
  }
}

/**
 * Keep one daily reminder in step with the number of unseen saves: scheduled
 * while there are some, cancelled when there are none or the setting is off.
 */
export async function updateNewSavesReminder({
  enabled,
  count,
  time,
}: {
  enabled: boolean
  count: number
  /** HH:mm */
  time: string
}): Promise<void> {
  if (!supported) return
  const Notifications = await load()

  if (!enabled || count === 0) {
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID)
    return
  }
  if ((await requestReminderPermission()) !== 'granted') return

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: 'New save reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    })
  }
  const [hour, minute] = time.split(':').map(Number)
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: {
      title: `${count} new ${count === 1 ? 'save' : 'saves'} waiting`,
      body: 'Take a minute to look through them.',
      data: { screen: 'review' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
      channelId: CHANNEL_ID,
    },
  })
}

/** Calls back when a reminder is tapped, including the tap that opened the app. */
export async function onReminderTapped(callback: () => void): Promise<() => void> {
  if (!supported) return () => undefined
  const Notifications = await load()
  const isReminder = (data: Record<string, unknown> | undefined) => data?.screen === 'review'

  const last = Notifications.getLastNotificationResponse()
  if (last && isReminder(last.notification.request.content.data)) {
    Notifications.clearLastNotificationResponse()
    callback()
  }
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    if (isReminder(response.notification.request.content.data)) callback()
  })
  return () => subscription.remove()
}
