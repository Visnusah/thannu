import { create } from 'zustand'

import { useCollectionsStore } from './collectionsStore'
import { useLinksStore } from './linksStore'
import { useDeletedLinkStore } from './deletedLinkStore'

type SyncState = {
  syncing: boolean
  /** Why the last attempt failed, in words for the user. Null after a success. */
  error: string | null
  lastSyncedAt: number | null
}

/** How the cloud sync is going. Not saved: it is worked out again on every start. */
export const useSyncStore = create<SyncState>()(() => ({ syncing: false, error: null, lastSyncedAt: null }))

export function reportSyncError(error: unknown): void {
  const message = error instanceof Error && error.message ? error.message : 'Something went wrong.'
  useSyncStore.setState({ error: message })
}

/** Number of changes on this device that the cloud does not have yet. */
export function useUnsyncedCount(): number {
  const links = useLinksStore((state) => state.links.filter((item) => item.synced !== true).length)
  const linkDeletes = useLinksStore((state) => state.pendingDeletes.length)
  const collections = useCollectionsStore(
    (state) => state.collections.filter((item) => !item.isSystem && item.synced !== true).length
  )
  const collectionDeletes = useCollectionsStore((state) => state.pendingDeletes.length)
  // While Undo is showing, the delete is waiting on purpose.
  const undoable = useDeletedLinkStore((state) => (state.link ? 1 : 0))
  return links + collections + collectionDeletes + Math.max(0, linkDeletes - undoable)
}
