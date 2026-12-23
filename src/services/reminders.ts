import { Platform } from 'react-native'

const REMINDER_ID = 'thannu-new-saves'
const CHANNEL_ID = 'reminders'

// Loaded on demand: Expo Go on Android logs errors when this module is imported
// at startup, and the web has no local notifications.
const load = () => import('expo-notifications')

export type ReminderPermission = 'granted' | 'denied' | 'unavailable'

export async function requestReminderPermission(): Promise<ReminderPermission> {
  if (Platform.OS === 'web') return 'unavailable'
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
  if (Platform.OS === 'web') return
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
  if (Platform.OS === 'web') return () => undefined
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
