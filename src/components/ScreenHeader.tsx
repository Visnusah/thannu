import { useRouter } from 'expo-router'
import type { ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { IconButton, Text } from '@/components/ui'
import { spacing } from '@/lib'

/** Back button, centred title and optional buttons on the right. */
export function ScreenHeader({
  title,
  subtitle,
  right,
  rightCount = 0,
}: {
  title: string
  subtitle?: string
  right?: ReactNode
  /** Number of icon buttons in `right`; keeps the title clear of them */
  rightCount?: number
}) {
  const router = useRouter()
  return (
    <View style={styles.header}>
      <View style={[styles.titles, { paddingHorizontal: Math.max(1, rightCount) * 57 }]} pointerEvents="none">
        <Text style={styles.title} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {subtitle && (
          <Text variant="caption" style={styles.subtitle} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
            {subtitle}
          </Text>
        )}
      </View>
      <IconButton
        icon="arrow-back"
        accessibilityLabel="Go back"
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      />
      {right && <View style={styles.right}>{right}</View>}
    </View>
  )
}

const styles = StyleSheet.create({
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center', marginBottom: spacing.lg },
  titles: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 17, lineHeight: 24, fontWeight: '700', textAlign: 'center' },
  subtitle: { fontSize: 10.5, lineHeight: 15 },
  right: { marginLeft: 'auto', flexDirection: 'row', gap: 6 },
})
