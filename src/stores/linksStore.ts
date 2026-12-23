import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

export const UNSORTED_COLLECTION_ID = 'unsorted'

export type LinkRecord = {
  id: string
  url: string
  title: string
  description: string
  domain: string
  imageUrl: string | null
  collectionId: string
  tags: string[]
  notes: string
  reviewedAt: number | null
  createdAt: number
  isPinned: boolean
  /**
   * User-picked cover. Either a file name inside the app's link-images folder
   * or a data: URL on web. Stays on this device; `imageUrl` keeps the original.
   */
  customImage?: string | null
  /** Site name and icon read from the page, e.g. "GitHub". Local only. */
  siteName?: string | null
  faviconUrl?: string | null
  /** False while a local change has not reached the cloud yet. */
  synced?: boolean
}

type AddLinkInput = {
  url: string
  collectionId?: string
  title?: string
  description?: string
  domain?: string
  imageUrl?: string | null
  tags?: string[]
  notes?: string
  siteName?: string | null
  faviconUrl?: string | null
}

type LinkUpdates = Partial<Omit<LinkRecord, 'id' | 'createdAt'>>

type LinksState = {
  links: LinkRecord[]
  /** Links deleted here whose cloud copy still has to be removed. */
  pendingDeletes: string[]
  addLink: (input: AddLinkInput) => string
  updateLink: (id: string, updates: LinkUpdates) => void
  removeLink: (id: string) => void
  markReviewed: (id: string) => void
  markAllReviewed: () => void
  moveLink: (id: string, collectionId: string) => void
  clearLinks: () => void
}

export function getLinkDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function getLinkTitle(url: string): string {
  try {
    const parsed = new URL(url)
    return parsed.hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

export function isValidLinkUrl(value: string): boolean {
  try {
    const parsed = new URL(value.trim())
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

export function createId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export const useLinksStore = create<LinksState>()(
  persist(
    (set) => ({
      links: [],
      pendingDeletes: [],
      addLink: (input) => {
        const url = input.url.trim()
        const id = createId()
        const link: LinkRecord = {
          id,
          url,
          title: input.title?.trim() || getLinkTitle(url),
          description: input.description?.trim() || '',
          domain: input.domain?.trim() || getLinkDomain(url),
          imageUrl: input.imageUrl ?? null,
          collectionId: input.collectionId || UNSORTED_COLLECTION_ID,
          tags: input.tags || [],
          notes: input.notes?.trim() || '',
          reviewedAt: null,
          createdAt: Date.now(),
          isPinned: false,
          siteName: input.siteName ?? null,
          faviconUrl: input.faviconUrl ?? null,
          synced: false,
        }

        set((state) => ({ links: [link, ...state.links] }))
        return id
      },
      updateLink: (id, updates) =>
        set((state) => ({
          links: state.links.map((link) => (link.id === id ? { ...link, synced: false, ...updates } : link)),
        })),
      removeLink: (id) =>
        set((state) => ({
          links: state.links.filter((link) => link.id !== id),
          pendingDeletes: [...state.pendingDeletes, id],
        })),
      markReviewed: (id) =>
        set((state) => ({
          links: state.links.map((link) =>
            link.id === id ? { ...link, reviewedAt: link.reviewedAt || Date.now(), synced: false } : link
          ),
        })),
      markAllReviewed: () =>
        set((state) => ({
          links: state.links.map((link) =>
            link.reviewedAt === null ? { ...link, reviewedAt: Date.now(), synced: false } : link
          ),
        })),
      moveLink: (id, collectionId) =>
        set((state) => ({
          links: state.links.map((link) => (link.id === id ? { ...link, collectionId, synced: false } : link)),
        })),
      clearLinks: () => set({ links: [], pendingDeletes: [] }),
    }),
    {
      name: 'thannu-links-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
