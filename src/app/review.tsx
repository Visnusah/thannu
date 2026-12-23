import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { useRouter } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { useMemo, useState } from 'react'
import { PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, SlideInLeft, SlideInRight } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { CollectionPickerModal, LinkImage, SourceIcon } from '@/components'
import { ScreenErrorBoundary } from '@/components/error'
import { Text } from '@/components/ui'
import { useLibraryActions } from '@/hooks'
import { spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'
import { openLink } from '@/lib/openLink'
import { getSource } from '@/lib/source'
import { useCollectionsStore, useLinksStore, useSettingsStore } from '@/stores'

const mascot = require('../../assets/images/mascot.png')

// This screen is always dark, whatever the app theme.
const palette = { background: '#121212', text: '#FFFFFF', muted: '#A6A6A6', outline: '#4A4A4A' }

function ReviewScreenContent() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const links = useLinksStore((state) => state.links)
  const collections = useCollectionsStore((state) => state.collections)
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled)
  const { markLinkReviewed, moveLink } = useLibraryActions()

  // The list is fixed when review starts. Reading "unreviewed" live would drop
  // every link the moment it is reviewed, leaving nothing to go back to.
  const [queue] = useState(() =>
    useLinksStore.getState().links.filter((link) => link.reviewedAt === null).map((link) => link.id)
  )
  const [index, setIndex] = useState(0)
  const [direction, setDirection] = useState<'forward' | 'back'>('forward')
  const [moving, setMoving] = useState(false)

  const items = queue.flatMap((id) => links.find((link) => link.id === id) ?? [])
  const item = items[index]

  const next = () => {
    if (!item) return
    if (hapticsEnabled) void Haptics.selectionAsync()
    markLinkReviewed(item.id).catch((error) => console.warn('[Review] Sync failed:', error))
    setDirection('forward')
    setIndex(index + 1)
  }
  const previous = () => {
    if (index === 0) return
    if (hapticsEnabled) void Haptics.selectionAsync()
    setDirection('back')
    setIndex(index - 1)
  }
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'))

  const swipe = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          Math.abs(gesture.dx) > 15 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx < -50) next()
          else if (gesture.dx > 50) previous()
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- next/previous only depend on these
    [index, item?.id, hapticsEnabled]
  )

  const collection = collections.find((entry) => entry.id === item?.collectionId)

  return (
    <View style={[styles.root, { paddingTop: insets.top + spacing.sm, paddingBottom: insets.bottom + spacing.md }]}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <View style={styles.flex}>
          {item && (
            <>
              <Text style={styles.headerLabel}>New saves</Text>
              <Text style={styles.counter}>
                {index + 1}
                <Text style={styles.counterTotal}> of {items.length}</Text>
              </Text>
            </>
          )}
        </View>
        <Pressable onPress={close} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Close review">
          <Ionicons name="close" size={24} color={palette.text} />
        </Pressable>
      </View>

      {item ? (
        <>
          <View style={styles.track}>
            <View style={[styles.progress, { width: `${((index + 1) / items.length) * 100}%` }]} />
          </View>

          <Animated.View
            key={item.id}
            entering={(direction === 'forward' ? SlideInRight : SlideInLeft).duration(220)}
            style={styles.cardArea}
            {...swipe.panHandlers}
          >
            <View style={styles.card}>
              <View style={styles.source}>
                <SourceIcon link={item} size={22} />
                <Text style={styles.sourceName} numberOfLines={1}>{getSource(item).name}</Text>
              </View>
              <Pressable
                style={styles.media}
                onPress={() => void openLink(item.url)}
                accessibilityRole="imagebutton"
                accessibilityLabel={`Open ${item.title}`}
              >
                <LinkImage link={item} style={StyleSheet.absoluteFill} playSize={64} letterSize={96} />
                <Pressable
                  onPress={() => setMoving(true)}
                  hitSlop={8}
                  style={styles.collectionChip}
                  accessibilityRole="button"
                  accessibilityLabel={`In ${collection?.name ?? 'Unsorted'}. Move to another collection`}
                >
                  <View style={[styles.dot, { backgroundColor: collection?.color ?? thannuColors.grey }]} />
                  <Text style={styles.collectionName} numberOfLines={1}>{collection?.name ?? 'Unsorted'}</Text>
                  <Ionicons name="chevron-down" size={14} color={thannuColors.ink} />
                </Pressable>
              </Pressable>
              <ScrollView style={styles.textArea} showsVerticalScrollIndicator={false}>
                <Text style={styles.title} numberOfLines={3}>{item.title}</Text>
                {item.description !== '' && (
                  <Text style={styles.description} numberOfLines={3}>{item.description}</Text>
                )}
              </ScrollView>
            </View>
          </Animated.View>

          <View style={styles.footer}>
            <NavButton icon="arrow-back" label="Previous save" onPress={previous} disabled={index === 0} />
            <Pressable
              onPress={() => void openLink(item.url)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.mainButton, pressed && styles.pressed]}
            >
              <Text style={styles.mainButtonText}>Open link</Text>
              <Ionicons name="open-outline" size={20} color={thannuColors.ink} />
            </Pressable>
            <NavButton icon="arrow-forward" label="Next save" onPress={next} />
          </View>
        </>
      ) : (
        <>
          <Animated.View entering={FadeIn.duration(300)} style={styles.done}>
            <Image source={mascot} style={styles.mascot} contentFit="contain" />
            <Text style={styles.doneTitle}>You are all caught up</Text>
            <Text style={styles.doneText}>
              {items.length > 0
                ? `${items.length} ${items.length === 1 ? 'save' : 'saves'} reviewed.`
                : 'New links will show up here.'}
            </Text>
          </Animated.View>
          <View style={styles.footer}>
            {items.length > 0 && (
              <NavButton icon="arrow-back" label="Previous save" onPress={previous} />
            )}
            <Pressable
              onPress={close}
              accessibilityRole="button"
              style={({ pressed }) => [styles.mainButton, pressed && styles.pressed]}
            >
              <Text style={styles.mainButtonText}>Done</Text>
            </Pressable>
          </View>
        </>
      )}

      <CollectionPickerModal
        visible={moving && Boolean(item)}
        currentCollectionId={item?.collectionId ?? ''}
        onClose={() => setMoving(false)}
        onSelect={(target) => {
          setMoving(false)
          if (item) moveLink(item.id, target.id).catch((error) => console.warn('[Review] Move failed:', error))
        }}
      />
    </View>
  )
}

function NavButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: keyof typeof Ionicons.glyphMap
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [styles.navButton, pressed && styles.pressed, disabled && { opacity: 0.35 }]}
    >
      <Ionicons name={icon} size={24} color={palette.text} />
    </Pressable>
  )
}

export default function ReviewScreen() {
  return (
    <ScreenErrorBoundary screenName="Review">
      <ReviewScreenContent />
    </ScreenErrorBoundary>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: palette.background, paddingHorizontal: 20 },
  flex: { flex: 1 },
  header: { minHeight: 52, flexDirection: 'row', alignItems: 'center' },
  headerLabel: { fontSize: 13, lineHeight: 18, color: palette.muted },
  counter: { fontSize: 24, lineHeight: 31, fontWeight: '700', color: palette.text },
  counterTotal: { fontSize: 15, fontWeight: '600', color: palette.muted },
  close: {
    width: 44,
    height: 44,
    borderRadius: thannuRadius.sm,
    backgroundColor: '#2A2A2A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { height: 5, borderRadius: 3, backgroundColor: '#2A2A2A', marginTop: spacing.md, overflow: 'hidden' },
  progress: { height: '100%', borderRadius: 3, backgroundColor: thannuColors.sun },
  cardArea: { flex: 1, justifyContent: 'center', paddingVertical: 20, width: '100%', maxWidth: 480, alignSelf: 'center' },
  card: { flexShrink: 1, maxHeight: 580, borderRadius: thannuRadius.lg, backgroundColor: thannuColors.white, padding: 14 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  sourceName: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '600', color: thannuColors.ink },
  media: { flexShrink: 1, height: 330, borderRadius: thannuRadius.md, overflow: 'hidden' },
  collectionChip: {
    position: 'absolute',
    left: 10,
    bottom: 10,
    maxWidth: '80%',
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    borderRadius: thannuRadius.sm,
    borderWidth: strokeWidth.chip,
    borderColor: thannuColors.ink,
    backgroundColor: thannuColors.white,
  },
  dot: { width: 13, height: 13, borderRadius: 4, borderWidth: 1.5, borderColor: thannuColors.ink },
  collectionName: { flexShrink: 1, fontSize: 13, lineHeight: 18, fontWeight: '600', color: thannuColors.ink },
  textArea: { flexGrow: 0, marginTop: 14 },
  title: { fontSize: 18, lineHeight: 25, fontWeight: '700', color: thannuColors.ink },
  description: { fontSize: 14, lineHeight: 21, color: '#5B5B5B', marginTop: 6 },
  footer: { flexDirection: 'row', gap: 12, width: '100%', maxWidth: 480, alignSelf: 'center' },
  navButton: {
    width: 58,
    height: 58,
    borderRadius: thannuRadius.md,
    borderWidth: strokeWidth.chip,
    borderColor: palette.outline,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mainButton: {
    flex: 1,
    height: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: thannuRadius.md,
    backgroundColor: thannuColors.sun,
  },
  mainButtonText: { fontSize: 16, lineHeight: 22, fontWeight: '700', color: thannuColors.ink },
  pressed: { opacity: 0.7, transform: [{ scale: 0.97 }] },
  done: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  mascot: { width: 240, height: 170, marginBottom: 24 },
  doneTitle: { fontSize: 24, lineHeight: 32, fontWeight: '700', color: palette.text, textAlign: 'center' },
  doneText: { fontSize: 16, lineHeight: 24, color: palette.muted, marginTop: 4 },
})
