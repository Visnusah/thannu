import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import {
  Pressable,
  StyleSheet,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native'

import { useColors } from '@/hooks/useColors'
import { strokeWidth, thannuColors, thannuRadius } from '@/lib/theme'

type StickerProps = Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode
  /** Position and size of the whole sticker, shadow included */
  style?: StyleProp<ViewStyle>
  /** Layout and padding of the outlined face */
  faceStyle?: StyleProp<ViewStyle>
  color?: string
  radius?: number
  offset?: number
  borderWidth?: number
}

/**
 * Outlined surface with a hard offset shadow; the face presses down into the
 * shadow when it has an `onPress`. The shadow is a real view rather than
 * `shadow*` styles, so it looks the same on iOS, Android and web.
 */
export function Sticker({
  children,
  style,
  faceStyle,
  color,
  radius = thannuRadius.md,
  offset = 4,
  borderWidth = strokeWidth.card,
  onPress,
  onLongPress,
  disabled,
  ...rest
}: StickerProps) {
  const colors = useColors()
  const face: ViewStyle = {
    backgroundColor: color ?? colors.surface,
    borderColor: colors.text,
    borderWidth,
    borderRadius: radius,
  }
  const interactive = Boolean(onPress || onLongPress)

  return (
    <View style={[{ paddingRight: offset, paddingBottom: offset }, style]}>
      <View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          { top: offset, left: offset, borderRadius: radius, backgroundColor: colors.text },
        ]}
      />
      {interactive ? (
        <Pressable
          accessibilityRole="button"
          {...rest}
          disabled={disabled}
          onPress={onPress}
          onLongPress={onLongPress}
          style={({ pressed }) => [
            face,
            faceStyle,
            pressed && { transform: [{ translateX: offset - 1 }, { translateY: offset - 1 }] },
          ]}
        >
          {children}
        </Pressable>
      ) : (
        <View style={[face, faceStyle]}>{children}</View>
      )}
    </View>
  )
}

// The two shapes Ionicons lacks: a thumbtack and a folder with a plus.
const EXTRA_ICONS = {
  pin: 'pin',
  'pin-outline': 'pin-outline',
  'folder-add': 'folder-plus-outline',
} as const

type HeaderIcon = keyof typeof EXTRA_ICONS | keyof typeof Ionicons.glyphMap

/** Square 48pt icon button used in every screen header. */
export function IconButton({
  icon,
  onPress,
  accessibilityLabel,
  color,
}: {
  icon: HeaderIcon
  onPress: () => void
  accessibilityLabel: string
  color?: string
}) {
  const colors = useColors()
  const iconColor = color ? thannuColors.ink : colors.text
  return (
    <Sticker
      color={color}
      radius={thannuRadius.sm}
      offset={3}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      hitSlop={4}
      faceStyle={styles.iconButton}
    >
      {icon in EXTRA_ICONS ? (
        <MaterialCommunityIcons
          name={EXTRA_ICONS[icon as keyof typeof EXTRA_ICONS]}
          size={26}
          color={iconColor}
        />
      ) : (
        <Ionicons name={icon as keyof typeof Ionicons.glyphMap} size={24} color={iconColor} />
      )}
    </Sticker>
  )
}

const styles = StyleSheet.create({
  iconButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
})
