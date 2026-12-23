import { useLocalSearchParams, useRouter } from 'expo-router'
import { useEffect, useState } from 'react'
import { FlatList, Platform, StyleSheet, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { LinkDetail } from '@/components/LinkDetail'
import { ScreenErrorBoundary } from '@/components/error'
import { IconButton, Sticker, Text } from '@/components/ui'
import { useColors, useLibraryActions } from '@/hooks'
import { spacing, thannuColors } from '@/lib'
import { orderLinks } from '@/lib/collections'
import { useLinksStore } from '@/stores'

// A link counts as seen after it has been on screen this long, so flicking past
// one while swiping does not clear its NEW tag.
const SEEN_AFTER_MS = 700

/**
 * Link detail as a horizontal pager: swiping left or right moves through the
 * other links of the collection it was opened from.
 */
function SaveDetailContent() {
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const colors = useColors()
  const { width } = useWindowDimensions()
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>()
  const links = useLinksStore((state) => state.links)
  const { toggleLinkPin, markLinkReviewed } = useLibraryActions()

  // Order is fixed when the screen opens: pinning or moving a link must not
  // shuffle the pages under the user's finger.
  const [ids] = useState(() => {
    const all = useLinksStore.getState().links
    const collectionId = from ?? all.find((link) => link.id === id)?.collectionId
    const siblings = orderLinks(all.filter((link) => link.collectionId === collectionId)).map((link) => link.id)
    return siblings.includes(id) ? siblings : [id]
  })
  const [startIndex] = useState(() => Math.max(0, ids.indexOf(id)))
  const [index, setIndex] = useState(startIndex)

  const pages = ids.flatMap((linkId) => links.find((link) => link.id === linkId) ?? [])
  const current = pages[Math.min(index, pages.length - 1)]
  const currentId = current?.id

  useEffect(() => {
    if (!currentId) return
    const timer = setTimeout(() => {
      markLinkReviewed(currentId).catch((error) => console.warn('[SaveDetail] Sync failed:', error))
    }, SEEN_AFTER_MS)
    return () => clearTimeout(timer)
  }, [currentId, markLinkReviewed])

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'))

  if (!current) {
    return (
      <View style={[styles.missing, { backgroundColor: colors.background }]}>
        <Text variant="h3">Save not found</Text>
        <Text color="secondary">This link may have been deleted.</Text>
        <Sticker color={thannuColors.sun} onPress={goBack} faceStyle={styles.missingButton}>
          <Text style={{ fontWeight: '700', color: thannuColors.ink }}>Go back</Text>
        </Sticker>
      </View>
    )
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <FlatList
        data={pages}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(link) => link.id}
        initialScrollIndex={startIndex}
        getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
        initialNumToRender={1}
        maxToRenderPerBatch={2}
        windowSize={3}
        // Browsers snap back when pages mount mid-scroll, so web mounts them all.
        disableVirtualization={Platform.OS === 'web'}
        keyboardShouldPersistTaps="handled"
        scrollEventThrottle={32}
        onScroll={(event) => {
          const next = Math.round(event.nativeEvent.contentOffset.x / width)
          if (next !== index && next >= 0 && next < pages.length) setIndex(next)
        }}
        renderItem={({ item }) => (
          <View style={{ width }}>
            <LinkDetail link={item} onDeleted={goBack} />
          </View>
        )}
      />

      <View pointerEvents="box-none" style={[styles.header, { top: insets.top + spacing.sm }]}>
        <IconButton icon="arrow-back" accessibilityLabel="Go back" onPress={goBack} />
        {pages.length > 1 && (
          <View
            style={styles.counter}
            accessibilityLabel={`Link ${index + 1} of ${pages.length}. Swipe left or right for more`}
          >
            <Text allowFontScaling={false} style={styles.counterText}>{index + 1} / {pages.length}</Text>
          </View>
        )}
        <IconButton
          icon={current.isPinned ? 'pin' : 'pin-outline'}
          color={current.isPinned ? thannuColors.sun : undefined}
          accessibilityLabel={current.isPinned ? 'Unpin link' : 'Pin link'}
          onPress={() => {
            toggleLinkPin(current.id).catch((error) => console.warn('[SaveDetail] Pin sync failed:', error))
          }}
        />
      </View>
    </View>
  )
}

export default function SaveDetailScreen() {
  return (
    <ScreenErrorBoundary screenName="SaveDetail">
      <SaveDetailContent />
    </ScreenErrorBoundary>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counter: { paddingHorizontal: 14, height: 34, borderRadius: 17, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.72)' },
  counterText: { color: '#fff', fontSize: 14, lineHeight: 19, fontWeight: '600' },
  missing: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xl },
  missingButton: { height: 52, paddingHorizontal: spacing.lg, justifyContent: 'center' },
})
