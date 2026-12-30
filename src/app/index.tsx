import { Ionicons } from '@expo/vector-icons'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Keyboard, Pressable, Share, StyleSheet, TextInput, View } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'

import {
  ActionSheet,
  CollectionCard,
  CreateCollectionModal,
  SaveLinkSheet,
  Screen,
} from '@/components'
import { ScreenErrorBoundary } from '@/components/error'
import { IconButton, Sticker, Text } from '@/components/ui'
import { syncNow, useAuth, useColors, useIsDark, useResponsive, useLibraryActions } from '@/hooks'
import {
  confirm,
  gridGap,
  MaxContentWidth,
  notify,
  screenPaddingH,
  soraFont,
  strokeWidth,
  thannuColors,
  thannuRadius,
} from '@/lib'
import { arrangeCollections, SORT_LABELS, type CollectionWithCounts } from '@/lib/collections'
import { parseLinkInput } from '@/lib/incomingShare'
import {
  useCollectionsStore,
  useLinksStore,
  useSettingsStore,
  useSyncStore,
  useUnsyncedCount,
  type CollectionInput,
  type CollectionSort,
} from '@/stores'

const SORT_ICONS = {
  oldest: 'time-outline',
  newest: 'calendar-outline',
  name: 'text-outline',
  saves: 'layers-outline',
  priority: 'flag-outline',
} as const

function HomeScreenContent() {
  const router = useRouter()
  const colors = useColors()
  const isDark = useIsDark()
  const { width, size, isSmall } = useResponsive()
  const collections = useCollectionsStore((state) => state.collections)
  const addCollection = useCollectionsStore((state) => state.addCollection)
  const updateCollection = useCollectionsStore((state) => state.updateCollection)
  const links = useLinksStore((state) => state.links)
  const hapticsEnabled = useSettingsStore((state) => state.hapticsEnabled)
  const sort = useSettingsStore((state) => state.collectionSort)
  const setSort = useSettingsStore((state) => state.setCollectionSort)
  const { pushCollection, deleteCollection } = useLibraryActions()
  const { user } = useAuth()
  const unsynced = useUnsyncedCount()
  const syncing = useSyncStore((state) => state.syncing)
  // Only when uploading failed: a change that is on its way needs no attention.
  const syncFailed = useSyncStore((state) => state.error !== null) && unsynced > 0

  const [input, setInput] = useState('')
  const [inputError, setInputError] = useState<string | null>(null)
  const [urlToSave, setUrlToSave] = useState<string | null>(null)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [sortOpen, setSortOpen] = useState(false)
  const [editing, setEditing] = useState<CollectionWithCounts | 'new' | null>(null)

  const newCount = links.filter((link) => link.reviewedAt === null).length
  const cards = arrangeCollections(collections, links, sort).filter((item) => !item.parentId)

  // The app is one centred column on wide screens, with as many cards per row
  // as fit; phones always get two.
  const contentWidth = Math.min(width, MaxContentWidth) - screenPaddingH[size] * 2
  const columns = Math.max(2, Math.floor(contentWidth / 220))
  const cardWidth = Math.floor((contentWidth - gridGap * (columns - 1)) / columns)

  const askWhereToSave = (text: string) => {
    const url = parseLinkInput(text)
    if (!url) {
      setInputError(text.trim() ? 'That does not look like a link.' : 'Copy a link first, then paste it here.')
      return
    }
    Keyboard.dismiss()
    setInputError(null)
    setUrlToSave(url)
  }

  const pasteLink = async () => {
    const text = await Clipboard.getStringAsync()
    if (hapticsEnabled) void Haptics.selectionAsync()
    setInput(text)
    askWhereToSave(text)
  }

  const saveCollection = (values: CollectionInput) => {
    let saved
    if (editing === 'new' || !editing) {
      saved = addCollection(values)
    } else {
      updateCollection(editing.id, values)
      saved = useCollectionsStore.getState().collections.find((item) => item.id === editing.id)
    }
    if (hapticsEnabled) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    setEditing(null)
    if (saved) {
      pushCollection(saved).catch((error) => console.warn('[Home] Collection sync failed:', error))
    }
  }

  const shareCollection = (collection: CollectionWithCounts) => {
    setActiveId(null)
    const items = links.filter((link) => link.collectionId === collection.id)
    if (items.length === 0) {
      notify('Nothing to share', 'Add a link to this collection first.')
      return
    }
    const message = [collection.name, ...items.map((item) => `${item.title}\n${item.url}`)].join('\n\n')
    Share.share({ title: collection.name, message }).catch(() =>
      notify('Sharing unavailable', 'This device could not open the share menu.')
    )
  }

  const removeCollection = async (collection: CollectionWithCounts) => {
    setActiveId(null)
    const confirmed = await confirm({
      title: `Delete ${collection.name}?`,
      message: 'Its links move to Unsorted.',
      confirmLabel: 'Delete',
      destructive: true,
    })
    if (!confirmed) return
    deleteCollection(collection.id).catch((error) => console.warn('[Home] Delete failed:', error))
  }

  return (
    <View style={styles.root}>
      <Screen scroll>
        <View style={styles.header}>
          <IconButton icon="settings-outline" accessibilityLabel="Settings" onPress={() => router.push('/settings')} />
          <View style={styles.headerRight}>
            <IconButton icon="folder-add" accessibilityLabel="New collection" onPress={() => setEditing('new')} />
            <IconButton icon="search" accessibilityLabel="Search saves" onPress={() => router.push('/search')} />
          </View>
        </View>

        <Text
          style={[styles.hero, isSmall && styles.heroSmall]}
          maxFontSizeMultiplier={1.1}
          accessibilityRole="header"
        >
          Save now.{'\n'}Find anytime.
        </Text>

        <View style={styles.quickSave}>
          <Sticker style={styles.field} faceStyle={styles.fieldFace}>
            <Text style={styles.hash} allowFontScaling={false}>#</Text>
            <TextInput
              value={input}
              onChangeText={(text) => {
                setInput(text)
                setInputError(null)
              }}
              onSubmitEditing={() => askWhereToSave(input)}
              placeholder="Paste link to quick save"
              placeholderTextColor={isDark ? colors.secondary : '#767676'}
              accessibilityLabel="Link to save"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              returnKeyType="done"
              maxFontSizeMultiplier={1.2}
              style={[styles.input, { color: colors.text }]}
            />
            <Pressable
              onPress={pasteLink}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel="Paste from clipboard"
            >
              <Ionicons name="copy-outline" size={21} color={colors.text} />
            </Pressable>
          </Sticker>
          <Sticker
            color={thannuColors.sun}
            onPress={() => (input.trim() ? askWhereToSave(input) : void pasteLink())}
            accessibilityLabel="Save link"
            faceStyle={styles.addFace}
          >
            <Ionicons name="add" size={34} color={thannuColors.ink} />
          </Sticker>
        </View>
        {inputError && (
          <Text variant="caption" color="danger" style={styles.inputError} accessibilityRole="alert">
            {inputError}
          </Text>
        )}

        {newCount > 0 && (
          <Animated.View entering={FadeInDown.duration(300)}>
            <Sticker
              color={isDark ? '#0F3D30' : thannuColors.mintSoft}
              radius={16}
              offset={3}
              borderWidth={2}
              onPress={() => router.push('/review')}
              accessibilityLabel={`${newCount} new saves waiting. Review now`}
              style={styles.banner}
              faceStyle={styles.bannerFace}
            >
              <View style={[styles.bell, { borderColor: colors.text }]}>
                <Ionicons name="notifications-outline" size={26} color={thannuColors.ink} />
              </View>
              <View style={styles.bannerText}>
                <Text style={styles.bannerTitle}>
                  {newCount} new {newCount === 1 ? 'save' : 'saves'} waiting
                </Text>
                <Text variant="caption">Review now</Text>
              </View>
              <Ionicons name="chevron-forward" size={26} color={colors.text} />
            </Sticker>
          </Animated.View>
        )}

        {syncFailed && (
          <Pressable
            onPress={() => {
              if (user) syncNow(user.uid).catch((error) => console.warn('[Home] Sync failed:', error))
            }}
            disabled={syncing}
            accessibilityRole="button"
            accessibilityLabel={`${unsynced} ${unsynced === 1 ? 'change' : 'changes'} not backed up. Try again`}
            accessibilityState={{ busy: syncing }}
            style={({ pressed }) => [styles.syncRow, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name="cloud-offline-outline" size={20} color={colors.danger} />
            <Text variant="label" style={styles.syncText}>
              {unsynced} {unsynced === 1 ? 'change' : 'changes'} not backed up
            </Text>
            <Text variant="label" style={styles.syncAction}>{syncing ? 'Trying…' : 'Try again'}</Text>
          </Pressable>
        )}

        <View style={styles.sectionRow}>
          <Text style={styles.sectionTitle} accessibilityRole="header">My Collections</Text>
          <Pressable
            onPress={() => setSortOpen(true)}
            hitSlop={10}
            style={styles.sort}
            accessibilityRole="button"
            accessibilityLabel={`Sort collections, currently ${SORT_LABELS[sort]}`}
          >
            <Text variant="label" color="secondary">{SORT_LABELS[sort]}</Text>
            <Ionicons name="chevron-down" size={16} color={colors.secondary} />
          </Pressable>
        </View>

        {activeId && (
          <Animated.View entering={FadeIn.duration(150)} style={styles.scrim}>
            <Pressable
              style={styles.root}
              onPress={() => setActiveId(null)}
              accessibilityRole="button"
              accessibilityLabel="Close quick actions"
            />
          </Animated.View>
        )}
        <View style={[styles.grid, activeId !== null && styles.gridRaised]}>
          {cards.map((item, index) => (
            <CollectionCard
              key={item.id}
              collection={item}
              width={cardWidth}
              buttonsSide={index % columns < columns / 2 ? 'right' : 'left'}
              active={activeId === item.id}
              dimmed={activeId !== null && activeId !== item.id}
              onPress={() =>
                activeId ? setActiveId(null) : router.push({ pathname: '/collection/[id]', params: { id: item.id } })
              }
              onLongPress={() => {
                if (hapticsEnabled) void Haptics.impactAsync()
                setActiveId(item.id)
              }}
              onEdit={() => {
                setActiveId(null)
                setEditing(item)
              }}
              onShare={() => shareCollection(item)}
              onDelete={() => void removeCollection(item)}
            />
          ))}
        </View>
      </Screen>

      <SaveLinkSheet url={urlToSave} onClose={() => setUrlToSave(null)} onSaved={() => setInput('')} />
      <CreateCollectionModal
        visible={editing !== null}
        initial={editing === 'new' || !editing ? undefined : editing}
        onClose={() => setEditing(null)}
        onSubmit={saveCollection}
      />
      <ActionSheet
        visible={sortOpen}
        title="Sort collections"
        onClose={() => setSortOpen(false)}
        actions={(Object.keys(SORT_LABELS) as CollectionSort[]).map((value) => ({
          icon: SORT_ICONS[value],
          label: SORT_LABELS[value],
          selected: value === sort,
          onPress: () => setSort(value),
        }))}
      />
    </View>
  )
}

export default function HomeScreen() {
  return (
    <ScreenErrorBoundary screenName="Home">
      <HomeScreenContent />
    </ScreenErrorBoundary>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 34 },
  headerRight: { flexDirection: 'row', gap: 6 },
  hero: { fontSize: 38, lineHeight: 47, fontWeight: '700', letterSpacing: -0.6, marginBottom: 22 },
  heroSmall: { fontSize: 33, lineHeight: 41 },
  quickSave: { flexDirection: 'row', gap: 5 },
  field: { flex: 1 },
  fieldFace: { height: 68, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 10 },
  hash: { fontSize: 21, lineHeight: 28, fontWeight: '700' },
  input: { flex: 1, height: '100%', minWidth: 0, fontSize: 14, fontFamily: soraFont.regular },
  addFace: { width: 68, height: 68, alignItems: 'center', justifyContent: 'center' },
  inputError: { marginTop: 6 },
  banner: { marginTop: 14 },
  bannerFace: { height: 84, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 18 },
  bell: {
    width: 50,
    height: 50,
    borderRadius: thannuRadius.sm,
    borderWidth: strokeWidth.chip,
    backgroundColor: thannuColors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerText: { flex: 1 },
  bannerTitle: { fontSize: 16, lineHeight: 22, fontWeight: '700' },
  syncRow: { minHeight: 44, marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  syncText: { flex: 1 },
  syncAction: { fontWeight: '700', textDecorationLine: 'underline' },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 26,
    marginBottom: 14,
  },
  sectionTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700' },
  sort: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  scrim: {
    position: 'absolute',
    top: -3000,
    bottom: -3000,
    left: -3000,
    right: -3000,
    backgroundColor: 'rgba(0,0,0,0.55)',
    zIndex: 5,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: gridGap, rowGap: 28 },
  gridRaised: { zIndex: 6 },
})
