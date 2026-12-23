import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { Sticker, Text } from '@/components/ui'
import { useColors } from '@/hooks/useColors'
import { spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'
import { getSource } from '@/lib/source'
import type { LinkRecord } from '@/stores'

import { LinkImage } from './LinkImage'
import { SourceIcon } from './SourceIcon'

type LinkCardProps = {
  link: LinkRecord
  onPress: () => void
  onLongPress?: () => void
  style?: StyleProp<ViewStyle>
  /** Set while choosing several links; replaces the pin with a check box */
  selected?: boolean
}

/** Grid card: cover, two-line title, and the place it was saved from. */
export function LinkCard({ link, onPress, onLongPress, style, selected }: LinkCardProps) {
  const colors = useColors()
  const selecting = selected !== undefined
  const source = getSource(link)
  const isNew = link.reviewedAt === null

  return (
    <View style={style}>
      <Sticker
        onPress={onPress}
        onLongPress={onLongPress}
        accessibilityLabel={[link.title, source.name, isNew && 'new', link.isPinned && 'pinned']
          .filter(Boolean)
          .join(', ')}
        accessibilityState={selecting ? { selected } : undefined}
        faceStyle={styles.face}
      >
        <LinkImage link={link} style={[styles.image, { borderBottomColor: colors.text }]} />
        <View style={styles.body}>
          <Text style={styles.title} numberOfLines={2} maxFontSizeMultiplier={1.2}>{link.title}</Text>
          <View style={styles.source}>
            <SourceIcon link={link} size={16} />
            <Text variant="caption" style={styles.sourceName} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              {source.name}
            </Text>
          </View>
        </View>
      </Sticker>

      {isNew && (
        <View pointerEvents="none" style={styles.newRibbon}>
          <Text allowFontScaling={false} style={styles.newText}>NEW</Text>
        </View>
      )}
      {selecting ? (
        <View
          pointerEvents="none"
          style={[styles.corner, { backgroundColor: selected ? thannuColors.mint : thannuColors.white }]}
        >
          {selected && <Ionicons name="checkmark" size={18} color={thannuColors.ink} />}
        </View>
      ) : (
        link.isPinned && (
          <View pointerEvents="none" style={[styles.corner, { backgroundColor: thannuColors.sun }]}>
            <MaterialCommunityIcons name="pin-outline" size={18} color={thannuColors.ink} />
          </View>
        )
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  face: { overflow: 'hidden' },
  image: { height: 102, borderBottomWidth: 2 },
  body: { height: 74, paddingHorizontal: 9, paddingTop: 8, paddingBottom: 9, justifyContent: 'space-between' },
  title: { fontSize: 13, lineHeight: 16, fontWeight: '600' },
  source: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sourceName: { flex: 1, fontSize: 10.5, lineHeight: 14 },
  newRibbon: {
    position: 'absolute',
    top: -6,
    left: 3,
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 5,
    backgroundColor: thannuColors.sun,
    transform: [{ rotate: '-11deg' }],
  },
  newText: { fontSize: 11, lineHeight: 15, fontWeight: '700', color: thannuColors.ink, letterSpacing: 0.3 },
  corner: {
    position: 'absolute',
    top: -9,
    right: 9,
    width: 29,
    height: 29,
    borderWidth: strokeWidth.chip,
    borderBottomWidth: 3,
    borderColor: thannuColors.ink,
    borderRadius: thannuRadius.sm - 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
})
