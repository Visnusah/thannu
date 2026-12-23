import { Ionicons } from '@expo/vector-icons'
import { Platform, Pressable, StyleSheet } from 'react-native'

import { BottomSheet, Text } from '@/components/ui'
import { useColors } from '@/hooks/useColors'
import { spacing } from '@/lib'

export type SheetAction = {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  detail?: string
  onPress: () => void
  destructive?: boolean
  selected?: boolean
}

// iOS drops a second sheet, alert or picker that is presented while this one is
// still sliding away.
const DISMISS_MS = Platform.OS === 'ios' ? 400 : 0

/** Sheet with a short list of actions, e.g. sort order or export format. */
export function ActionSheet({
  visible,
  title,
  subtitle,
  actions,
  onClose,
}: {
  visible: boolean
  title: string
  subtitle?: string
  actions: SheetAction[]
  onClose: () => void
}) {
  const colors = useColors()
  return (
    <BottomSheet visible={visible} title={title} subtitle={subtitle} onClose={onClose}>
      {actions.map((action) => {
        const color = action.destructive ? colors.danger : colors.text
        return (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            accessibilityState={{ selected: action.selected }}
            onPress={() => {
              onClose()
              setTimeout(action.onPress, DISMISS_MS)
            }}
            style={({ pressed }) => [
              styles.row,
              { borderTopColor: colors.border },
              pressed && { backgroundColor: colors.border },
            ]}
          >
            <Ionicons name={action.icon} size={24} color={color} />
            <Text style={[styles.label, { color }]}>
              {action.label}
              {action.detail && <Text variant="caption">{`\n${action.detail}`}</Text>}
            </Text>
            {action.selected && <Ionicons name="checkmark" size={22} color={colors.text} />}
          </Pressable>
        )
      })}
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  row: {
    minHeight: 58,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderTopWidth: 1,
  },
  label: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: '600' },
})
