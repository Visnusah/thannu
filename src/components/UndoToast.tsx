import { useEffect } from 'react'
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Text } from '@/components/ui'
import { spacing, thannuColors, thannuRadius } from '@/lib'
import { undoDelete, useDeletedLinkStore } from '@/stores'

/** "Link deleted · Undo", above whichever screen is open. */
export function UndoToast() {
  const insets = useSafeAreaInsets()
  const link = useDeletedLinkStore((state) => state.link)
  const id = link?.id

  useEffect(() => {
    if (id) AccessibilityInfo.announceForAccessibility('Link deleted. Undo is available for a few seconds.')
  }, [id])

  if (!link) return null
  return (
    <View pointerEvents="box-none" style={[styles.area, { bottom: insets.bottom + spacing.md }]}>
      <Animated.View key={link.id} entering={FadeInDown.duration(200)} exiting={FadeOutDown.duration(150)} style={styles.toast}>
        <View style={styles.text}>
          <Text style={styles.title}>Link deleted</Text>
          <Text style={styles.detail} numberOfLines={1}>{link.title}</Text>
        </View>
        <Pressable
          onPress={undoDelete}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Undo delete"
          style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
        >
          <Text style={styles.buttonText}>Undo</Text>
        </Pressable>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  area: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.md },
  toast: {
    width: '100%',
    maxWidth: 440,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 10,
    paddingLeft: spacing.md,
    paddingRight: 10,
    borderRadius: thannuRadius.md,
    borderWidth: 2,
    borderColor: thannuColors.white,
    backgroundColor: thannuColors.ink,
  },
  text: { flex: 1 },
  title: { fontSize: 15, lineHeight: 21, fontWeight: '700', color: thannuColors.white },
  detail: { fontSize: 12, lineHeight: 17, color: '#C9C9C9' },
  button: {
    minWidth: 76,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: thannuRadius.sm,
    backgroundColor: thannuColors.sun,
  },
  buttonText: { fontSize: 15, fontWeight: '700', color: thannuColors.ink },
})
