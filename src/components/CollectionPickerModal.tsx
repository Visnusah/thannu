import { ScrollView } from 'react-native'

import { BottomSheet } from '@/components/ui'
import { arrangeCollections, type CollectionWithCounts } from '@/lib/collections'
import { useCollectionsStore, useLinksStore, useSettingsStore } from '@/stores'

import { CollectionList } from './CollectionList'

type CollectionPickerModalProps = {
  visible: boolean
  currentCollectionId: string
  onClose: () => void
  onSelect: (collection: CollectionWithCounts) => void
}

/** Sheet for moving a saved link to another collection. */
export function CollectionPickerModal({
  visible,
  currentCollectionId,
  onClose,
  onSelect,
}: CollectionPickerModalProps) {
  const collections = useCollectionsStore((state) => state.collections)
  const links = useLinksStore((state) => state.links)
  const sort = useSettingsStore((state) => state.collectionSort)
  if (!visible) return null

  return (
    <BottomSheet visible title="Move to" onClose={onClose}>
      <ScrollView showsVerticalScrollIndicator={false}>
        <CollectionList
          collections={arrangeCollections(collections, links, sort)}
          selectedId={currentCollectionId}
          onSelect={(collection) =>
            collection.id === currentCollectionId ? onClose() : onSelect(collection)
          }
        />
      </ScrollView>
    </BottomSheet>
  )
}
