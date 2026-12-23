import { Ionicons } from '@expo/vector-icons'
import { useRouter } from 'expo-router'
import { useMemo, useState } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'

import { LinkCard, Screen, ScreenHeader } from '@/components'
import { ScreenErrorBoundary } from '@/components/error'
import { Sticker, Text } from '@/components/ui'
import { useColors, useResponsive } from '@/hooks'
import { gridGap, MaxContentWidth, screenPaddingH, soraFont, spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'
import { getSource } from '@/lib/source'
import { useCollectionsStore, useLinksStore } from '@/stores'

function SearchScreenContent() {
  const router = useRouter()
  const colors = useColors()
  const { width, size } = useResponsive()
  const links = useLinksStore((state) => state.links)
  const collections = useCollectionsStore((state) => state.collections)
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<string | null>(null)

  const tags = useMemo(() => {
    const counts = new Map<string, number>()
    links.forEach((link) => link.tags.forEach((item) => counts.set(item, (counts.get(item) ?? 0) + 1)))
    return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  }, [links])

  const results = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).map((word) => word.replace(/^#/, '')).filter(Boolean)
    if (words.length === 0 && !tag) return []
    const names = new Map(collections.map((item) => [item.id, item.name]))
    return links.filter((link) => {
      if (tag && !link.tags.includes(tag)) return false
      const haystack = [
        link.title, link.description, link.notes, link.url, getSource(link).name,
        names.get(link.collectionId), ...link.tags,
      ].join(' ').toLowerCase()
      return words.every((word) => haystack.includes(word))
    })
  }, [collections, links, query, tag])

  const contentWidth = Math.min(width, MaxContentWidth) - screenPaddingH[size] * 2
  const columns = Math.max(2, Math.floor(contentWidth / 220))
  const cardWidth = Math.floor((contentWidth - gridGap * (columns - 1)) / columns)
  const searching = query.trim() !== '' || tag !== null

  return (
    <Screen scroll>
      <ScreenHeader title="Search" />
      <Sticker faceStyle={styles.field}>
        <Ionicons name="search" size={20} color={colors.text} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Title, note, site or tag"
          placeholderTextColor={colors.secondary}
          accessibilityLabel="Search saves"
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="search"
          style={[styles.input, { color: colors.text }]}
        />
        {query !== '' && (
          <Pressable onPress={() => setQuery('')} hitSlop={12} accessibilityRole="button" accessibilityLabel="Clear search">
            <Ionicons name="close" size={22} color={colors.text} />
          </Pressable>
        )}
      </Sticker>

      {tags.length > 0 && (
        <View style={styles.tags}>
          {tags.map(([name, count]) => {
            const selected = tag === name
            return (
              <Pressable
                key={name}
                onPress={() => setTag(selected ? null : name)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                hitSlop={{ top: 4, bottom: 4 }}
                style={[
                  styles.tag,
                  { borderColor: colors.text, backgroundColor: selected ? thannuColors.sun : colors.surface },
                ]}
              >
                <Text style={[styles.tagText, selected && { color: thannuColors.ink }]}>#{name}</Text>
                <Text variant="caption" style={selected && { color: thannuColors.ink }}>{count}</Text>
              </Pressable>
            )
          })}
        </View>
      )}

      {searching && (
        <Text style={styles.count} accessibilityLiveRegion="polite">
          {results.length === 0 ? 'No saves match.' : `${results.length} ${results.length === 1 ? 'save' : 'saves'}`}
        </Text>
      )}
      <View style={styles.grid}>
        {results.map((link) => (
          <LinkCard
            key={link.id}
            link={link}
            style={{ width: cardWidth }}
            onPress={() => router.push({ pathname: '/save/[id]', params: { id: link.id } })}
          />
        ))}
      </View>
    </Screen>
  )
}

export default function SearchScreen() {
  return (
    <ScreenErrorBoundary screenName="Search">
      <SearchScreenContent />
    </ScreenErrorBoundary>
  )
}

const styles = StyleSheet.create({
  field: { height: 58, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  input: { flex: 1, minWidth: 0, height: '100%', fontSize: 15, fontFamily: soraFont.regular },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: 20 },
  tag: {
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.sm,
  },
  tagText: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
  count: { fontSize: 14, fontWeight: '600', marginTop: 24, marginBottom: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: gridGap, rowGap: 16 },
})
