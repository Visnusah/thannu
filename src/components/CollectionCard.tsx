import { Ionicons } from '@expo/vector-icons'
import { useEffect } from 'react'
import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native'
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated'

import { Sticker, Text } from '@/components/ui'
import { useColors } from '@/hooks/useColors'
import { strokeWidth, thannuColors, thannuRadius } from '@/lib'
import type { CollectionWithCounts } from '@/lib/collections'
import type { CollectionPriority } from '@/stores'

import { CollectionTile } from './CollectionList'

const PRIORITY_COLOR: Record<CollectionPriority, string> = {
  high: thannuColors.coral,
  medium: thannuColors.sun,
  low: '#8FB4F5',
  none: 'transparent',
}

type CollectionCardProps = {
  collection: CollectionWithCounts
  width: number
  /** Which side the edit/share/delete buttons fan out to */
  buttonsSide: 'left' | 'right'
  active: boolean
  /** Another card is showing its quick actions */
  dimmed: boolean
  onPress: () => void
  onLongPress: () => void
  onEdit: () => void
  onShare: () => void
  onDelete: () => void
}

/** Folder-shaped card. Holding it lifts the card and shows quick actions. */
export function CollectionCard({
  collection,
  width,
  buttonsSide,
  active,
  dimmed,
  onPress,
  onLongPress,
  onEdit,
  onShare,
  onDelete,
}: CollectionCardProps) {
  const colors = useColors()
  const lift = useSharedValue(0)
  const hasPriority = collection.priority !== 'none'
  const tilt = buttonsSide === 'right' ? -2 : 2

  useEffect(() => {
    lift.set(active ? withSpring(1, { damping: 18, stiffness: 260 }) : withTiming(0, { duration: 150 }))
  }, [active, lift])

  const liftStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 1 + lift.get() * 0.04 }, { rotateZ: `${lift.get() * tilt}deg` }],
  }))

  const counts = [
    `${collection.itemCount} ${collection.itemCount === 1 ? 'save' : 'saves'}`,
    collection.folderCount > 0 &&
      `${collection.folderCount} ${collection.folderCount === 1 ? 'folder' : 'folders'}`,
  ].filter(Boolean) as string[]

  const buttons = [
    { icon: 'pencil' as const, label: `Edit ${collection.name}`, onPress: onEdit },
    { icon: 'share-outline' as const, label: `Share ${collection.name}`, onPress: onShare },
    { icon: 'trash-outline' as const, label: `Delete ${collection.name}`, onPress: onDelete },
  ].filter((_, index) => !collection.isSystem || index === 1)

  return (
    <Animated.View style={[{ width, zIndex: active ? 10 : 0, opacity: dimmed ? 0.35 : 1 }, liftStyle]}>
      <View
        style={[
          styles.tab,
          { width: width * 0.49, backgroundColor: collection.color, borderColor: colors.text },
          hasPriority && styles.priorityTab,
        ]}
      />
      <Sticker
        offset={6}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={300}
        accessibilityLabel={`${collection.name}, ${counts.join(', ')}${
          collection.newCount > 0 ? `, ${collection.newCount} new` : ''
        }${hasPriority ? `, ${collection.priority} priority` : ''}`}
        accessibilityHint="Hold for edit, share and delete"
        faceStyle={styles.face}
      >
        <View style={styles.top}>
          <CollectionTile color={collection.color} icon={collection.icon} size={49} />
          <View style={styles.meta}>
            <View style={styles.countRow}>
              <Text variant="caption" style={styles.count} numberOfLines={1} maxFontSizeMultiplier={1.1}>
                {counts[0]}
              </Text>
              {collection.newCount > 0 && (
                <View style={styles.newChip}>
                  <Text allowFontScaling={false} style={styles.newText}>NEW</Text>
                </View>
              )}
            </View>
            {counts[1] && (
              <Text variant="caption" style={styles.count} maxFontSizeMultiplier={1.1}>{counts[1]}</Text>
            )}
          </View>
        </View>
        <View style={styles.bottom}>
          <Text style={styles.name} numberOfLines={2} maxFontSizeMultiplier={1.2}>{collection.name}</Text>
          {hasPriority && (
            <View
              style={[
                styles.flag,
                { backgroundColor: PRIORITY_COLOR[collection.priority], borderColor: colors.text },
              ]}
            >
              <Ionicons name="flag" size={12} color={thannuColors.ink} />
            </View>
          )}
        </View>
      </Sticker>

      {buttons.map((button, index) => (
        <QuickButton
          key={button.icon}
          {...button}
          active={active}
          delay={index * 40}
          position={{ top: 2 + index * 56, [buttonsSide]: -46 + Math.abs(index - 1) * 8 }}
        />
      ))}
    </Animated.View>
  )
}

function QuickButton({
  icon,
  label,
  onPress,
  active,
  delay,
  position,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
  active: boolean
  delay: number
  position: ViewStyle
}) {
  const colors = useColors()
  const scale = useSharedValue(0)

  useEffect(() => {
    scale.set(
      active
        ? withDelay(delay, withSpring(1, { damping: 16, stiffness: 320 }))
        : withTiming(0, { duration: 100 })
    )
  }, [active, delay, scale])

  const style = useAnimatedStyle(() => ({
    opacity: scale.get(),
    transform: [{ scale: scale.get() }],
  }))

  return (
    <Animated.View
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
      style={[styles.quickButton, position, style]}
    >
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [
          styles.quickFace,
          { backgroundColor: pressed ? thannuColors.sun : colors.surface, borderColor: colors.text },
        ]}
      >
        <Ionicons
          name={icon}
          size={22}
          color={icon === 'trash-outline' ? colors.danger : colors.text}
        />
      </Pressable>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  tab: {
    height: 24,
    marginLeft: 9,
    marginBottom: -3,
    borderWidth: strokeWidth.card,
    borderBottomWidth: 0,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 15,
  },
  priorityTab: { borderStyle: 'dashed' },
  face: { height: 151, padding: 9 },
  top: { flexDirection: 'row', gap: 9 },
  meta: { flex: 1 },
  countRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: 6, rowGap: 2 },
  count: { fontSize: 11, lineHeight: 16 },
  newChip: { backgroundColor: thannuColors.sun, borderRadius: 5, paddingHorizontal: 5 },
  newText: { fontSize: 9.5, lineHeight: 15, fontWeight: '700', color: thannuColors.ink },
  bottom: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flex: 1, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  flag: {
    width: 24,
    height: 24,
    borderRadius: thannuRadius.sm - 4,
    borderWidth: strokeWidth.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickButton: { position: 'absolute', width: 50, height: 50, zIndex: 20 },
  quickFace: {
    flex: 1,
    borderRadius: 25,
    borderWidth: strokeWidth.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
