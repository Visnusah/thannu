import { getLinkDomain, isValidLinkUrl } from '@/stores/linksStore'

export type LinkMetadata = {
  title?: string
  description?: string
  imageUrl?: string | null
  domain?: string
  siteName?: string
  faviconUrl?: string
}

const NAMED_ENTITIES: Record<string, string> = {
  quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', amp: '&',
}

function decodeHtml(value: string): string {
  return value
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => {
      if (body[0] !== '#') return NAMED_ENTITIES[body.toLowerCase()] ?? entity
      const code = /^#x/i.test(body) ? parseInt(body.slice(2), 16) : parseInt(body.slice(1), 10)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : entity
    })
    .replace(/\s+/g, ' ')
    .trim()
}

function readMetaTag(html: string, key: string): string | undefined {
  const escaped = key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=(["'])(.*?)\\1`, 'is'),
    new RegExp(`<meta[^>]+content=(["'])((?:(?!\\1)[^>])*)\\1[^>]+(?:property|name)=["']${escaped}["']`, 'i'),
  ]

  for (const pattern of patterns) {
    const match = html.match(pattern)
    if (match?.[2]) return decodeHtml(match[2])
  }

  return undefined
}

function readTitle(html: string): string | undefined {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)
  return match?.[1] ? decodeHtml(match[1]) : undefined
}

function resolveUrl(value: string | undefined, base: string): string | undefined {
  if (!value) return undefined
  try {
    const resolved = new URL(value, base).toString().replace(/^http:/, 'https:')
    return resolved.startsWith('https:') ? resolved : undefined
  } catch {
    return undefined
  }
}

function readFavicon(html: string, base: string): string {
  const tags = html.match(/<link\b[^>]*>/gi) ?? []
  const icons = tags.filter((tag) => /rel=["'][^"']*icon[^"']*["']/i.test(tag) && !/mask-icon/i.test(tag))
  // Touch icons are large bitmaps; prefer them, and skip SVG because native
  // image views cannot always draw it.
  const best =
    icons.find((tag) => /apple-touch-icon/i.test(tag)) ??
    icons.find((tag) => !/\.svg|svg\+xml/i.test(tag))
  const href = best?.match(/href=(["'])(.*?)\1/i)?.[2]
  return resolveUrl(href && decodeHtml(href), base) ?? new URL('/favicon.ico', base).toString()
}

/** Read title, description, image, site name and icon out of a page. */
export function parseMetadata(html: string, url: string): LinkMetadata {
  let title = readMetaTag(html, 'og:title') || readMetaTag(html, 'twitter:title') || readTitle(html)
  let description =
    readMetaTag(html, 'og:description') ||
    readMetaTag(html, 'twitter:description') ||
    readMetaTag(html, 'description')

  // Instagram puts the whole caption in the title: `Name on Instagram: "caption"`.
  const social = title?.match(/^(.{1,80}? on Instagram): ["\u201c]?([\s\S]*?)["\u201d]?$/)
  if (social) {
    title = social[1]
    description = social[2] || description
  }

  return {
    title,
    description,
    imageUrl: resolveUrl(readMetaTag(html, 'og:image') || readMetaTag(html, 'twitter:image'), url) ?? null,
    domain: getLinkDomain(url),
    siteName: readMetaTag(html, 'og:site_name') || readMetaTag(html, 'application-name'),
    faviconUrl: readFavicon(html, url),
  }
}

// Public oEmbed endpoints answer with clean titles and thumbnails where the
// page itself is rendered by JavaScript.
const OEMBED_ENDPOINTS: { pattern: RegExp; endpoint: string }[] = [
  { pattern: /(^|\.)(youtube\.com|youtu\.be)$/, endpoint: 'https://www.youtube.com/oembed?format=json&url=' },
  { pattern: /(^|\.)tiktok\.com$/, endpoint: 'https://www.tiktok.com/oembed?url=' },
  { pattern: /(^|\.)vimeo\.com$/, endpoint: 'https://vimeo.com/api/oembed.json?url=' },
]

async function fetchWithTimeout(url: string, accept: string): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(url, { headers: { Accept: accept }, signal: controller.signal })
    if (!response.ok) throw new Error(`Metadata request failed with ${response.status}`)
    return response
  } finally {
    clearTimeout(timeout)
  }
}

async function fetchOembed(url: string): Promise<LinkMetadata | null> {
  const host = getLinkDomain(url)
  const match = OEMBED_ENDPOINTS.find((item) => item.pattern.test(host))
  if (!match) return null
  const response = await fetchWithTimeout(match.endpoint + encodeURIComponent(url), 'application/json')
  const data = (await response.json()) as {
    title?: string
    author_name?: string
    thumbnail_url?: string
    provider_name?: string
  }
  if (!data.title && !data.thumbnail_url && !data.author_name) return null
  return {
    title: data.title || (data.author_name && `${data.author_name} on ${data.provider_name}`),
    description: data.author_name ? `By ${data.author_name}` : undefined,
    imageUrl: data.thumbnail_url ?? null,
    domain: host,
    siteName: data.provider_name,
  }
}

const inFlight = new Map<string, Promise<LinkMetadata>>()

/**
 * Fetch best-effort metadata for a saved URL.
 *
 * Platforms may require cookies or block automated requests, so callers must
 * keep the link even when this rejects. Concurrent calls for the same URL (the
 * save sheet's preview and the save itself) share one request.
 */
export function fetchLinkMetadata(url: string): Promise<LinkMetadata> {
  if (!isValidLinkUrl(url)) {
    return Promise.reject(new Error('Metadata URL must be an http or https URL'))
  }
  const existing = inFlight.get(url)
  if (existing) return existing

  const request = (async () => {
    const secureUrl = url.replace(/^http:/, 'https:')
    const embed = await fetchOembed(secureUrl).catch(() => null)
    if (embed) return embed
    const response = await fetchWithTimeout(secureUrl, 'text/html,application/xhtml+xml')
    const metadata = parseMetadata(await response.text(), response.url || secureUrl)
    // TikTok often hides details from apps; the creator's name is in the link.
    const creator = secureUrl.match(/tiktok\.com\/(@[\w.]+)/)?.[1]
    if (!metadata.title && creator) metadata.title = `${creator} on TikTok`
    return metadata
  })().finally(() => inFlight.delete(url))

  inFlight.set(url, request)
  return request
}
