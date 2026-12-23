import Constants from 'expo-constants'
import { Platform } from 'react-native'

import { getIdToken, isFirebaseConfigured } from '@/services/firebase'
import type { CollectionPriority } from '@/stores/collectionsStore'

// Client for the server in /server, which keeps the library in MongoDB Atlas.
// The app never connects to MongoDB itself: that would mean shipping the
// database password to every phone.

export type RemoteCollection = {
  id: string
  name: string
  icon: string
  color: string
  priority: CollectionPriority
  parentId: string | null
  createdAt: number
}

export type RemoteLink = {
  id: string
  url: string
  title: string
  description: string
  domain: string
  imageUrl: string | null
  collectionId: string | null
  tags: string[]
  notes: string
  reviewedAt: number | null
  isPinned: boolean
  createdAt: number
}

export type RemoteLibrary = {
  /** Changes when the server uses another database. */
  libraryId: string
  collections: RemoteCollection[]
  links: RemoteLink[]
}

const LOCAL_SERVER_PORT = 4000
// A free server that has gone to sleep needs up to a minute to answer.
const TIMEOUT_MS = 70_000

function findApiUrl(): string | null {
  const url = process.env.EXPO_PUBLIC_API_URL?.trim().replace(/\/+$/, '')
  if (url) {
    if (url.startsWith('https://') || __DEV__) return url
    console.warn('[api] EXPO_PUBLIC_API_URL must start with https://. Sync is off.')
    return null
  }
  if (!__DEV__) return null
  // While developing, the server runs on the same computer as Expo.
  const host =
    Platform.OS === 'web' ? window.location.hostname : Constants.expoConfig?.hostUri?.split(':')[0]
  return host ? `http://${host}:${LOCAL_SERVER_PORT}` : null
}

const apiUrl = typeof window === 'undefined' ? null : findApiUrl()

/** False when there is no server to sync with. The app then works on this device only. */
export const isCloudConfigured = isFirebaseConfigured && apiUrl !== null

async function request(userId: string, method: 'GET' | 'PUT' | 'DELETE', path: string, body?: object) {
  const token = await getIdToken(userId)
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    const response = await fetch(`${apiUrl}/library${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: controller.signal,
    })
    if (!response.ok) {
      const reason = await response.json().then((json) => json.error, () => null)
      throw new Error(reason ?? `The server answered with status ${response.status}.`)
    }
    return response.status === 204 ? null : await response.json()
  } finally {
    clearTimeout(timer)
  }
}

export function fetchLibrary(userId: string): Promise<RemoteLibrary> {
  return request(userId, 'GET', '')
}

/** Adds or replaces. Send at most 200 at a time. */
export async function saveCollections(userId: string, collections: RemoteCollection[]): Promise<void> {
  await request(userId, 'PUT', '/collections', { collections })
}

/** Adds or replaces. Send at most 200 at a time. */
export async function saveLinks(userId: string, links: RemoteLink[]): Promise<void> {
  await request(userId, 'PUT', '/links', { links })
}

/** Also deletes the collections inside it. Their links become unsorted. */
export async function deleteCollection(userId: string, id: string): Promise<void> {
  await request(userId, 'DELETE', `/collections/${encodeURIComponent(id)}`)
}

export async function deleteLink(userId: string, id: string): Promise<void> {
  await request(userId, 'DELETE', `/links/${encodeURIComponent(id)}`)
}

/** Permanently deletes every link and collection this user has in the cloud. */
export async function deleteLibrary(userId: string): Promise<void> {
  await request(userId, 'DELETE', '')
}
