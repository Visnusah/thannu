import { create } from 'zustand'

import { UNSORTED_COLLECTION_ID, useLinksStore, type LinkRecord } from './linksStore'
import { useCollectionsStore } from './collectionsStore'

export const UNDO_MS = 8000

/**
 * The link that was just deleted, for as long as Undo is offered. Its id is
 * already in `pendingDeletes`, so it stays hidden, and if the app closes the
 * next sync finishes the delete. The cloud copy goes only when time is up.
 */
export const useDeletedLinkStore = create<{ link: LinkRecord | null }>()(() => ({ link: null }))

let timer: ReturnType<typeof setTimeout> | undefined
let onFinal: ((link: LinkRecord) => void) | undefined

/** Ends the Undo time now. */
export function finishDelete(): void {
  clearTimeout(timer)
  const { link } = useDeletedLinkStore.getState()
  if (!link) return
  useDeletedLinkStore.setState({ link: null })
  onFinal?.(link)
}

/** Hides a link and offers Undo. `final` runs once it can no longer be undone. */
export function startDelete(link: LinkRecord, final: (link: LinkRecord) => void): void {
  finishDelete()
  useLinksStore.getState().removeLink(link.id)
  onFinal = final
  useDeletedLinkStore.setState({ link })
  timer = setTimeout(finishDelete, UNDO_MS)
}

export function undoDelete(): void {
  clearTimeout(timer)
  const { link } = useDeletedLinkStore.getState()
  if (!link) return
  useDeletedLinkStore.setState({ link: null })
  // Its collection may have been deleted in the meantime.
  const hasCollection = useCollectionsStore.getState().collections.some((item) => item.id === link.collectionId)
  const restored = hasCollection ? link : { ...link, collectionId: UNSORTED_COLLECTION_ID, synced: false }
  useLinksStore.setState((state) => ({
    links: [...state.links, restored].sort((a, b) => b.createdAt - a.createdAt),
    pendingDeletes: state.pendingDeletes.filter((id) => id !== link.id),
  }))
}
