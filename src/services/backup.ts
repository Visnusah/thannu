import { deleteCustomImage, readCustomImage, shareFile, writeCustomImage } from '@/lib/files'
import { thannuColors } from '@/lib/theme'
import {
  UNSORTED_COLLECTION,
  useCollectionsStore,
  type Collection,
} from '@/stores/collectionsStore'
import {
  createId,
  getLinkDomain,
  getLinkTitle,
  UNSORTED_COLLECTION_ID,
  useLinksStore,
  type LinkRecord,
} from '@/stores/linksStore'
import { useSettingsStore } from '@/stores/settingsStore'

import { buildCsv, buildJson, buildZip, type ImportData, type Library } from './backupFormat'

export type ExportFormat = 'zip' | 'json' | 'csv'

const IMPORT_COLORS = ['#4C8EEB', '#FE5C89', '#01D6A1', '#A975FF', '#FA7B1E', '#72C738', '#F4C516']

const currentLibrary = (): Library => ({
  collections: useCollectionsStore.getState().collections,
  links: useLinksStore.getState().links,
})

/** Write the whole library to one file and open the share sheet for it. */
export async function exportLibrary(format: ExportFormat): Promise<void> {
  const library = currentLibrary()
  const name = `thannu-backup-${new Date().toISOString().slice(0, 10)}.${format}`

  if (format === 'json') {
    await shareFile(name, 'application/json', buildJson(library))
  } else if (format === 'csv') {
    await shareFile(name, 'text/csv', buildCsv(library))
  } else {
    const images: Record<string, Uint8Array> = {}
    for (const { customImage } of library.links) {
      const bytes = customImage ? await readCustomImage(customImage) : null
      if (customImage && bytes) images[customImage] = bytes
    }
    await shareFile(name, 'application/zip', buildZip(library, images))
  }
  useSettingsStore.getState().setLastBackupAt(Date.now())
}

export type ImportSummary = { added: number; skipped: number; newCollections: number }

/**
 * Put imported data into the library.
 *
 * `merge` keeps everything and adds what is missing, matching links by address
 * and collections by name. `replace` clears the library first.
 *
 * Imported items always get fresh ids. Ids are unique across all accounts in
 * the cloud, so reusing ones from another person's backup would collide.
 */
export function importLibrary(data: ImportData, mode: 'merge' | 'replace'): ImportSummary {
  const before = currentLibrary()
  const base: Library =
    mode === 'merge' ? before : { collections: [UNSORTED_COLLECTION], links: [] }

  // Collections: map every imported id to one that exists afterwards.
  const collections = [...base.collections]
  const idMap = new Map<string, string>([[UNSORTED_COLLECTION_ID, UNSORTED_COLLECTION_ID]])
  const created: Collection[] = []
  data.collections.forEach((item, index) => {
    if (idMap.has(item.id)) return
    const existing = collections.find((entry) => entry.name.toLowerCase() === item.name.toLowerCase())
    if (existing) {
      idMap.set(item.id, existing.id)
      return
    }
    const collection: Collection = {
      id: `col_${createId()}`,
      name: item.name,
      icon: item.icon ?? 'folder',
      color: item.color ?? IMPORT_COLORS[index % IMPORT_COLORS.length] ?? thannuColors.sun,
      itemCount: 0,
      newCount: 0,
      priority: item.priority ?? 'none',
      parentId: item.parentId ?? null,
      createdAt: item.createdAt ?? Date.now() + index,
      synced: false,
    }
    idMap.set(item.id, collection.id)
    created.push(collection)
    collections.push(collection)
  })
  for (const collection of created) {
    const parentId = collection.parentId ? idMap.get(collection.parentId) : null
    collection.parentId = parentId && parentId !== collection.id ? parentId : null
  }

  const knownUrls = new Set(base.links.map((link) => link.url))
  const added: LinkRecord[] = []
  for (const item of data.links) {
    if (knownUrls.has(item.url)) continue
    knownUrls.add(item.url)
    const id = createId()

    let customImage: string | null = null
    const imageBytes = item.customImage ? data.images[item.customImage] : undefined
    if (item.customImage && imageBytes) {
      customImage = writeCustomImage(`${id}-${item.customImage}`.slice(-120), imageBytes)
    } else if (item.customImage?.startsWith('data:image/')) {
      customImage = item.customImage
    }

    added.push({
      id,
      url: item.url,
      title: item.title ?? getLinkTitle(item.url),
      description: item.description ?? '',
      domain: getLinkDomain(item.url),
      imageUrl: item.imageUrl ?? null,
      collectionId: (item.collectionId && idMap.get(item.collectionId)) || UNSORTED_COLLECTION_ID,
      tags: item.tags ?? [],
      notes: item.notes ?? '',
      // Old bookmarks are not "new saves"; only our own backups carry that state.
      reviewedAt: data.isBackup ? (item.reviewedAt ?? null) : (item.reviewedAt ?? Date.now()),
      createdAt: item.createdAt ?? Date.now(),
      isPinned: item.isPinned ?? false,
      customImage,
      synced: false,
    })
  }

  const removed = mode === 'replace'
  if (removed) before.links.forEach((link) => deleteCustomImage(link.customImage))
  useCollectionsStore.setState((state) => ({
    collections,
    pendingDeletes: removed
      ? [...state.pendingDeletes, ...before.collections.filter((item) => !item.isSystem).map((item) => item.id)]
      : state.pendingDeletes,
  }))
  useLinksStore.setState((state) => ({
    links: [...added, ...base.links].sort((a, b) => b.createdAt - a.createdAt),
    pendingDeletes: removed ? [...state.pendingDeletes, ...before.links.map((item) => item.id)] : state.pendingDeletes,
  }))

  return { added: added.length, skipped: data.links.length - added.length, newCollections: created.length }
}
