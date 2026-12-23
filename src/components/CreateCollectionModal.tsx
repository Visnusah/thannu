import { BottomSheet } from '@/components/ui'
import type { CollectionInput } from '@/stores'

import { CollectionForm } from './CollectionForm'

type CreateCollectionModalProps = {
  visible: boolean
  onClose: () => void
  onSubmit: (data: CollectionInput) => void
  /** Pass the current values to edit instead of create */
  initial?: CollectionInput
  parentId?: string | null
  title?: string
  submitLabel?: string
}

/** Sheet for creating or editing a collection. */
export function CreateCollectionModal({
  visible,
  onClose,
  onSubmit,
  initial,
  parentId = null,
  title = initial ? 'Edit collection' : 'New collection',
  submitLabel = initial ? 'Save changes' : 'Create collection',
}: CreateCollectionModalProps) {
  // Unmounting while closed gives every opening a fresh form.
  if (!visible) return null
  return (
    <BottomSheet visible title={title} onClose={onClose}>
      <CollectionForm
        initial={initial}
        submitLabel={submitLabel}
        onSubmit={(values) => onSubmit({ ...values, parentId: values.parentId ?? parentId })}
      />
    </BottomSheet>
  )
}
