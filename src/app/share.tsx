import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect } from 'react'

import { SaveLinkSheet } from '@/components'
import { notify } from '@/lib'
import { parseLinkInput } from '@/lib/incomingShare'

/**
 * Save popup without the rest of the app: `thannu://share?url=<link>` (or
 * `text=`) slides the collection picker up over whatever is behind it.
 */
export default function ShareScreen() {
  const router = useRouter()
  const { url, text } = useLocalSearchParams<{ url?: string; text?: string }>()
  const link = parseLinkInput(url ?? text ?? '')

  useEffect(() => {
    if (link) return
    notify('No link found', 'Thannu can save web links. Photos and files are not supported.')
    if (router.canGoBack()) router.back()
    else router.replace('/')
  }, [link, router])

  return (
    <SaveLinkSheet
      url={link}
      onClose={() => (router.canGoBack() ? router.back() : router.replace('/'))}
    />
  )
}
