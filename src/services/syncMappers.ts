import type { RemoteCollection, RemoteLink } from '@/services/api'
import type { Collection } from '@/stores/collectionsStore'
import { UNSORTED_COLLECTION_ID, type LinkRecord } from '@/stores/linksStore'

// Cloud records ↔ local store shapes.

export function fromRemoteCollection(remote: RemoteCollection): Collection {
  // The counts are worked out from the links wherever they are shown.
  return { ...remote, itemCount: 0, newCount: 0, synced: true }
}

/** `local` supplies the fields that only exist on this device. */
export function fromRemoteLink(remote: RemoteLink, local?: LinkRecord): LinkRecord {
  return {
    ...remote,
    collectionId: remote.collectionId ?? UNSORTED_COLLECTION_ID,
    customImage: local?.customImage ?? null,
    siteName: local?.siteName ?? null,
    faviconUrl: local?.faviconUrl ?? null,
    synced: true,
  }
}

export function toRemoteCollection(c: Collection): RemoteCollection {
  return {
    id: c.id,
    name: c.name,
    icon: c.icon,
    color: c.color,
    priority: c.priority,
    parentId: c.parentId ?? null,
    createdAt: c.createdAt,
  }
}

export function toRemoteLink(l: LinkRecord): RemoteLink {
  return {
    id: l.id,
    url: l.url,
    title: l.title,
    description: l.description,
    domain: l.domain,
    imageUrl: l.imageUrl,
    collectionId: l.collectionId !== UNSORTED_COLLECTION_ID ? l.collectionId : null,
    tags: l.tags,
    notes: l.notes,
    reviewedAt: l.reviewedAt,
    isPinned: l.isPinned,
    createdAt: l.createdAt,
  }
}

type Syncable = { id: string; synced?: boolean }

/**
 * Combine the cloud copy with the local one. Local changes that never reached
 * the cloud win and are returned in `toPush`; anything already synced but
 * missing remotely was deleted on another device and is dropped.
 *
 * `before` is the local list from just before the cloud copy was requested. Items
 * added or edited while the request was running are newer than that copy, so
 * they are kept as they are.
 */
export function mergeWithRemote<Local extends Syncable, Remote extends { id: string }>({
  before,
  local,
  remote,
  deletedIds,
  toLocal,
}: {
  before: Local[]
  local: Local[]
  remote: Remote[]
  deletedIds: string[]
  toLocal: (item: Remote, current?: Local) => Local
}): { merged: Local[]; toPush: Local[] } {
  const known = new Set(before)
  const localById = new Map(local.map((item) => [item.id, item]))
  const remoteIds = new Set(remote.map((item) => item.id))
  const deleted = new Set(deletedIds)
  const localWins = (item: Local) => item.synced === false || !known.has(item)

  const fromRemote = remote
    .filter((item) => !deleted.has(item.id))
    .map((item) => {
      const current = localById.get(item.id)
      return current && localWins(current) ? current : toLocal(item, current)
    })
  const localOnly = local.filter(
    (item) => !remoteIds.has(item.id) && (item.synced !== true || localWins(item))
  )

  const merged = [...localOnly, ...fromRemote]
  return { merged, toPush: merged.filter((item) => item.synced !== true) }
}
