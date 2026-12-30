import { useCallback } from 'react'

import { useAuth } from '@/hooks/useAuth'
import { deleteCustomImage } from '@/lib/files'
import {
  deleteCollection as deleteRemoteCollection,
  deleteLibrary,
  deleteLink as deleteRemoteLink,
  isCloudConfigured,
  saveCollections,
  saveLinks,
} from '@/services/api'
import { clearPendingShares } from '@/services/sharedInbox'
import { toRemoteCollection, toRemoteLink } from '@/services/syncMappers'
import { useCollectionsStore, type Collection } from '@/stores/collectionsStore'
import { finishDelete, startDelete } from '@/stores/deletedLinkStore'
import { useLinksStore, type LinkRecord, UNSORTED_COLLECTION_ID } from '@/stores/linksStore'
import { reportSyncError } from '@/stores/syncStore'

/** Shows a failed upload in the sync status, then lets the caller handle it. */
function reported<T>(request: Promise<T>): Promise<T> {
  return request.catch((error) => {
    reportSyncError(error)
    throw error
  })
}

/**
 * Actions that change the library. Each updates the local stores right away,
 * then sends the change to the cloud. If sending fails the change stays marked
 * as unsynced and useCloudSync retries it. Without a server only the local part
 * happens.
 */
export function useLibraryActions() {
  const { user } = useAuth()
  const userId = user?.uid ?? null

  const pushCollection = useCallback(
    async (collection: Collection): Promise<void> => {
      if (collection.isSystem) return // never sync system collections
      if (!isCloudConfigured || !userId) return
      // A collection inside one that has not been uploaded yet takes it along.
      const batch = [collection]
      for (;;) {
        const { parentId } = batch[batch.length - 1]
        const parent = useCollectionsStore.getState().collections.find((item) => item.id === parentId)
        if (!parent || parent.isSystem || parent.synced !== false || batch.includes(parent)) break
        batch.push(parent)
      }
      await reported(saveCollections(userId, batch.map(toRemoteCollection)))
      // Only the exact version that was sent counts as synced; a newer edit made
      // while the request was running still has to go up.
      useCollectionsStore.setState((state) => ({
        collections: state.collections.map((item) =>
          batch.includes(item) ? { ...item, synced: true } : item
        ),
      }))
    },
    [userId]
  )

  const pushLink = useCallback(
    async (link: LinkRecord): Promise<void> => {
      if (!isCloudConfigured || !userId) return
      // The collection first, in case both were just created. Otherwise another
      // device could briefly see the link as unsorted.
      const collection = useCollectionsStore.getState().collections.find((c) => c.id === link.collectionId)
      if (collection && !collection.isSystem && collection.synced === false) await pushCollection(collection)
      await reported(saveLinks(userId, [toRemoteLink(link)]))
      useLinksStore.setState((state) => ({
        links: state.links.map((item) => (item === link ? { ...item, synced: true } : item)),
      }))
    },
    [userId, pushCollection]
  )

  const deleteCollection = useCallback(
    async (id: string): Promise<void> => {
      const deletedCollectionIds = new Set([id])
      let changed = true
      while (changed) {
        changed = false
        for (const collection of useCollectionsStore.getState().collections) {
          if (collection.parentId && deletedCollectionIds.has(collection.parentId) && !deletedCollectionIds.has(collection.id)) {
            deletedCollectionIds.add(collection.id)
            changed = true
          }
        }
      }

      // Remove from local store first
      useCollectionsStore.getState().removeCollection(id)
      useLinksStore.setState((state) => ({
        links: state.links.map((link) =>
          deletedCollectionIds.has(link.collectionId)
            ? { ...link, collectionId: UNSORTED_COLLECTION_ID }
            : link
        ),
      }))
      if (!isCloudConfigured || !userId) return
      await reported(deleteRemoteCollection(userId, id))
      useCollectionsStore.setState((state) => ({
        pendingDeletes: state.pendingDeletes.filter((item) => item !== id),
      }))
    },
    [userId]
  )

  /** Hides the link and offers Undo. The rest follows when that time is up. */
  const deleteLink = useCallback(
    (id: string): void => {
      const link = useLinksStore.getState().links.find((item) => item.id === id)
      if (!link) return
      startDelete(link, () => {
        deleteCustomImage(link.customImage)
        if (!isCloudConfigured || !userId) return
        reported(deleteRemoteLink(userId, id))
          .then(() =>
            useLinksStore.setState((state) => ({
              pendingDeletes: state.pendingDeletes.filter((item) => item !== id),
            }))
          )
          .catch((error) => console.warn('[useLibraryActions] Delete failed:', error))
      })
    },
    [userId]
  )

  // Every edit below changes the local copy, then sends that whole record.

  const pushCurrent = useCallback(
    async (id: string): Promise<void> => {
      const link = useLinksStore.getState().links.find((item) => item.id === id)
      if (link) await pushLink(link)
    },
    [pushLink]
  )

  const markLinkReviewed = useCallback(
    async (id: string): Promise<void> => {
      const link = useLinksStore.getState().links.find((item) => item.id === id)
      if (!link || link.reviewedAt !== null) return
      useLinksStore.getState().markReviewed(id)
      await pushCurrent(id)
    },
    [pushCurrent]
  )

  const markAllReviewed = useCallback(async (): Promise<void> => {
    const ids = useLinksStore.getState().links.filter((l) => l.reviewedAt === null).map((l) => l.id)
    useLinksStore.getState().markAllReviewed()
    // Failures stay marked as unsynced and are retried on the next pull.
    await Promise.allSettled(ids.map(pushCurrent))
  }, [pushCurrent])

  const toggleLinkPin = useCallback(
    async (id: string): Promise<void> => {
      const link = useLinksStore.getState().links.find((item) => item.id === id)
      if (!link) return
      useLinksStore.getState().updateLink(id, { isPinned: !link.isPinned })
      await pushCurrent(id)
    },
    [pushCurrent]
  )

  const moveLink = useCallback(
    async (linkId: string, targetCollectionId: string | null): Promise<void> => {
      useLinksStore.getState().moveLink(linkId, targetCollectionId ?? UNSORTED_COLLECTION_ID)
      await pushCurrent(linkId)
    },
    [pushCurrent]
  )

  const addTagsToLink = useCallback(
    async (linkId: string, tags: string[]): Promise<void> => {
      const link = useLinksStore.getState().links.find((item) => item.id === linkId)
      if (!link) return
      useLinksStore.getState().updateLink(linkId, { tags: [...new Set([...link.tags, ...tags])] })
      await pushCurrent(linkId)
    },
    [pushCurrent]
  )

  const removeTagFromLink = useCallback(
    async (linkId: string, tag: string): Promise<void> => {
      const link = useLinksStore.getState().links.find((item) => item.id === linkId)
      if (!link) return
      useLinksStore.getState().updateLink(linkId, { tags: link.tags.filter((item) => item !== tag) })
      await pushCurrent(linkId)
    },
    [pushCurrent]
  )

  const deleteAllData = useCallback(async (): Promise<void> => {
    finishDelete()
    // Cloud first: if it fails nothing is removed, otherwise the next pull
    // would quietly bring everything back.
    if (isCloudConfigured && userId) await deleteLibrary(userId)

    useLinksStore.getState().links.forEach((link) => deleteCustomImage(link.customImage))
    clearPendingShares()
    useCollectionsStore.getState().clearNonSystemCollections()
    useLinksStore.getState().clearLinks()
  }, [userId])

  return {
    pushCollection,
    pushLink,
    deleteCollection,
    deleteLink,
    markLinkReviewed,
    markAllReviewed,
    toggleLinkPin,
    moveLink,
    addTagsToLink,
    removeTagFromLink,
    deleteAllData,
  }
}
