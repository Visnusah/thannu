import { getSharedPayloads, useIncomingShare } from 'expo-sharing'
import { useRouter } from 'expo-router'
import { useEffect, useState } from 'react'

import { useSaveLink } from '@/hooks'
import { notify } from '@/lib'
import { extractSharedUrls } from '@/lib/incomingShare'
import { UNSORTED_COLLECTION_ID } from '@/stores'

/**
 * Receives links shared to Thannu on Android and opens the save popup.
 *
 * iOS never gets here: its share popup saves without opening the app (see
 * targets/share-popup and useSharePopup).
 */
export function ShareReceiver() {
  // Expo Go has no share target, and probing the module there throws.
  const [available] = useState(() => {
    try {
      getSharedPayloads()
      return true
    } catch {
      return false
    }
  })
  return available ? <IncomingShare /> : null
}

function IncomingShare() {
  const router = useRouter()
  const saveLink = useSaveLink()
  const { sharedPayloads, clearSharedPayloads, refreshSharePayloads } = useIncomingShare()

  useEffect(() => {
    if (sharedPayloads.length === 0) return
    const urls = extractSharedUrls(sharedPayloads)
    clearSharedPayloads()
    void refreshSharePayloads()

    if (urls.length === 0) {
      notify('No link found', 'Thannu can save web links. Photos and files are not supported.')
    } else if (urls.length === 1) {
      router.push({ pathname: '/share', params: { url: urls[0] } })
    } else {
      urls.forEach((url) => saveLink({ url, collectionId: UNSORTED_COLLECTION_ID }))
      notify(`${urls.length} links saved`, 'You can find them in Unsorted.')
    }
  }, [sharedPayloads, clearSharedPayloads, refreshSharePayloads, router, saveLink])

  return null
}
