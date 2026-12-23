import { Ionicons } from '@expo/vector-icons'
import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, SlideInDown } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useColors } from '@/hooks/useColors'
import { spacing, strokeWidth, thannuRadius } from '@/lib/theme'

import { Text } from './Text'

type BottomSheetProps = {
  visible: boolean
  title: string
  subtitle?: string
  onClose: () => void
  /** Shows a back arrow in place of the handle side, for two-step sheets */
  onBack?: () => void
  children: ReactNode
}

/** Card that slides up from the bottom. Tapping outside or × closes it. */
export function BottomSheet({ visible, title, subtitle, onClose, onBack, children }: BottomSheetProps) {
  const colors = useColors()
  const insets = useSafeAreaInsets()

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onBack ?? onClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <Animated.View entering={FadeIn.duration(150)} style={[StyleSheet.absoluteFill, styles.scrim]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={`Close ${title}`}
          />
        </Animated.View>
        <Animated.View
          entering={SlideInDown.duration(240)}
          style={[
            styles.sheet,
            {
              backgroundColor: colors.background,
              borderColor: colors.text,
              paddingBottom: Math.max(insets.bottom, spacing.md),
            },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: colors.border }]} />
          <View style={styles.header}>
            {onBack && (
              <Pressable
                onPress={onBack}
                hitSlop={8}
                style={styles.headerButton}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <Ionicons name="arrow-back" size={24} color={colors.text} />
              </Pressable>
            )}
            <View style={styles.titles}>
              <Text style={[styles.title, { color: colors.text }]} numberOfLines={1}>{title}</Text>
              {subtitle && (
                <Text variant="caption" numberOfLines={2}>{subtitle}</Text>
              )}
            </View>
            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={styles.headerButton}
              accessibilityRole="button"
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={26} color={colors.text} />
            </Pressable>
          </View>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  scrim: { backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '88%',
    borderTopLeftRadius: thannuRadius.lg,
    borderTopRightRadius: thannuRadius.lg,
    borderWidth: strokeWidth.card,
    borderBottomWidth: 0,
    paddingHorizontal: 20,
    paddingTop: spacing.sm,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, marginBottom: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.md },
  headerButton: { width: 36, height: 44, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1 },
  title: { fontSize: 20, fontWeight: '700' },
})
