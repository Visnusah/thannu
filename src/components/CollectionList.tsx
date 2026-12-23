import { Ionicons } from '@expo/vector-icons'
import { Pressable, StyleSheet, View } from 'react-native'

import { Text } from '@/components/ui'
import { useColors } from '@/hooks/useColors'
import { readableOn, spacing, strokeWidth } from '@/lib'
import { collectionIcon, type CollectionWithCounts } from '@/lib/collections'

/** Coloured square with the collection's icon. */
export function CollectionTile({ color, icon, size = 40 }: { color: string; icon: string; size?: number }) {
  const colors = useColors()
  return (
    <View
      style={[
        styles.tile,
        { width: size, height: size, backgroundColor: color, borderColor: colors.text },
      ]}
    >
      <Ionicons name={collectionIcon(icon)} size={size * 0.52} color={readableOn(color)} />
    </View>
  )
}

/** Tappable rows of collections, sub-collections named "Parent / Child". */
export function CollectionList({
  collections,
  selectedId,
  onSelect,
}: {
  collections: CollectionWithCounts[]
  selectedId?: string
  onSelect: (collection: CollectionWithCounts) => void
}) {
  const colors = useColors()
  return (
    <View>
      {collections.map((collection) => {
        const parent = collections.find((item) => item.id === collection.parentId)
        const selected = collection.id === selectedId
        return (
          <Pressable
            key={collection.id}
            onPress={() => onSelect(collection)}
            accessibilityRole="button"
            accessibilityLabel={`${collection.name}, ${collection.itemCount} saves`}
            accessibilityState={{ selected }}
            style={({ pressed }) => [
              styles.row,
              { borderBottomColor: colors.border },
              pressed && { backgroundColor: colors.border },
            ]}
          >
            <CollectionTile color={collection.color} icon={collection.icon} />
            <View style={styles.names}>
              <Text style={styles.name} numberOfLines={1}>
                {parent ? `${parent.name} / ${collection.name}` : collection.name}
              </Text>
              <Text variant="caption">
                {collection.itemCount} {collection.itemCount === 1 ? 'save' : 'saves'}
              </Text>
            </View>
            {selected && <Ionicons name="checkmark" size={22} color={colors.text} />}
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  tile: {
    borderWidth: strokeWidth.chip,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: spacing.xs,
    borderBottomWidth: 1,
  },
  names: { flex: 1 },
  name: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
})
