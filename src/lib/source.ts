import type { Ionicons } from '@expo/vector-icons'

import { getLinkDomain, type LinkRecord } from '@/stores/linksStore'

export type SourceBadge = {
  /** Name shown on cards, e.g. "Instagram" */
  name: string
  /** Glyph and background for platforms we recognise */
  glyph?: keyof typeof Ionicons.glyphMap
  colors?: readonly [string, string, ...string[]]
  /** The page is normally a video, so cards get a play button */
  isVideo: boolean
}

type KnownSource = {
  hosts: string[]
  name: string
  glyph: keyof typeof Ionicons.glyphMap
  colors: readonly [string, string, ...string[]]
  video?: RegExp
}

const KNOWN_SOURCES: KnownSource[] = [
  { hosts: ['instagram.com', 'instagr.am'], name: 'Instagram', glyph: 'logo-instagram', colors: ['#FEDA75', '#FA7E1E', '#D62976', '#962FBF', '#4F5BD5'], video: /\/(reels?|tv)\// },
  { hosts: ['tiktok.com'], name: 'TikTok', glyph: 'logo-tiktok', colors: ['#000000', '#000000'], video: /./ },
  { hosts: ['youtube.com', 'youtu.be'], name: 'YouTube', glyph: 'logo-youtube', colors: ['#FF0000', '#FF0000'], video: /./ },
  { hosts: ['facebook.com', 'fb.watch', 'fb.com'], name: 'Facebook', glyph: 'logo-facebook', colors: ['#1877F2', '#1877F2'], video: /\/(reel|watch|videos|share\/[rv])|fb\.watch/ },
  { hosts: ['x.com', 'twitter.com', 't.co'], name: 'X', glyph: 'logo-x', colors: ['#000000', '#000000'], video: /\/video\// },
  { hosts: ['reddit.com', 'redd.it'], name: 'Reddit', glyph: 'logo-reddit', colors: ['#FF4500', '#FF4500'] },
  { hosts: ['pinterest.com', 'pin.it'], name: 'Pinterest', glyph: 'logo-pinterest', colors: ['#E60023', '#E60023'] },
  { hosts: ['linkedin.com', 'lnkd.in'], name: 'LinkedIn', glyph: 'logo-linkedin', colors: ['#0A66C2', '#0A66C2'] },
  { hosts: ['github.com'], name: 'GitHub', glyph: 'logo-github', colors: ['#24292F', '#24292F'] },
  { hosts: ['vimeo.com'], name: 'Vimeo', glyph: 'logo-vimeo', colors: ['#1AB7EA', '#1AB7EA'], video: /./ },
  { hosts: ['medium.com'], name: 'Medium', glyph: 'logo-medium', colors: ['#000000', '#000000'] },
]

/** Work out where a link was saved from: name, icon and whether it is a video. */
export function getSource(link: Pick<LinkRecord, 'url' | 'domain' | 'siteName'>): SourceBadge {
  const host = getLinkDomain(link.url).toLowerCase()
  const known = KNOWN_SOURCES.find((source) =>
    source.hosts.some((item) => host === item || host.endsWith(`.${item}`))
  )
  if (known) {
    return {
      name: known.name,
      glyph: known.glyph,
      colors: known.colors,
      isVideo: known.video?.test(link.url) ?? false,
    }
  }
  return { name: link.siteName || link.domain || host, isVideo: false }
}
