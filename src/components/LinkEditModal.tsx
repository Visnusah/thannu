import { useState } from 'react'
import { ScrollView, StyleSheet, TextInput } from 'react-native'

import { BottomSheet, Sticker, Text } from '@/components/ui'
import { useColors } from '@/hooks/useColors'
import { soraFont, spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'
import type { LinkRecord } from '@/stores'

export type LinkEditValues = { title: string; description: string }

type LinkEditModalProps = {
  visible: boolean
  link: LinkRecord
  onClose: () => void
  onSave: (values: LinkEditValues) => void
}

/** Sheet for correcting a link's title and description. */
export function LinkEditModal(props: LinkEditModalProps) {
  // Unmounting while closed gives every opening a fresh form.
  return props.visible ? <LinkEditForm {...props} /> : null
}

function LinkEditForm({ link, onClose, onSave }: LinkEditModalProps) {
  const colors = useColors()
  const [title, setTitle] = useState(link.title)
  const [description, setDescription] = useState(link.description)
  const inputStyle = [
    styles.input,
    { color: colors.text, borderColor: colors.text, backgroundColor: colors.surface },
  ]

  return (
    <BottomSheet visible title="Edit link" onClose={onClose}>
      <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.scroll}>
        <Text style={styles.label}>Title</Text>
        <TextInput value={title} onChangeText={setTitle} accessibilityLabel="Title" style={inputStyle} />
        <Text style={styles.label}>Description</Text>
        <TextInput
          value={description}
          onChangeText={setDescription}
          accessibilityLabel="Description"
          multiline
          textAlignVertical="top"
          style={[inputStyle, styles.multiline]}
        />
      </ScrollView>
      <Sticker
        color={thannuColors.sun}
        faceStyle={styles.save}
        onPress={() => onSave({ title: title.trim() || link.title, description: description.trim() })}
      >
        <Text style={{ fontWeight: '700', color: thannuColors.ink }}>Save changes</Text>
      </Sticker>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: spacing.sm },
  input: {
    minHeight: 52,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.md,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontFamily: soraFont.regular,
    marginBottom: 20,
  },
  multiline: { minHeight: 130, maxHeight: 220, paddingTop: 14 },
  save: { height: 54, alignItems: 'center', justifyContent: 'center' },
})
