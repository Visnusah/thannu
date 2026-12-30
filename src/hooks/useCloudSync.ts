import { useEffect, useState } from 'react'
import { AppState } from 'react-native'

import { storage } from '@/lib/storage'
import {
  deleteCollection,
  deleteLink,
  fetchLibrary,
  isCloudConfigured,
  saveCollections,
  saveLinks,
} from '@/services/api'
import {
  fromRemoteCollection,
  fromRemoteLink,
  mergeWithRemote,
  toRemoteCollection,
  toRemoteLink,
} from '@/services/syncMappers'
import { UNSORTED_COLLECTION, useCollectionsStore, type Collection } from '@/stores/collectionsStore'
import { useLinksStore, type LinkRecord } from '@/stores/linksStore'
import { finishDelete, useDeletedLinkStore } from '@/stores/deletedLinkStore'
import { useSettingsStore } from '@/stores/settingsStore'
import { reportSyncError, useSyncStore } from '@/stores/syncStore'

/** How often to look for changes from other devices while the app is open. */
const REFRESH_MS = 60_000
const BATCH_SIZE = 200

const stores = [useLinksStore, useCollectionsStore, useSettingsStore] as const

/** True once links, collections and settings have been read from disk. */
export function useLibraryHydrated(): boolean {
  const [hydrated, setHydrated] = useState(() => stores.every((store) => store.persist.hasHydrated()))

  useEffect(() => {
    const check = () => setHydrated(stores.every((store) => store.persist.hasHydrated()))
    const unsubscribers = stores.map((store) => store.persist.onFinishHydration(check))
    check()
    return () => unsubscribers.forEach((unsubscribe) => unsubscribe())
  }, [])

  return hydrated
}

type StashedLibrary = {
  links: LinkRecord[]
  collections: Collection[]
  cloudLibraryId?: string | null
  pendingLinkDeletes?: string[]
  pendingCollectionDeletes?: string[]
}

/**
 * Two people can sign in on one phone. Put the previous person's library aside
 * and bring back the new person's, so links never cross accounts.
 */
async function switchLibraryOwner(userId: string): Promise<void> {
  const { libraryOwnerId, cloudLibraryId } = useSettingsStore.getState()
  useSyncStore.setState({ error: null, lastSyncedAt: null })
  if (libraryOwnerId === userId) return
  if (libraryOwnerId) {
    finishDelete()
    await storage.set<StashedLibrary>(`thannu-library-${libraryOwnerId}`, {
      links: useLinksStore.getState().links,
      collections: useCollectionsStore.getState().collections,
      cloudLibraryId,
      pendingLinkDeletes: useLinksStore.getState().pendingDeletes,
      pendingCollectionDeletes: useCollectionsStore.getState().pendingDeletes,
    })
    const stashed = await storage.get<StashedLibrary>(`thannu-library-${userId}`)
    useLinksStore.setState({ links: stashed?.links ?? [], pendingDeletes: stashed?.pendingLinkDeletes ?? [] })
    useCollectionsStore.setState({
      collections: stashed?.collections ?? [UNSORTED_COLLECTION],
      pendingDeletes: stashed?.pendingCollectionDeletes ?? [],
    })
    useSettingsStore.setState({ cloudLibraryId: stashed?.cloudLibraryId ?? null })
  }
  useSettingsStore.setState({ libraryOwnerId: userId })
}

/**
 * `synced` means "this database has it". After moving to another database
 * nothing has been uploaded yet, and without this an empty one would look like
 * a library where everything was deleted.
 */
function markAllUnsynced(): void {
  useLinksStore.setState((state) => ({ links: state.links.map((item) => ({ ...item, synced: false })) }))
  useCollectionsStore.setState((state) => ({
    collections: state.collections.map((item) => (item.isSystem ? item : { ...item, synced: false })),
  }))
}

async function syncLibrary(userId: string): Promise<void> {
  // A link that can still be undone stays in the cloud until then.
  const undoableId = useDeletedLinkStore.getState().link?.id
  const sentLinkDeletes = useLinksStore.getState().pendingDeletes.filter((id) => id !== undoableId)
  const sentCollectionDeletes = useCollectionsStore.getState().pendingDeletes
  for (const id of sentLinkDeletes) await deleteLink(userId, id)
  for (const id of sentCollectionDeletes) await deleteCollection(userId, id)

  const linksBefore = useLinksStore.getState().links
  const collectionsBefore = useCollectionsStore.getState().collections
  const remote = await fetchLibrary(userId)

  // Someone else signed in meanwhile: the stores now hold their library.
  if (useSettingsStore.getState().libraryOwnerId !== userId) return
  if (useSettingsStore.getState().cloudLibraryId !== remote.libraryId) {
    markAllUnsynced()
    useSettingsStore.setState({ cloudLibraryId: remote.libraryId })
  }

  const localCollections = useCollectionsStore.getState()
  const collections = mergeWithRemote({
    before: collectionsBefore,
    local: localCollections.collections.filter((item) => !item.isSystem),
    remote: remote.collections,
    deletedIds: localCollections.pendingDeletes,
    toLocal: (item) => fromRemoteCollection(item),
  })
  useCollectionsStore.setState({
    collections: [UNSORTED_COLLECTION, ...collections.merged],
    pendingDeletes: localCollections.pendingDeletes.filter((id) => !sentCollectionDeletes.includes(id)),
  })

  const localLinks = useLinksStore.getState()
  const links = mergeWithRemote({
    before: linksBefore,
    local: localLinks.links,
    remote: remote.links,
    deletedIds: localLinks.pendingDeletes,
    toLocal: fromRemoteLink,
  })
  links.merged.sort((a, b) => b.createdAt - a.createdAt)
  useLinksStore.setState({
    links: links.merged,
    pendingDeletes: localLinks.pendingDeletes.filter((id) => !sentLinkDeletes.includes(id)),
  })

  for (let start = 0; start < collections.toPush.length; start += BATCH_SIZE) {
    const batch = collections.toPush.slice(start, start + BATCH_SIZE)
    await saveCollections(userId, batch.map(toRemoteCollection))
    const pushed = new Set<Collection>(batch)
    useCollectionsStore.setState((state) => ({
      collections: state.collections.map((item) => (pushed.has(item) ? { ...item, synced: true } : item)),
    }))
  }

  for (let start = 0; start < links.toPush.length; start += BATCH_SIZE) {
    const batch = links.toPush.slice(start, start + BATCH_SIZE)
    await saveLinks(userId, batch.map(toRemoteLink))
    const pushed = new Set<LinkRecord>(batch)
    useLinksStore.setState((state) => ({
      links: state.links.map((item) => (pushed.has(item) ? { ...item, synced: true } : item)),
    }))
  }
}

const running = new Map<string, Promise<void>>()

/** Two-way sync. Calls made while one is running share its result. */
export function syncNow(userId: string): Promise<void> {
  if (!isCloudConfigured) return Promise.resolve()
  const current = running.get(userId)
  if (current) return current
  useSyncStore.setState({ syncing: true })
  const next = syncLibrary(userId)
    .then(
      () => useSyncStore.setState({ error: null, lastSyncedAt: Date.now() }),
      (error) => {
        reportSyncError(error)
        throw error
      }
    )
    .finally(() => {
      running.delete(userId)
      useSyncStore.setState({ syncing: running.size > 0 })
    })
  running.set(userId, next)
  return next
}

/**
 * Keeps the local library and the cloud in step for the signed-in user. Mount
 * once, in the root layout. Returns true when the library belongs to the user
 * and is ready to show.
 */
export function useCloudSync(userId: string | null): boolean {
  const hydrated = useLibraryHydrated()
  const [readyFor, setReadyFor] = useState<string | null>(null)

  useEffect(() => {
    if (!hydrated || !userId) return
    let active = true
    const cleanups: (() => void)[] = []

    const sync = () =>
      syncNow(userId).catch((error) => console.warn('[useCloudSync] Sync failed:', error))

    void switchLibraryOwner(userId)
      .catch((error) => console.warn('[useCloudSync] Could not switch library:', error))
      .then(() => {
        if (!active) return
        setReadyFor(userId)
        if (!isCloudConfigured) return
        void sync()

        const timer = setInterval(() => {
          if (AppState.currentState === 'active') void sync()
        }, REFRESH_MS)
        const appState = AppState.addEventListener('change', (status) => {
          if (status === 'active') void sync()
        })
        cleanups.push(
          () => clearInterval(timer),
          () => appState.remove()
        )
      })

    return () => {
      active = false
      cleanups.forEach((cleanup) => cleanup())
    }
  }, [hydrated, userId])

  return hydrated && (!userId || readyFor === userId)
}
