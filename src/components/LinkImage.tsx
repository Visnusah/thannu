import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { useState } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'

import { Text } from '@/components/ui'
import { thannuColors } from '@/lib'
import { resolveCustomImage } from '@/lib/files'
import { getSource } from '@/lib/source'
import type { LinkRecord } from '@/stores'

type LinkImageProps = {
  link: Pick<LinkRecord, 'title' | 'url' | 'domain' | 'siteName' | 'imageUrl' | 'customImage'>
  style?: StyleProp<ViewStyle>
  /** Diameter of the play button on videos; 0 hides it */
  playSize?: number
  letterSize?: number
}

/**
 * Cover of a saved link: the user's own picture, else the page's image, else a
 * yellow tile with the first letter of the title.
 */
export function LinkImage({ link, style, playSize = 50, letterSize = 32 }: LinkImageProps) {
  const uri = resolveCustomImage(link.customImage) ?? link.imageUrl
  // Social networks expire their image URLs, so a failed load must fall back to
  // the letter tile instead of leaving an empty box.
  const [failedUri, setFailedUri] = useState<string | null>(null)
  const showImage = Boolean(uri) && uri !== failedUri

  return (
    <View style={[styles.root, showImage && styles.loading, style]}>
      {showImage ? (
        <Image
          source={{ uri: uri as string }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="disk"
          transition={150}
          accessibilityIgnoresInvertColors
          onError={() => setFailedUri(uri)}
        />
      ) : (
        <Text
          allowFontScaling={false}
          style={{ fontSize: letterSize, lineHeight: letterSize * 1.25, fontWeight: '700', color: thannuColors.ink }}
        >
          {(link.title || link.domain || '?').trim().charAt(0).toUpperCase()}
        </Text>
      )}
      {showImage && playSize > 0 && getSource(link).isVideo && (
        <View style={[styles.play, { width: playSize, height: playSize, borderRadius: playSize / 2 }]}>
          <Ionicons name="play" size={playSize * 0.45} color="#fff" style={{ marginLeft: playSize * 0.06 }} />
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: thannuColors.sun,
  },
  loading: { backgroundColor: '#D8D8D8' },
  play: { alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
})
