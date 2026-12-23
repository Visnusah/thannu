import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'

import type { Collection, CollectionPriority } from '@/stores/collectionsStore'
import type { LinkRecord } from '@/stores/linksStore'

// Pure conversion between the library and files. Nothing here touches the
// stores or the disk; see backup.ts for that.

export const BACKUP_FILE = 'thannu-backup.json'
const BACKUP_VERSION = 1
const MAX_UNZIPPED_BYTES = 200 * 1024 * 1024

export type Library = { collections: Collection[]; links: LinkRecord[] }

export type ImportedCollection = {
  id: string
  name: string
  color?: string
  icon?: string
  priority?: CollectionPriority
  parentId?: string | null
  createdAt?: number
}

export type ImportedLink = {
  url: string
  title?: string
  description?: string
  imageUrl?: string | null
  /** Id of an entry in `collections`; missing means Unsorted */
  collectionId?: string
  tags?: string[]
  notes?: string
  createdAt?: number
  reviewedAt?: number | null
  isPinned?: boolean
  customImage?: string
}

export type ImportData = {
  /** True for files made by Thannu's own export */
  isBackup: boolean
  collections: ImportedCollection[]
  links: ImportedLink[]
  /** Custom link images by file name */
  images: Record<string, Uint8Array>
}

// ── Export ───────────────────────────────────────────────

export function buildJson({ collections, links }: Library): string {
  const clean = <T extends { synced?: boolean }>({ synced: _synced, ...rest }: T) => rest
  return JSON.stringify(
    {
      app: 'thannu',
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      collections: collections.map(clean),
      links: links.map(clean),
    },
    null,
    2
  )
}

const CSV_COLUMNS = [
  'url', 'title', 'collection', 'tags', 'notes', 'description', 'pinned', 'reviewed', 'saved_at', 'image',
] as const

function csvCell(value: string): string {
  // Spreadsheets run cells that start with these characters as formulas, and
  // titles come from arbitrary web pages. A leading apostrophe makes them text.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function buildCsv({ collections, links }: Library): string {
  const names = new Map(collections.map((item) => [item.id, item.name]))
  const rows = links.map((link) => [
    link.url,
    link.title,
    names.get(link.collectionId) ?? 'Unsorted',
    link.tags.join(', '),
    link.notes,
    link.description,
    link.isPinned ? 'yes' : 'no',
    link.reviewedAt ? 'yes' : 'no',
    new Date(link.createdAt).toISOString(),
    link.imageUrl ?? '',
  ])
  // The byte order mark makes Excel read the file as UTF-8.
  return '\uFEFF' + [[...CSV_COLUMNS], ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')
}

export function buildZip(library: Library, images: Record<string, Uint8Array>): Uint8Array {
  const files: Record<string, Uint8Array> = {
    [BACKUP_FILE]: strToU8(buildJson(library)),
    'links.csv': strToU8(buildCsv(library)),
  }
  for (const [name, bytes] of Object.entries(images)) files[`images/${name}`] = bytes
  return zipSync(files, { level: 6 })
}

// ── Import helpers ───────────────────────────────────────

const text = (value: unknown, max = 5000): string | undefined =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined

function webUrl(value: unknown): string | undefined {
  const url = text(value, 8000)
  return url && /^https?:\/\/[^\s/]+/i.test(url) ? url : undefined
}

/** Accepts milliseconds, Unix seconds and date strings. */
function timestamp(value: unknown): number | undefined {
  const number = typeof value === 'number' ? value : Number(value)
  if (value !== '' && value !== null && Number.isFinite(number) && number > 0) {
    if (number < 1e11) return number * 1000
    return number < 1e14 ? number : Math.round(number / 1000)
  }
  const parsed = typeof value === 'string' ? Date.parse(value) : NaN
  return Number.isNaN(parsed) ? undefined : parsed
}

function tagList(value: unknown): string[] {
  const parts = Array.isArray(value) ? value : typeof value === 'string' ? value.split(/[,|;]/) : []
  const tags = parts.flatMap((part) => text(typeof part === 'string' ? part.replace(/^\s*#/, '') : undefined, 60) ?? [])
  return [...new Set(tags)]
}

const PRIORITIES: CollectionPriority[] = ['high', 'medium', 'low', 'none']

/** Builds an import where collections are only known by name. */
function createCollector() {
  const collections = new Map<string, ImportedCollection>()
  const links: ImportedLink[] = []
  return {
    add(link: Omit<ImportedLink, 'collectionId'>, collectionName?: string) {
      const name = text(collectionName, 40)
      const key = name?.toLowerCase()
      if (name && key && key !== 'unsorted' && !collections.has(key)) {
        collections.set(key, { id: key, name })
      }
      links.push({ ...link, collectionId: key === 'unsorted' ? undefined : key })
    },
    finish: (): ImportData => ({
      isBackup: false,
      collections: [...collections.values()],
      links,
      images: {},
    }),
  }
}

// ── Formats ──────────────────────────────────────────────

type JsonObject = Record<string, unknown>
const isObject = (value: unknown): value is JsonObject =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function parseThannuBackup(data: JsonObject): ImportData {
  const collections = (Array.isArray(data.collections) ? data.collections : [])
    .filter(isObject)
    .flatMap((item): ImportedCollection[] => {
      const id = text(item.id, 200)
      const name = text(item.name, 40)
      if (!id || !name) return []
      return [{
        id,
        name,
        color: typeof item.color === 'string' && /^#[0-9a-f]{6}$/i.test(item.color) ? item.color : undefined,
        icon: text(item.icon, 60),
        priority: PRIORITIES.find((value) => value === item.priority),
        parentId: text(item.parentId, 200) ?? null,
        createdAt: timestamp(item.createdAt),
      }]
    })
  const links = (Array.isArray(data.links) ? data.links : [])
    .filter(isObject)
    .flatMap((item): ImportedLink[] => {
      const url = webUrl(item.url)
      if (!url) return []
      return [{
        url,
        title: text(item.title, 500),
        description: text(item.description),
        imageUrl: webUrl(item.imageUrl) ?? null,
        collectionId: text(item.collectionId, 200),
        tags: tagList(item.tags),
        notes: text(item.notes, 20000),
        createdAt: timestamp(item.createdAt),
        reviewedAt: item.reviewedAt == null ? null : (timestamp(item.reviewedAt) ?? null),
        isPinned: item.isPinned === true,
        customImage: typeof item.customImage === 'string' ? item.customImage : undefined,
      }]
    })
  return { isBackup: true, collections, links, images: {} }
}

/**
 * Bookmark JSON has no standard. Walk the whole tree: anything with a web
 * address is a link, and a named object that holds a list is its folder. Covers
 * Chrome, Firefox, Raindrop, Pocket and Instagram's "saved posts" download.
 */
function parseGenericJson(root: unknown): ImportData {
  const collector = createCollector()
  const seen = new Set<string>()

  const walk = (node: unknown, folder: string | undefined, inheritedTitle: string | undefined, depth: number) => {
    if (depth > 40) return
    if (Array.isArray(node)) {
      node.forEach((item) => walk(typeof item === 'string' ? { url: item } : item, folder, inheritedTitle, depth + 1))
      return
    }
    if (!isObject(node)) return

    const title = text(node.title, 500) ?? text(node.name, 500) ?? inheritedTitle
    const url = webUrl(node.url) ?? webUrl(node.link) ?? webUrl(node.href) ?? webUrl(node.uri) ?? webUrl(node.resolved_url)
    if (url) {
      if (seen.has(url)) return
      seen.add(url)
      const ownFolder = isObject(node.collection) ? node.collection.title ?? node.collection.name : node.collection
      collector.add(
        {
          url,
          title,
          description: text(node.description) ?? text(node.excerpt),
          imageUrl: webUrl(node.image) ?? webUrl(node.imageUrl) ?? webUrl(node.cover) ?? null,
          tags: tagList(node.tags),
          notes: text(node.notes, 20000) ?? text(node.note, 20000),
          createdAt: timestamp(node.createdAt ?? node.created ?? node.time_added ?? node.timestamp ?? node.date),
        },
        text(node.folder, 40) ?? text(ownFolder, 40) ?? folder
      )
      return
    }

    const isFolder = Object.values(node).some((value) => Array.isArray(value) && value.some(isObject))
    const nextFolder = isFolder ? cleanFolder(text(node.title, 40) ?? text(node.name, 40)) ?? folder : folder
    Object.values(node).forEach((value) => walk(value, nextFolder, title, depth + 1))
  }

  walk(root, undefined, undefined, 0)
  return collector.finish()
}

// Browsers wrap everything in these; they are not folders the user made.
const BROWSER_ROOTS = /^(bookmarks?|bookmarks (bar|toolbar|menu)|other bookmarks|mobile bookmarks|favou?rites( bar)?|root|menu|toolbar|unfiled|places)$/i
const cleanFolder = (name: string | undefined) => (name && !BROWSER_ROOTS.test(name) ? name : undefined)

function decodeEntities(value: string): string {
  return value
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, code: string) => String.fromCodePoint(Math.min(Number(code), 0x10ffff)))
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&apos;/gi, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim()
}

/** Bookmark HTML exported by every browser, Pocket and Raindrop. */
function parseBookmarksHtml(html: string): ImportData {
  const collector = createCollector()
  const folders: (string | undefined)[] = []
  let pending: string | undefined
  const tokens = /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>|<(\/?)dl\b[^>]*>|<a\b([^>]*)>([\s\S]*?)<\/a>/gi

  for (const match of html.matchAll(tokens)) {
    const [, heading, dlClose, attributes, label] = match
    if (heading !== undefined) {
      pending = cleanFolder(decodeEntities(heading))
    } else if (attributes !== undefined) {
      const attribute = (name: string) =>
        attributes.match(new RegExp(`${name}\\s*=\\s*(["'])(.*?)\\1`, 'i'))?.[2]
      const url = webUrl(decodeEntities(attribute('href') ?? ''))
      if (!url) continue
      collector.add(
        {
          url,
          title: text(decodeEntities(label), 500),
          tags: tagList(decodeEntities(attribute('tags') ?? '')),
          createdAt: timestamp(attribute('add_date') ?? attribute('time_added') ?? ''),
        },
        [...folders].reverse().find(Boolean) ?? (folders.length === 0 ? pending : undefined)
      )
    } else if (dlClose) {
      folders.pop()
    } else {
      folders.push(pending)
      pending = undefined
    }
  }
  return collector.finish()
}

export function parseCsvRows(input: string): string[][] {
  const source = input.replace(/^\uFEFF/, '')
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const firstLine = source.slice(0, source.search(/[\r\n]|$/))
  const separator = !firstLine.includes(',') && firstLine.includes(';') ? ';' : ','

  for (let i = 0; i < source.length; i++) {
    const char = source[i]
    if (quoted) {
      if (char !== '"') cell += char
      else if (source[i + 1] === '"') { cell += '"'; i++ }
      else quoted = false
    } else if (char === '"' && cell === '') {
      quoted = true
    } else if (char === separator) {
      row.push(cell)
      cell = ''
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[i + 1] === '\n') i++
      rows.push([...row, cell])
      row = []
      cell = ''
    } else {
      cell += char
    }
  }
  if (cell !== '' || row.length > 0) rows.push([...row, cell])
  return rows.filter((cells) => cells.some((value) => value.trim() !== ''))
}

function parseCsv(input: string): ImportData {
  const collector = createCollector()
  const rows = parseCsvRows(input)
  const header = (rows[0] ?? []).map((name) => name.trim().toLowerCase())
  const urlNames = ['url', 'link', 'href', 'address']
  const hasHeader = header.some((name) => urlNames.includes(name))

  for (const cells of hasHeader ? rows.slice(1) : rows) {
    const read = (...names: string[]) => {
      const index = header.findIndex((name) => names.includes(name))
      return index < 0 ? undefined : cells[index]?.replace(/^'(?=[=+\-@\t\r])/, '')
    }
    const url = hasHeader ? webUrl(read(...urlNames)) : cells.map(webUrl).find(Boolean)
    if (!url) continue
    collector.add(
      {
        url,
        title: text(read('title', 'name'), 500),
        description: text(read('description', 'excerpt')),
        notes: text(read('notes', 'note'), 20000),
        tags: tagList(read('tags', 'labels')),
        imageUrl: webUrl(read('image', 'cover')) ?? null,
        isPinned: read('pinned') === 'yes',
        reviewedAt: read('reviewed') === 'yes' ? Date.now() : null,
        createdAt: timestamp(read('saved_at', 'created', 'time_added', 'date') ?? ''),
      },
      read('collection', 'folder')
    )
  }
  return collector.finish()
}

function parseText(source: string): ImportData {
  const trimmed = source.replace(/^\uFEFF/, '').trimStart()
  if (/^[[{]/.test(trimmed)) {
    let data: unknown
    try {
      data = JSON.parse(trimmed)
    } catch {
      throw new Error('This JSON file is damaged and cannot be read.')
    }
    return isObject(data) && data.app === 'thannu' ? parseThannuBackup(data) : parseGenericJson(data)
  }
  if (/<a\s[^>]*href/i.test(trimmed)) return parseBookmarksHtml(trimmed)
  return parseCsv(trimmed)
}

function parseZip(bytes: Uint8Array): ImportData {
  let total = 0
  const files = unzipSync(bytes, {
    filter: (file) => {
      if (file.name.startsWith('__MACOSX/')) return false
      if (!/\.(json|csv|html?|jpe?g|png|webp|gif|heic)$/i.test(file.name)) return false
      total += file.originalSize
      if (total > MAX_UNZIPPED_BYTES) throw new Error('This ZIP file is too large to import.')
      return true
    },
  })

  const names = Object.keys(files)
  const backupName = names.find((name) => name.split('/').pop() === BACKUP_FILE)
  if (backupName) {
    const data = parseText(strFromU8(files[backupName]))
    for (const name of names) {
      const image = name.match(/images\/([^/]+)$/)?.[1]
      if (image) data.images[image] = files[name]
    }
    return data
  }

  // Someone else's export: read every list in it.
  const parts = names
    .filter((name) => /\.(json|csv|html?)$/i.test(name))
    .flatMap((name) => {
      try {
        return [parseText(strFromU8(files[name]))]
      } catch {
        return []
      }
    })
  const collections = new Map(parts.flatMap((part) => part.collections).map((item) => [item.id, item]))
  return {
    isBackup: false,
    collections: [...collections.values()],
    links: parts.flatMap((part) => part.links),
    images: {},
  }
}

/** Read any supported file. The contents decide the format, not the extension. */
export function parseImport(bytes: Uint8Array): ImportData {
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b
  return isZip ? parseZip(bytes) : parseText(strFromU8(bytes))
}
