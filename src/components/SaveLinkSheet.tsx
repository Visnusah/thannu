import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useEffect, useRef, useState } from 'react'
import { Pressable, ScrollView, StyleSheet, View } from 'react-native'
import Animated, { ZoomIn } from 'react-native-reanimated'

import { BottomSheet, Text } from '@/components/ui'
import { useColors, useSaveLink, useLibraryActions } from '@/hooks'
import { spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'
import { arrangeCollections } from '@/lib/collections'
import { getSource } from '@/lib/source'
import { fetchLinkMetadata, type LinkMetadata } from '@/services/metadata'
import {
  getLinkDomain,
  useCollectionsStore,
  useLinksStore,
  useSettingsStore,
  type Collection,
  type CollectionInput,
} from '@/stores'

import { CollectionForm } from './CollectionForm'
import { CollectionList } from './CollectionList'
import { LinkImage } from './LinkImage'
import { SourceIcon } from './SourceIcon'

type SaveLinkSheetProps = {
  /** The link being saved. The sheet is open while this is set. */
  url: string | null
  onClose: () => void
  onSaved?: () => void
}

const CLOSE_AFTER_SAVE_MS = 900

/** "Where should this go?": pick a collection, or make one, and it is saved. */
export function SaveLinkSheet({ url, ...props }: SaveLinkSheetProps) {
  if (!url) return null
  return <SaveLinkSheetContent key={url} url={url} {...props} />
}

function SaveLinkSheetContent({ url, onClose, onSaved }: SaveLinkSheetProps & { url: string }) {
  const colors = useColors()
  const collections = useCollectionsStore((state) => state.collections)
  const addCollection = useCollectionsStore((state) => state.addCollection)
  const links = useLinksStore((state) => state.links)
  const sort = useSettingsStore((state) => state.collectionSort)
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled)
  const saveLink = useSaveLink()
  const { pushCollection } = useLibraryActions()

  const [metadata, setMetadata] = useState<LinkMetadata | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [savedMessage, setSavedMessage] = useState<string | null>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const existing = links.find((link) => link.url === url)
  const existingName = collections.find((item) => item.id === existing?.collectionId)?.name

  useEffect(() => {
    let active = true
    fetchLinkMetadata(url)
      .then((result) => active && setMetadata(result))
      .catch(() => undefined)
      .finally(() => active && setLoading(false))
    return () => {
      active = false
      if (closeTimer.current) clearTimeout(closeTimer.current)
    }
  }, [url])

  const saveTo = (collection: Pick<Collection, 'id' | 'name'>) => {
    if (savedMessage) return
    const { duplicate } = saveLink({ url, collectionId: collection.id, metadata })
    if (hapticsEnabled) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    setSavedMessage(duplicate ? `Moved to ${collection.name}` : `Saved to ${collection.name}`)
    closeTimer.current = setTimeout(() => {
      onSaved?.()
      onClose()
    }, CLOSE_AFTER_SAVE_MS)
  }

  const createAndSave = (values: CollectionInput) => {
    const created = addCollection(values)
    pushCollection(created).catch((error) => console.warn('[SaveLinkSheet] Sync failed:', error))
    setCreating(false)
    saveTo(created)
  }

  if (savedMessage) {
    return (
      <BottomSheet visible title="Done" onClose={onClose}>
        <View style={styles.saved} accessibilityLiveRegion="polite">
          <Animated.View entering={ZoomIn.springify()} style={[styles.savedIcon, { borderColor: colors.text }]}>
            <Ionicons name="checkmark" size={40} color={thannuColors.ink} />
          </Animated.View>
          <Text style={styles.savedText}>{savedMessage}</Text>
        </View>
      </BottomSheet>
    )
  }

  if (creating) {
    return (
      <BottomSheet
        visible
        title="New collection"
        onClose={onClose}
        onBack={() => setCreating(false)}
      >
        <CollectionForm submitLabel="Create and save link" onSubmit={createAndSave} />
      </BottomSheet>
    )
  }

  const preview = {
    url,
    domain: getLinkDomain(url),
    title: metadata?.title || getLinkDomain(url),
    imageUrl: metadata?.imageUrl ?? null,
    siteName: metadata?.siteName,
    faviconUrl: metadata?.faviconUrl,
  }

  return (
    <BottomSheet
      visible
      title="Save to"
      subtitle={existingName ? `Already in ${existingName}. Pick another to move it.` : undefined}
      onClose={onClose}
    >
      <View style={[styles.preview, { borderColor: colors.text, backgroundColor: colors.surface }]}>
        <LinkImage link={preview} playSize={26} letterSize={24} style={styles.previewImage} />
        <View style={styles.previewText}>
          <Text style={styles.previewTitle} numberOfLines={2}>
            {loading ? 'Loading preview…' : preview.title}
          </Text>
          <View style={styles.previewSource}>
            <SourceIcon link={preview} size={16} />
            <Text variant="caption" numberOfLines={1} style={{ flex: 1 }}>{getSource(preview).name}</Text>
          </View>
        </View>
      </View>

      <Pressable
        onPress={() => setCreating(true)}
        accessibilityRole="button"
        style={({ pressed }) => [styles.newCollection, pressed && { opacity: 0.6 }]}
      >
        <View style={[styles.newIcon, { borderColor: colors.text }]}>
          <Ionicons name="add" size={24} color={thannuColors.ink} />
        </View>
        <Text style={styles.newLabel}>New collection</Text>
      </Pressable>

      <ScrollView showsVerticalScrollIndicator={false} style={styles.list}>
        <CollectionList
          collections={arrangeCollections(collections, links, sort)}
          selectedId={existing?.collectionId}
          onSelect={saveTo}
        />
      </ScrollView>
    </BottomSheet>
  )
}

const styles = StyleSheet.create({
  preview: {
    flexDirection: 'row',
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.md,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  previewImage: { width: 84, height: 84 },
  previewText: { flex: 1, padding: 12, justifyContent: 'center', gap: 6 },
  previewTitle: { fontSize: 14, lineHeight: 19, fontWeight: '600' },
  previewSource: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  newCollection: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.xs },
  newIcon: {
    width: 40,
    height: 40,
    borderRadius: 8,
    borderWidth: strokeWidth.chip,
    borderStyle: 'dashed',
    backgroundColor: thannuColors.sun,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newLabel: { fontSize: 16, fontWeight: '600' },
  list: { flexShrink: 1 },
  saved: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  savedIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: strokeWidth.card,
    backgroundColor: thannuColors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  savedText: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
})
