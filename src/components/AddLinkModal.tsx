import { useState } from 'react'
import { StyleSheet, TextInput } from 'react-native'

import { BottomSheet, Sticker, Text } from '@/components/ui'
import { useColors } from '@/hooks/useColors'
import { soraFont, spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'

type AddLinkModalProps = {
  visible: boolean
  collectionName: string
  onClose: () => void
  onAdd: (url: string) => void
}

/** Sheet for adding a link straight to the collection that is open. */
export function AddLinkModal(props: AddLinkModalProps) {
  return props.visible ? <AddLinkForm {...props} /> : null
}

function AddLinkForm({ collectionName, onClose, onAdd }: AddLinkModalProps) {
  const colors = useColors()
  const [url, setUrl] = useState('')
  const ready = url.trim().length > 0

  return (
    <BottomSheet visible title={`Add to ${collectionName}`} onClose={onClose}>
      <TextInput
        value={url}
        onChangeText={setUrl}
        onSubmitEditing={() => ready && onAdd(url)}
        placeholder="https://example.com"
        placeholderTextColor={colors.secondary}
        accessibilityLabel="Link"
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="done"
        autoFocus
        style={[styles.input, { color: colors.text, borderColor: colors.text, backgroundColor: colors.surface }]}
      />
      <Sticker
        color={ready ? thannuColors.sun : colors.border}
        disabled={!ready}
        onPress={() => onAdd(url)}
        faceStyle={styles.button}
      >
        <Text style={{ fontWeight: '700', color: ready ? thannuColors.ink : colors.secondary }}>Save link</Text>
      </Sticker>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  input: {
    height: 54,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.md,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontFamily: soraFont.regular,
    marginBottom: 20,
  },
  button: { height: 54, alignItems: 'center', justifyContent: 'center' },
})
