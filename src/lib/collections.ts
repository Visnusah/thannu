import { Ionicons } from '@expo/vector-icons'

import type { Collection, CollectionSort, LinkRecord } from '@/stores'

type IconName = keyof typeof Ionicons.glyphMap

/** Collections store plain icon names; tiles always draw the outline variant. */
export function collectionIcon(name: string): IconName {
  const outline = `${name}-outline`
  if (!name.endsWith('-outline') && outline in Ionicons.glyphMap) return outline as IconName
  return name in Ionicons.glyphMap ? (name as IconName) : 'folder-outline'
}

export const SORT_LABELS: Record<CollectionSort, string> = {
  oldest: 'Oldest',
  newest: 'Newest',
  name: 'A to Z',
  saves: 'Most saves',
  priority: 'Priority',
}

const PRIORITY_RANK = { high: 0, medium: 1, low: 2, none: 3 } as const

export type CollectionWithCounts = Collection & { folderCount: number }

/** Attach live counts to collections, then sort them. Unsorted stays first. */
export function arrangeCollections(
  collections: Collection[],
  links: LinkRecord[],
  sort: CollectionSort
): CollectionWithCounts[] {
  const counted = collections.map((collection) => {
    const own = links.filter((link) => link.collectionId === collection.id)
    return {
      ...collection,
      itemCount: own.length,
      newCount: own.filter((link) => link.reviewedAt === null).length,
      folderCount: collections.filter((item) => item.parentId === collection.id).length,
    }
  })

  const compare: Record<CollectionSort, (a: Collection, b: Collection) => number> = {
    oldest: (a, b) => a.createdAt - b.createdAt,
    newest: (a, b) => b.createdAt - a.createdAt,
    name: (a, b) => a.name.localeCompare(b.name),
    saves: (a, b) => b.itemCount - a.itemCount,
    priority: (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || a.createdAt - b.createdAt,
  }
  return counted.sort(
    (a, b) => Number(Boolean(b.isSystem)) - Number(Boolean(a.isSystem)) || compare[sort](a, b)
  )
}

/** Order used by the collection grid and by swiping: pinned first, then newest. */
export function orderLinks(links: LinkRecord[]): LinkRecord[] {
  return [...links].sort(
    (a, b) => Number(b.isPinned) - Number(a.isPinned) || b.createdAt - a.createdAt
  )
}
