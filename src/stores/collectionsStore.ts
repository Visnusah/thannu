import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'

import { thannuColors } from '@/lib'

export type CollectionPriority = 'high' | 'medium' | 'low' | 'none'

export type Collection = {
  id: string
  name: string
  icon: string
  color: string
  itemCount: number
  newCount: number
  priority: CollectionPriority
  parentId?: string | null
  createdAt: number
  isSystem?: boolean
  /** False while a local change has not reached the cloud yet. */
  synced?: boolean
}

export type CollectionInput = {
  /** Only for collections that already got an id elsewhere (share popup) */
  id?: string
  name: string
  color: string
  icon: string
  priority?: CollectionPriority
  parentId?: string | null
}

export const UNSORTED_COLLECTION: Collection = {
  id: 'unsorted',
  name: 'Unsorted',
  icon: 'folder-outline',
  color: thannuColors.grey,
  itemCount: 0,
  newCount: 0,
  priority: 'none',
  parentId: null,
  createdAt: 0,
  isSystem: true,
}

// Initial default collection — system unsorted inbox only
const INITIAL_COLLECTIONS: Collection[] = [UNSORTED_COLLECTION]

const MOCK_COLLECTION_IDS = new Set(['1', '2', '3', '4'])

type CollectionsState = {
  collections: Collection[]
  /** Collections deleted here whose cloud copy still has to be removed. */
  pendingDeletes: string[]
  addCollection: (collection: CollectionInput) => Collection
  updateCollection: (id: string, updates: Partial<Omit<Collection, 'id' | 'createdAt'>>) => void
  removeCollection: (id: string) => void
  clearNonSystemCollections: () => void
  ensureUnsortedCollection: () => Collection
}

export const useCollectionsStore = create<CollectionsState>()(
  persist(
    (set) => ({
      collections: INITIAL_COLLECTIONS,
      pendingDeletes: [],
      addCollection: (data) => {
        const newCollection: Collection = {
          id: data.id ?? `col_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          name: data.name,
          icon: data.icon,
          color: data.color,
          itemCount: 0,
          newCount: 0,
          priority: data.priority ?? 'none',
          parentId: data.parentId ?? null,
          createdAt: Date.now(),
          synced: false,
        }
        set((state) => ({ collections: [...state.collections, newCollection] }))
        return newCollection
      },
      updateCollection: (id, updates) =>
        set((state) => ({
          collections: state.collections.map((collection) =>
            collection.id === id ? { ...collection, synced: false, ...updates } : collection
          ),
        })),
      removeCollection: (id) =>
        set((state) => {
          const idsToRemove = new Set([id])
          let changed = true
          while (changed) {
            changed = false
            for (const collection of state.collections) {
              if (collection.parentId && idsToRemove.has(collection.parentId) && !idsToRemove.has(collection.id)) {
                idsToRemove.add(collection.id)
                changed = true
              }
            }
          }
          return {
            collections: state.collections.filter((collection) => !idsToRemove.has(collection.id) || collection.isSystem),
            pendingDeletes: [...state.pendingDeletes, id],
          }
        }),
      clearNonSystemCollections: () =>
        set((state) => ({
          collections: state.collections.filter((c) => c.isSystem),
          pendingDeletes: [],
        })),
      ensureUnsortedCollection: () => {
        let found: Collection | undefined
        set((state) => {
          found = state.collections.find(
            (c) => c.id === 'unsorted' || c.name.toLowerCase() === 'unsorted'
          )
          if (found) return state
          found = UNSORTED_COLLECTION
          return { collections: [UNSORTED_COLLECTION, ...state.collections] }
        })
        return found ?? UNSORTED_COLLECTION
      },
    }),
    {
      name: 'thannu-collections-storage',
      storage: createJSONStorage(() => AsyncStorage),
      version: 3,
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as { collections?: Collection[] } | undefined
        if (state?.collections) {
          const collections = state.collections
            .filter((c) => c.isSystem || !MOCK_COLLECTION_IDS.has(c.id))
            .map((c) => (c.id === UNSORTED_COLLECTION.id ? UNSORTED_COLLECTION : c))
          return { ...state, collections }
        }
        return state
      },
      onRehydrateStorage: () => (state) => {
        if (state) {
          const clean = state.collections
            .filter((c) => c.isSystem || !MOCK_COLLECTION_IDS.has(c.id))
            .map((c) => (c.icon === 'inbox-outline' ? { ...c, icon: 'file-tray-outline' } : c))
          const hasChanged =
            clean.length !== state.collections.length ||
            state.collections.some((c) => c.icon === 'inbox-outline')
          if (hasChanged) {
            useCollectionsStore.setState({ collections: clean })
          }
        }
      },
    }
  )
)
