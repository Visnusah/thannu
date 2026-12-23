import { Ionicons } from '@expo/vector-icons'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { useState } from 'react'
import { Pressable, Share, StyleSheet, View } from 'react-native'

import {
  ActionSheet,
  AddLinkModal,
  CollectionTile,
  CreateCollectionModal,
  LinkCard,
  Screen,
  ScreenHeader,
  type SheetAction,
} from '@/components'
import { ScreenErrorBoundary } from '@/components/error'
import { IconButton, Text } from '@/components/ui'
import { useColors, useResponsive, useSaveLink, useLibraryActions } from '@/hooks'
import {
  confirm,
  gridGap,
  MaxContentWidth,
  notify,
  screenPaddingH,
  spacing,
  strokeWidth,
  thannuColors,
  thannuRadius,
} from '@/lib'
import { orderLinks } from '@/lib/collections'
import { parseLinkInput } from '@/lib/incomingShare'
import {
  useCollectionsStore,
  useLinksStore,
  type CollectionInput,
  type LinkRecord,
} from '@/stores'

type OpenSheet = 'actions' | 'addLink' | 'edit' | 'newSub' | null

function CollectionScreenContent() {
  const router = useRouter()
  const { id } = useLocalSearchParams<{ id: string }>()
  const colors = useColors()
  const { width, size } = useResponsive()
  const collections = useCollectionsStore((state) => state.collections)
  const addCollection = useCollectionsStore((state) => state.addCollection)
  const updateCollection = useCollectionsStore((state) => state.updateCollection)
  const allLinks = useLinksStore((state) => state.links)
  const { deleteCollection, pushCollection } = useLibraryActions()
  const saveLink = useSaveLink()

  const [sheet, setSheet] = useState<OpenSheet>(null)
  // null = not selecting
  const [selectedIds, setSelectedIds] = useState<string[] | null>(null)

  const collection = collections.find((item) => item.id === id)
  const title = collection?.name ?? 'Collection'
  const links = orderLinks(allLinks.filter((link) => link.collectionId === id))
  const pinned = links.filter((link) => link.isPinned)
  const saves = links.filter((link) => !link.isPinned)
  const subCollections = collections.filter((item) => item.parentId === id)

  const contentWidth = Math.min(width, MaxContentWidth) - screenPaddingH[size] * 2
  const columns = Math.max(2, Math.floor(contentWidth / 220))
  const cardWidth = Math.floor((contentWidth - gridGap * (columns - 1)) / columns)

  const openLink = (link: LinkRecord) =>
    router.push({ pathname: '/save/[id]', params: { id: link.id, from: id } })

  const shareLinks = (items: LinkRecord[]) => {
    if (items.length === 0) {
      notify('Nothing to share', 'Add a link to this collection first.')
      return
    }
    const message = [title, ...items.map((item) => `${item.title}\n${item.url}`)].join('\n\n')
    Share.share({ title, message }).catch(() =>
      notify('Sharing unavailable', 'This device could not open the share menu.')
    )
  }

  const addLink = (text: string) => {
    const url = parseLinkInput(text)
    if (!url) {
      notify('Not a link', 'Paste an address like https://example.com.')
      return
    }
    setSheet(null)
    if (saveLink({ url, collectionId: id }).duplicate) {
      notify('Already saved', `This link was in your library. It is now in ${title}.`)
    }
  }

  const syncCollection = (collectionId: string) => {
    const latest = useCollectionsStore.getState().collections.find((item) => item.id === collectionId)
    if (!latest) return
    pushCollection(latest).catch((error) => console.warn('[Collection] Sync failed:', error))
  }

  const removeCollection = async () => {
    if (!collection) return
    const confirmed = await confirm({
      title: `Delete ${collection.name}?`,
      message: 'Its links move to Unsorted.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!confirmed) return
    router.back()
    deleteCollection(collection.id).catch((error) => console.warn('[Collection] Delete failed:', error))
  }

  const actions: SheetAction[] = [
    { icon: 'add-circle-outline', label: 'Add link', onPress: () => setSheet('addLink') },
    { icon: 'checkbox-outline', label: 'Select links', onPress: () => setSelectedIds([]) },
    { icon: 'share-outline', label: 'Share collection', onPress: () => shareLinks(links) },
  ]
  if (collection && !collection.isSystem) {
    actions.push(
      { icon: 'folder-open-outline', label: 'New sub-collection', onPress: () => setSheet('newSub') },
      { icon: 'pencil', label: 'Edit collection', onPress: () => setSheet('edit') },
      { icon: 'trash-outline', label: 'Delete collection', destructive: true, onPress: () => void removeCollection() }
    )
  }

  const renderGrid = (items: LinkRecord[]) => (
    <View style={styles.grid}>
      {items.map((link) => (
        <LinkCard
          key={link.id}
          link={link}
          style={{ width: cardWidth }}
          selected={selectedIds?.includes(link.id)}
          onLongPress={() => setSelectedIds((current) => current ?? [link.id])}
          onPress={() => {
            if (!selectedIds) return openLink(link)
            setSelectedIds(
              selectedIds.includes(link.id)
                ? selectedIds.filter((item) => item !== link.id)
                : [...selectedIds, link.id]
            )
          }}
        />
      ))}
    </View>
  )

  return (
    <Screen scroll>
      {selectedIds ? (
        <ScreenHeader
          title={`${selectedIds.length} selected`}
          subtitle={title}
          rightCount={2}
          right={
            <>
              <IconButton
                icon="share-outline"
                color={thannuColors.sun}
                accessibilityLabel="Share selected links"
                onPress={() => shareLinks(links.filter((link) => selectedIds.includes(link.id)))}
              />
              <IconButton icon="close" accessibilityLabel="Stop selecting" onPress={() => setSelectedIds(null)} />
            </>
          }
        />
      ) : (
        <ScreenHeader
          title={title}
          subtitle={`${links.length} ${links.length === 1 ? 'save' : 'saves'} · ${subCollections.length} sub-${
            subCollections.length === 1 ? 'collection' : 'collections'
          }`}
          rightCount={2}
          right={
            <>
              <IconButton
                icon="albums-outline"
                color={thannuColors.sun}
                accessibilityLabel="Swipe through links"
                onPress={() =>
                  links[0] ? openLink(links[0]) : notify('Nothing to swipe yet', 'Add a link to this collection first.')
                }
              />
              <IconButton
                icon="ellipsis-horizontal"
                accessibilityLabel="Collection options"
                onPress={() => setSheet('actions')}
              />
            </>
          }
        />
      )}

      {subCollections.length > 0 && (
        <View style={styles.subCollections}>
          {subCollections.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => router.push({ pathname: '/collection/[id]', params: { id: item.id } })}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.subCollection,
                { borderColor: colors.text, backgroundColor: pressed ? colors.border : colors.surface },
              ]}
            >
              <CollectionTile color={item.color} icon={item.icon} size={28} />
              <Text style={styles.subCollectionName}>{item.name}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {pinned.length > 0 && (
        <>
          <Text style={styles.section} accessibilityRole="header">PINNED ({pinned.length})</Text>
          {renderGrid(pinned)}
        </>
      )}
      {(saves.length > 0 || links.length === 0) && (
        <Text style={styles.section} accessibilityRole="header">SAVES ({saves.length})</Text>
      )}
      {renderGrid(saves)}

      {links.length === 0 && (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No links here yet</Text>
          <Pressable
            onPress={() => setSheet('addLink')}
            hitSlop={8}
            style={styles.emptyAction}
            accessibilityRole="button"
          >
            <Ionicons name="add-circle-outline" size={20} color={colors.text} />
            <Text style={styles.emptyLink}>Add a link</Text>
          </Pressable>
        </View>
      )}

      <ActionSheet
        visible={sheet === 'actions'}
        title={title}
        actions={actions}
        onClose={() => setSheet(null)}
      />
      <AddLinkModal
        visible={sheet === 'addLink'}
        collectionName={title}
        onClose={() => setSheet(null)}
        onAdd={addLink}
      />
      <CreateCollectionModal
        visible={sheet === 'newSub'}
        parentId={id}
        title="New sub-collection"
        onClose={() => setSheet(null)}
        onSubmit={(values: CollectionInput) => {
          setSheet(null)
          syncCollection(addCollection(values).id)
        }}
      />
      <CreateCollectionModal
        visible={sheet === 'edit'}
        initial={collection}
        onClose={() => setSheet(null)}
        onSubmit={(values: CollectionInput) => {
          setSheet(null)
          updateCollection(id, values)
          syncCollection(id)
        }}
      />
    </Screen>
  )
}

export default function CollectionScreen() {
  return (
    <ScreenErrorBoundary screenName="CollectionDetail">
      <CollectionScreenContent />
    </ScreenErrorBoundary>
  )
}

const styles = StyleSheet.create({
  section: { fontSize: 14, lineHeight: 20, fontWeight: '600', marginBottom: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: gridGap, rowGap: 16, marginBottom: 28 },
  subCollections: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.lg },
  subCollection: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingLeft: 7,
    paddingRight: 12,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.sm,
  },
  subCollectionName: { fontSize: 14, fontWeight: '600' },
  empty: { alignItems: 'center', paddingVertical: spacing.xl, gap: spacing.sm },
  emptyTitle: { fontSize: 18, fontWeight: '700' },
  emptyAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 },
  emptyLink: { fontWeight: '600', textDecorationLine: 'underline' },
})
