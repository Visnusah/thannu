import { useRouter } from 'expo-router'
import { useEffect } from 'react'
import { AppState } from 'react-native'

import { useSaveLink } from '@/hooks/useSaveLink'
import { useLibraryActions } from '@/hooks/useLibraryActions'
import { onReminderTapped, updateNewSavesReminder } from '@/services/reminders'
import { publishCollections, takePendingShares } from '@/services/sharedInbox'
import { UNSORTED_COLLECTION_ID, useCollectionsStore, useLinksStore, useSettingsStore } from '@/stores'

/** Keep the daily "new saves waiting" reminder up to date. */
export function useNewSavesReminder(ready: boolean): void {
  const router = useRouter()
  const enabled = useSettingsStore((state) => state.newSaveReminders)
  const time = useSettingsStore((state) => state.digestTime)
  const count = useLinksStore((state) => state.links.filter((link) => link.reviewedAt === null).length)

  useEffect(() => {
    if (!ready) return
    updateNewSavesReminder({ enabled, count, time }).catch((error) =>
      console.warn('[useNewSavesReminder] Could not schedule:', error)
    )
  }, [ready, enabled, count, time])

  useEffect(() => {
    if (!ready) return
    let active = true
    let remove: (() => void) | undefined
    onReminderTapped(() => router.push('/review'))
      .then((unsubscribe) => {
        if (active) remove = unsubscribe
        else unsubscribe()
      })
      .catch((error) => console.warn('[useNewSavesReminder] Tap listener failed:', error))
    return () => {
      active = false
      remove?.()
    }
  }, [ready, router])
}

/** Exchange data with the iOS share popup. Does nothing where it is missing. */
export function useSharePopup(userId: string | null, ready: boolean): void {
  const saveLink = useSaveLink()
  const { pushCollection } = useLibraryActions()

  // App → popup, shortly after the library settles.
  useEffect(() => {
    if (!ready) return
    let timer: ReturnType<typeof setTimeout> | undefined
    const publish = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        publishCollections(
          userId,
          useCollectionsStore.getState().collections,
          useLinksStore.getState().links,
          useSettingsStore.getState().collectionSort
        )
      }, 500)
    }
    publish()
    const unsubscribers = [useCollectionsStore.subscribe(publish), useLinksStore.subscribe(publish)]
    return () => {
      clearTimeout(timer)
      unsubscribers.forEach((unsubscribe) => unsubscribe())
    }
  }, [ready, userId])

  // Popup → app, at launch and whenever the app comes back.
  useEffect(() => {
    if (!ready || !userId) return
    const collect = () => {
      for (const share of takePendingShares(userId)) {
        const store = useCollectionsStore.getState()
        const { newCollection } = share
        if (newCollection && !store.collections.some((item) => item.id === newCollection.id)) {
          pushCollection(store.addCollection(newCollection)).catch((error) =>
            console.warn('[useSharePopup] Collection sync failed:', error)
          )
        }
        const exists = useCollectionsStore.getState().collections.some((item) => item.id === share.collectionId)
        saveLink({ url: share.url, collectionId: exists ? share.collectionId : UNSORTED_COLLECTION_ID })
      }
    }
    collect()
    const subscription = AppState.addEventListener('change', (status) => {
      if (status === 'active') collect()
    })
    return () => subscription.remove()
  }, [ready, userId, saveLink, pushCollection])
}
