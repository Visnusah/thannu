import { Ionicons } from '@expo/vector-icons'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'

import { Sticker, Text } from '@/components/ui'
import { useColors } from '@/hooks/useColors'
import { readableOn, soraFont, spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'
import { collectionIcon } from '@/lib/collections'
import type { CollectionInput, CollectionPriority } from '@/stores'

const COLLECTION_COLORS = [
  '#FFD166', '#FE5C89', '#A975FF', '#4C8EEB', '#01D6A1', '#72C738', '#F4C516', '#FA7B1E',
  '#EEDAA3', '#C2C4C6', '#7D95AB', '#BE6DB5', '#A5734D', '#1A1A1A', '#FA6261', '#726DFF',
]

const COLLECTION_ICONS = [
  'folder', 'star', 'heart', 'book', 'musical-note', 'camera', 'flash', 'code-slash',
  'restaurant', 'fitness', 'school', 'construct', 'globe', 'gift', 'leaf', 'briefcase',
  'cart', 'airplane', 'car', 'cafe', 'film', 'headset', 'color-palette', 'game-controller',
]

const PRIORITIES: { value: CollectionPriority; label: string; color: string }[] = [
  { value: 'none', label: 'None', color: thannuColors.white },
  { value: 'low', label: 'Low', color: '#8FB4F5' },
  { value: 'medium', label: 'Medium', color: thannuColors.sun },
  { value: 'high', label: 'High', color: '#FF8A8D' },
]

type CollectionFormProps = {
  initial?: CollectionInput
  submitLabel: string
  onSubmit: (values: CollectionInput) => void
}

/** Name, colour, icon and priority of a collection. Used to create and edit. */
export function CollectionForm({ initial, submitLabel, onSubmit }: CollectionFormProps) {
  const colors = useColors()
  const [name, setName] = useState(initial?.name ?? '')
  const [color, setColor] = useState(initial?.color ?? COLLECTION_COLORS[0])
  const [icon, setIcon] = useState((initial?.icon ?? COLLECTION_ICONS[0]).replace(/-outline$/, ''))
  const [priority, setPriority] = useState<CollectionPriority>(initial?.priority ?? 'none')
  const canSubmit = name.trim().length > 0

  return (
    <>
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.labelRow}>
          <Text style={styles.label}>Name</Text>
          <Text variant="caption">{name.length}/40</Text>
        </View>
        <TextInput
          value={name}
          onChangeText={setName}
          maxLength={40}
          placeholder="Travel, Recipes, Design…"
          placeholderTextColor={colors.secondary}
          accessibilityLabel="Collection name"
          autoFocus={!initial}
          returnKeyType="done"
          style={[
            styles.input,
            { color: colors.text, borderColor: colors.text, backgroundColor: colors.surface },
          ]}
        />

        <Text style={styles.label}>Color</Text>
        <View style={styles.swatches}>
          {COLLECTION_COLORS.map((item) => (
            <Pressable
              key={item}
              onPress={() => setColor(item)}
              accessibilityRole="radio"
              accessibilityLabel={`Color ${item}`}
              accessibilityState={{ checked: color === item }}
              style={[styles.swatch, { backgroundColor: item, borderColor: colors.text }]}
            >
              {color === item && <Ionicons name="checkmark" size={20} color={readableOn(item)} />}
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Icon</Text>
        <View style={styles.swatches}>
          {COLLECTION_ICONS.map((item) => {
            const selected = icon === item
            return (
              <Pressable
                key={item}
                onPress={() => setIcon(item)}
                accessibilityRole="radio"
                accessibilityLabel={`${item.replace('-', ' ')} icon`}
                accessibilityState={{ checked: selected }}
                style={[
                  styles.swatch,
                  {
                    backgroundColor: selected ? color : colors.surface,
                    borderColor: selected ? colors.text : colors.border,
                  },
                ]}
              >
                <Ionicons
                  name={collectionIcon(item)}
                  size={20}
                  color={selected ? readableOn(color) : colors.text}
                />
              </Pressable>
            )
          })}
        </View>

        <Text style={styles.label}>Priority</Text>
        <View style={styles.priorities}>
          {PRIORITIES.map((item) => {
            const selected = priority === item.value
            return (
              <Pressable
                key={item.value}
                onPress={() => setPriority(item.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                style={[
                  styles.priority,
                  {
                    backgroundColor: selected ? item.color : colors.surface,
                    borderColor: selected ? colors.text : colors.border,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 13, fontWeight: '600', color: selected ? thannuColors.ink : colors.text }}
                >
                  {item.label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </ScrollView>

      <Sticker
        color={canSubmit ? thannuColors.sun : colors.border}
        disabled={!canSubmit}
        accessibilityState={{ disabled: !canSubmit }}
        onPress={() =>
          onSubmit({ name: name.trim(), color, icon, priority, parentId: initial?.parentId ?? null })
        }
        style={styles.submit}
        faceStyle={styles.submitFace}
      >
        <Text style={{ fontWeight: '700', color: canSubmit ? thannuColors.ink : colors.secondary }}>
          {submitLabel}
        </Text>
      </Sticker>
    </>
  )
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 14, fontWeight: '600', marginBottom: spacing.sm },
  input: {
    height: 52,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.md,
    paddingHorizontal: spacing.md,
    fontSize: 16,
    fontFamily: soraFont.regular,
    marginBottom: 20,
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 20 },
  swatch: {
    width: 38,
    height: 38,
    borderRadius: thannuRadius.sm,
    borderWidth: strokeWidth.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  priorities: { flexDirection: 'row', gap: spacing.sm, marginBottom: 20 },
  priority: {
    flex: 1,
    height: 44,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submit: { marginTop: spacing.sm },
  submitFace: { height: 54, alignItems: 'center', justifyContent: 'center' },
})
