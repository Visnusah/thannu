import { Directory, File, Paths } from 'expo-file-system'
import { Platform } from 'react-native'

import { arrangeCollections } from '@/lib/collections'
import { isValidLinkUrl, type CollectionInput, type CollectionSort, type Collection, type LinkRecord } from '@/stores'

// The iOS share popup (targets/share-popup) runs outside the app and cannot see
// its data. The two exchange small JSON files in a folder both may access:
//   collections.json      app → popup: what to list
//   pending-shares/*.json popup → app: links to save

/** Must match `ios.bundleIdentifier` in app.json: `group.<bundle id>`. */
const APP_GROUP = 'group.com.visnusah.thannu'

/** Null in Expo Go, on Android and on web, where the popup does not exist. */
function sharedFolder(): Directory | null {
  if (Platform.OS !== 'ios') return null
  return Paths.appleSharedContainers[APP_GROUP] ?? null
}

function writeJson(folder: Directory, name: string, value: unknown): void {
  const file = new File(folder, name)
  if (!file.exists) file.create()
  file.write(JSON.stringify(value))
}

/** Tell the popup which collections to offer. Pass a null owner when signed out. */
export function publishCollections(
  ownerId: string | null,
  collections: Collection[],
  links: LinkRecord[],
  sort: CollectionSort
): void {
  const folder = sharedFolder()
  if (!folder) return
  try {
    writeJson(folder, 'collections.json', {
      ownerId,
      collections: ownerId
        ? arrangeCollections(collections, links, sort).map((item) => ({
            id: item.id,
            name: item.name,
            color: item.color,
            count: item.itemCount,
          }))
        : [],
    })
  } catch (error) {
    console.warn('[sharedInbox] Could not publish collections:', error)
  }
}

export type PendingShare = {
  url: string
  collectionId: string
  /** Set when the user made a collection in the popup */
  newCollection: CollectionInput | null
}

/** Read and remove the links saved from the popup since the last call. */
export function takePendingShares(ownerId: string): PendingShare[] {
  const container = sharedFolder()
  if (!container) return []
  const folder = new Directory(container, 'pending-shares')
  if (!folder.exists) return []

  const files = folder.list().filter((item): item is File => item instanceof File && item.name.endsWith('.json'))
  const shares: (PendingShare & { createdAt: number })[] = []
  for (const file of files) {
    try {
      const data = JSON.parse(file.textSync()) as {
        ownerId?: string | null
        url: string
        collectionId: string
        createdAt: number
        newCollection?: { id: string; name: string; color: string } | null
      }
      // Saved while someone else was signed in: leave it for them.
      if (data.ownerId && data.ownerId !== ownerId) continue
      if (isValidLinkUrl(data.url)) {
        shares.push({
          url: data.url,
          collectionId: data.collectionId,
          createdAt: data.createdAt,
          newCollection: data.newCollection ? { ...data.newCollection, icon: 'folder' } : null,
        })
      }
      file.delete()
    } catch (error) {
      console.warn('[sharedInbox] Skipping unreadable share:', error)
    }
  }
  return shares.sort((a, b) => a.createdAt - b.createdAt)
}

export function clearPendingShares(): void {
  const container = sharedFolder()
  if (!container) return
  const folder = new Directory(container, 'pending-shares')
  if (folder.exists) folder.delete()
}
