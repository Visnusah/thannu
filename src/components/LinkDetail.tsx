import { Ionicons } from '@expo/vector-icons'
import * as ImagePicker from 'expo-image-picker'
import { useState } from 'react'
import { Platform, Pressable, ScrollView, Share, StyleSheet, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { Sticker, Text } from '@/components/ui'
import { useColors, useIsDark, useLibraryActions } from '@/hooks'
import { confirm, notify, soraFont, spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'
import { deleteCustomImage, storeCustomImage } from '@/lib/files'
import { openLink } from '@/lib/openLink'
import { getSource } from '@/lib/source'
import { fetchLinkMetadata } from '@/services/metadata'
import { useCollectionsStore, useLinksStore, type LinkRecord } from '@/stores'

import { ActionSheet } from './ActionSheet'
import { CollectionPickerModal } from './CollectionPickerModal'
import { LinkEditModal } from './LinkEditModal'
import { LinkImage } from './LinkImage'
import { SourceIcon } from './SourceIcon'

const TAG_COLORS = ['#FFD166', '#FFB3C7', '#B9F0DE', '#CFDDFB', '#DDD0FF', '#FFD3B0']

function tagColor(tag: string): string {
  let hash = 0
  for (const char of tag) hash = (hash * 31 + char.charCodeAt(0)) | 0
  return TAG_COLORS[Math.abs(hash) % TAG_COLORS.length]
}

/** Everything about one saved link. One page of the swipeable detail screen. */
export function LinkDetail({ link, onDeleted }: { link: LinkRecord; onDeleted: () => void }) {
  const colors = useColors()
  const isDark = useIsDark()
  const insets = useSafeAreaInsets()
  const collection = useCollectionsStore((state) =>
    state.collections.find((item) => item.id === link.collectionId)
  )
  const updateLink = useLinksStore((state) => state.updateLink)
  const { pushLink, moveLink, deleteLink, addTagsToLink, removeTagFromLink } = useLibraryActions()

  const [sheet, setSheet] = useState<'edit' | 'move' | 'image' | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [newTag, setNewTag] = useState<string | null>(null)

  const source = getSource(link)
  const longDescription = link.description.length > 220

  const pushLatest = () => {
    const latest = useLinksStore.getState().links.find((item) => item.id === link.id)
    if (latest) pushLink(latest).catch((error) => console.warn('[LinkDetail] Sync failed:', error))
  }

  const applyUpdate = (updates: Partial<LinkRecord>) => {
    updateLink(link.id, updates)
    pushLatest()
  }

  const share = () => {
    Share.share(
      Platform.OS === 'ios' ? { title: link.title, url: link.url } : { title: link.title, message: `${link.title}\n${link.url}` }
    ).catch(() => notify('Sharing unavailable', 'This device could not open the share menu.'))
  }

  const refresh = async () => {
    if (refreshing) return
    setRefreshing(true)
    try {
      const metadata = await fetchLinkMetadata(link.url)
      applyUpdate({
        title: metadata.title || link.title,
        description: metadata.description || link.description,
        imageUrl: metadata.imageUrl ?? link.imageUrl,
        siteName: metadata.siteName ?? link.siteName,
        faviconUrl: metadata.faviconUrl ?? link.faviconUrl,
      })
      notify('Link refreshed', 'Title, description and image are up to date.')
    } catch {
      notify('Could not refresh', `${source.name} did not share its details. Your saved link is unchanged.`)
    } finally {
      setRefreshing(false)
    }
  }

  const remove = async () => {
    const confirmed = await confirm({
      title: 'Delete this save?',
      message: 'This cannot be undone.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!confirmed) return
    deleteCustomImage(link.customImage)
    onDeleted()
    deleteLink(link.id).catch((error) => console.warn('[LinkDetail] Delete failed:', error))
  }

  const chooseImage = async () => {
    try {
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
        base64: Platform.OS === 'web',
      })
      const asset = picked.assets?.[0]
      if (picked.canceled || !asset) return
      const stored =
        Platform.OS === 'web'
          ? `data:${asset.mimeType ?? 'image/jpeg'};base64,${asset.base64}`
          : storeCustomImage(link.id, asset.uri)
      deleteCustomImage(link.customImage)
      updateLink(link.id, { customImage: stored })
    } catch (error) {
      console.warn('[LinkDetail] Image pick failed:', error)
      notify('Could not use that photo', 'Pick another one and try again.')
    }
  }

  const restoreOriginalImage = async () => {
    deleteCustomImage(link.customImage)
    updateLink(link.id, { customImage: null })
    if (link.imageUrl) return
    try {
      const metadata = await fetchLinkMetadata(link.url)
      if (metadata.imageUrl) return applyUpdate({ imageUrl: metadata.imageUrl })
    } catch {
      // Falls through to the message below.
    }
    notify('No original image', `${source.name} does not provide an image for this link.`)
  }

  const submitTag = () => {
    const tags = (newTag ?? '').split(',').map((tag) => tag.trim().replace(/^#/, '')).filter(Boolean)
    setNewTag(null)
    if (tags.length > 0) {
      addTagsToLink(link.id, tags).catch((error) => console.warn('[LinkDetail] Tag sync failed:', error))
    }
  }

  const actions = [
    { icon: 'share-outline' as const, label: 'Share', onPress: share },
    { icon: 'folder-outline' as const, label: 'Move', onPress: () => setSheet('move') },
    { icon: 'refresh-outline' as const, label: refreshing ? 'Wait…' : 'Refresh', onPress: () => void refresh() },
    { icon: 'trash-outline' as const, label: 'Delete', onPress: () => void remove(), danger: true },
  ]

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
      >
        <Pressable
          onPress={() => void openLink(link.url)}
          accessibilityRole="imagebutton"
          accessibilityLabel={`Open ${link.title}`}
        >
          <LinkImage link={link} style={styles.hero} playSize={72} letterSize={88} />
        </Pressable>
        <Pressable
          onPress={() => setSheet('image')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Change image"
          style={({ pressed }) => [styles.imageButton, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="image-outline" size={18} color={thannuColors.ink} />
          <Text style={styles.imageButtonText} allowFontScaling={false}>Change image</Text>
        </Pressable>

        <View style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.text }]}>
          <View style={styles.row}>
            <SourceIcon link={link} size={22} />
            <Text variant="label" style={styles.flex} numberOfLines={1}>{source.name}</Text>
          </View>

          <View style={styles.titleRow}>
            <Text style={styles.title} accessibilityRole="header">{link.title}</Text>
            <Pressable
              onPress={() => setSheet('edit')}
              hitSlop={10}
              style={styles.editButton}
              accessibilityRole="button"
              accessibilityLabel="Edit title and description"
            >
              <Ionicons name="pencil" size={20} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.row}>
            <Pressable
              onPress={() => setSheet('move')}
              accessibilityRole="button"
              accessibilityLabel={`In ${collection?.name ?? 'Unsorted'}. Move`}
              hitSlop={8}
              style={[styles.collectionChip, { borderColor: colors.text, backgroundColor: colors.surface }]}
            >
              <View style={[styles.dot, { backgroundColor: collection?.color ?? thannuColors.grey, borderColor: colors.text }]} />
              <Text style={styles.chipText} numberOfLines={1}>{collection?.name ?? 'Unsorted'}</Text>
            </Pressable>
            <Text variant="caption">
              {new Date(link.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}
            </Text>
          </View>

          <Sticker
            color={thannuColors.sun}
            onPress={() => void openLink(link.url)}
            accessibilityLabel="Open link"
            style={styles.open}
            faceStyle={styles.openFace}
          >
            <View style={styles.flex}>
              <Text style={styles.openTitle}>Open link</Text>
              <Text style={styles.openUrl} numberOfLines={1}>{link.url.replace(/^https?:\/\/(www\.)?/, '')}</Text>
            </View>
            <View style={styles.openArrow}>
              <Ionicons name="arrow-forward" size={20} color={thannuColors.white} />
            </View>
          </Sticker>

          <Sticker faceStyle={styles.actions} style={styles.actionsWrap}>
            {actions.map((action, index) => (
              <Pressable
                key={action.icon}
                onPress={action.onPress}
                accessibilityRole="button"
                accessibilityLabel={action.label}
                style={({ pressed }) => [
                  styles.action,
                  index > 0 && { borderLeftWidth: strokeWidth.chip, borderLeftColor: colors.text },
                  pressed && { backgroundColor: colors.border },
                ]}
              >
                <Ionicons name={action.icon} size={21} color={action.danger ? colors.danger : colors.text} />
                <Text
                  style={[styles.actionLabel, action.danger && { color: colors.danger }]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.1}
                >
                  {action.label}
                </Text>
              </Pressable>
            ))}
          </Sticker>

          <Text style={styles.sectionTitle}>Description</Text>
          <Text variant="bodySmall" numberOfLines={expanded || !longDescription ? undefined : 5}>
            {link.description || 'No description.'}
          </Text>
          {longDescription && (
            <Pressable onPress={() => setExpanded(!expanded)} hitSlop={10} accessibilityRole="button">
              <Text style={styles.showMore}>{expanded ? 'Show less' : 'Show more'}</Text>
            </Pressable>
          )}

          <Text style={styles.sectionTitle}>Tags</Text>
          <View style={styles.tags}>
            {link.tags.map((tag) => (
              <Pressable
                key={tag}
                onPress={() =>
                  removeTagFromLink(link.id, tag).catch((error) => console.warn('[LinkDetail] Tag sync failed:', error))
                }
                hitSlop={{ top: 6, bottom: 6 }}
                accessibilityRole="button"
                accessibilityLabel={`Remove tag ${tag}`}
                style={[styles.tag, { backgroundColor: tagColor(tag) }]}
              >
                <Text style={styles.tagText}>#{tag}</Text>
                <Ionicons name="close" size={14} color={thannuColors.ink} />
              </Pressable>
            ))}
            {newTag === null ? (
              <Pressable
                onPress={() => setNewTag('')}
                hitSlop={{ top: 6, bottom: 6 }}
                accessibilityRole="button"
                accessibilityLabel="Add tag"
                style={[styles.tag, styles.addTag, { borderColor: colors.text }]}
              >
                <Ionicons name="add" size={16} color={colors.text} />
                <Text style={[styles.tagText, { color: colors.text }]}>Add tag</Text>
              </Pressable>
            ) : (
              <TextInput
                autoFocus
                value={newTag}
                onChangeText={setNewTag}
                onBlur={submitTag}
                onSubmitEditing={submitTag}
                submitBehavior="submit"
                placeholder="recipes"
                placeholderTextColor={colors.secondary}
                accessibilityLabel="New tag"
                autoCapitalize="none"
                returnKeyType="done"
                style={[styles.tagInput, { color: colors.text, borderColor: colors.text }]}
              />
            )}
          </View>

          <Text style={styles.sectionTitle}>Notes</Text>
          <TextInput
            value={link.notes}
            onChangeText={(notes) => updateLink(link.id, { notes })}
            onBlur={pushLatest}
            multiline
            textAlignVertical="top"
            placeholder="Why did you save this?"
            placeholderTextColor={isDark ? colors.secondary : '#75705F'}
            accessibilityLabel="Notes"
            style={[
              styles.notes,
              {
                color: colors.text,
                borderColor: colors.text,
                backgroundColor: isDark ? colors.surface : thannuColors.cream,
              },
            ]}
          />
        </View>
      </ScrollView>

      <LinkEditModal
        visible={sheet === 'edit'}
        link={link}
        onClose={() => setSheet(null)}
        onSave={(values) => {
          setSheet(null)
          applyUpdate(values)
        }}
      />
      <CollectionPickerModal
        visible={sheet === 'move'}
        currentCollectionId={link.collectionId}
        onClose={() => setSheet(null)}
        onSelect={(target) => {
          setSheet(null)
          moveLink(link.id, target.id).catch((error) => console.warn('[LinkDetail] Move sync failed:', error))
        }}
      />
      <ActionSheet
        visible={sheet === 'image'}
        title="Change image"
        onClose={() => setSheet(null)}
        actions={[
          { icon: 'images-outline', label: 'Choose from photos', onPress: () => void chooseImage() },
          {
            icon: 'link-outline',
            label: 'Use original image',
            detail: `The one from ${source.name}`,
            selected: !link.customImage,
            onPress: () => void restoreOriginalImage(),
          },
        ]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  hero: { height: 340, width: '100%' },
  imageButton: {
    position: 'absolute',
    top: 268,
    right: 20,
    height: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    borderRadius: thannuRadius.sm,
    borderWidth: strokeWidth.chip,
    borderColor: thannuColors.ink,
    backgroundColor: thannuColors.white,
  },
  imageButtonText: { fontSize: 12, fontWeight: '600', color: thannuColors.ink },
  sheet: {
    marginTop: -24,
    marginHorizontal: -strokeWidth.card,
    borderWidth: strokeWidth.card,
    borderBottomWidth: 0,
    borderTopLeftRadius: thannuRadius.lg,
    borderTopRightRadius: thannuRadius.lg,
    paddingHorizontal: 20 + strokeWidth.card,
    paddingTop: 20,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 12, marginBottom: 14 },
  title: { flex: 1, fontSize: 22, lineHeight: 29, fontWeight: '700' },
  editButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  collectionChip: {
    maxWidth: '65%',
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 10,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.sm,
  },
  dot: { width: 13, height: 13, borderWidth: 1.5, borderRadius: 4 },
  chipText: { fontSize: 13, lineHeight: 18, fontWeight: '600', flexShrink: 1 },
  open: { marginTop: 22 },
  openFace: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingVertical: 10 },
  openTitle: { fontSize: 17, lineHeight: 23, fontWeight: '700', color: thannuColors.ink },
  openUrl: { fontSize: 12, lineHeight: 17, color: '#4D3F1C' },
  openArrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: thannuColors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionsWrap: { marginTop: 14 },
  actions: { flexDirection: 'row', overflow: 'hidden' },
  action: { flex: 1, height: 66, alignItems: 'center', justifyContent: 'center', gap: 3 },
  actionLabel: { fontSize: 11.5, lineHeight: 16, fontWeight: '600' },
  sectionTitle: { fontSize: 15, lineHeight: 21, fontWeight: '700', marginTop: 26, marginBottom: 8 },
  showMore: { fontSize: 14, fontWeight: '600', textDecorationLine: 'underline', marginTop: 4 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: {
    minHeight: 34,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    borderRadius: thannuRadius.sm,
  },
  tagText: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: thannuColors.ink },
  addTag: { borderWidth: strokeWidth.chip, borderStyle: 'dashed' },
  tagInput: {
    minWidth: 120,
    height: 36,
    paddingHorizontal: 11,
    paddingVertical: 0,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.sm,
    fontSize: 14,
    fontFamily: soraFont.regular,
  },
  notes: {
    minHeight: 110,
    padding: 14,
    paddingTop: 14,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.md,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: soraFont.regular,
  },
})
