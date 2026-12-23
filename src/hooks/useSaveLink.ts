import { useCallback } from 'react'

import { useLibraryActions } from '@/hooks/useLibraryActions'
import { fetchLinkMetadata, type LinkMetadata } from '@/services/metadata'
import { getLinkTitle, useLinksStore, type LinkRecord } from '@/stores/linksStore'

type SaveLinkInput = {
  url: string
  collectionId: string
  /** Metadata the caller already fetched, e.g. for a preview */
  metadata?: LinkMetadata | null
}

/** Fill gaps from the page without touching a title the user already changed. */
function enrich(link: LinkRecord, metadata: LinkMetadata): Partial<LinkRecord> {
  const untouchedTitle = link.title === getLinkTitle(link.url)
  return {
    title: untouchedTitle ? metadata.title || link.title : link.title,
    description: link.description || metadata.description || '',
    imageUrl: metadata.imageUrl ?? link.imageUrl,
    siteName: metadata.siteName ?? link.siteName,
    faviconUrl: metadata.faviconUrl ?? link.faviconUrl,
  }
}

/**
 * One way to save a link, shared by quick save, the share popup and "Add link".
 * The link is stored immediately; cloud sync and page details follow in the
 * background and never undo the save.
 */
export function useSaveLink() {
  const { pushLink, moveLink } = useLibraryActions()

  const push = useCallback(
    (id: string) => {
      const link = useLinksStore.getState().links.find((item) => item.id === id)
      if (!link) return Promise.resolve()
      return pushLink(link).catch((error) => console.warn('[useSaveLink] Sync failed:', error))
    },
    [pushLink]
  )

  return useCallback(
    ({ url, collectionId, metadata }: SaveLinkInput): { id: string; duplicate: boolean } => {
      const store = useLinksStore.getState()
      const existing = store.links.find((link) => link.url === url)
      if (existing) {
        if (existing.collectionId !== collectionId) {
          moveLink(existing.id, collectionId).catch((error) =>
            console.warn('[useSaveLink] Move failed:', error)
          )
        }
        return { id: existing.id, duplicate: true }
      }

      const id = store.addLink({
        url,
        collectionId,
        title: metadata?.title,
        description: metadata?.description,
        imageUrl: metadata?.imageUrl,
        siteName: metadata?.siteName,
        faviconUrl: metadata?.faviconUrl,
      })

      void push(id)
      if (!metadata) {
        fetchLinkMetadata(url)
          .then((details) => {
            const link = useLinksStore.getState().links.find((item) => item.id === id)
            if (!link) return
            useLinksStore.getState().updateLink(id, enrich(link, details))
            return push(id)
          })
          .catch((error) => console.warn('[useSaveLink] No page details:', error))
      }
      return { id, duplicate: false }
    },
    [moveLink, push]
  )
}
