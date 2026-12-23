import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { LinearGradient } from 'expo-linear-gradient'
import { useState } from 'react'
import { StyleSheet } from 'react-native'

import { Text } from '@/components/ui'
import { thannuColors } from '@/lib'
import { getSource } from '@/lib/source'
import type { LinkRecord } from '@/stores'

/**
 * Small badge of the place a link was saved from: the platform's logo when we
 * know it, otherwise the site's own icon, otherwise its first letter.
 */
export function SourceIcon({
  link,
  size = 18,
}: {
  link: Pick<LinkRecord, 'url' | 'domain' | 'siteName' | 'faviconUrl'>
  size?: number
}) {
  const source = getSource(link)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const box = { width: size, height: size, borderRadius: size * 0.25 }

  if (source.glyph && source.colors) {
    return (
      <LinearGradient
        colors={source.colors}
        start={{ x: 0, y: 1 }}
        end={{ x: 1, y: 0 }}
        style={[styles.center, box]}
      >
        <Ionicons name={source.glyph} size={size * 0.68} color="#fff" />
      </LinearGradient>
    )
  }
  if (link.faviconUrl && link.faviconUrl !== failedUrl) {
    return (
      <Image
        source={{ uri: link.faviconUrl }}
        style={box}
        contentFit="contain"
        onError={() => setFailedUrl(link.faviconUrl ?? null)}
      />
    )
  }
  return (
    <LinearGradient colors={[thannuColors.ink, thannuColors.ink]} style={[styles.center, box]}>
      <Text allowFontScaling={false} style={{ color: '#fff', fontSize: size * 0.55, lineHeight: size, fontWeight: '700' }}>
        {source.name.charAt(0).toUpperCase()}
      </Text>
    </LinearGradient>
  )
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
})
