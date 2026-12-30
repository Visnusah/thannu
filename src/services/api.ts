import Constants from 'expo-constants'
import { Platform } from 'react-native'

import { getFirebaseErrorMessage, getIdToken, isFirebaseConfigured } from '@/services/firebase'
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
// A free server that has gone to sleep needs about a minute to answer.
const TIMEOUT_MS = 100_000
// What the host answers while the server is still starting.
const STARTING_STATUS = [502, 503, 504]
const RETRY_DELAYS_MS = [3_000, 10_000, 20_000]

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

async function send(userId: string, method: 'GET' | 'PUT' | 'DELETE', path: string, body?: object) {
  // These messages are shown to the user next to the sync status.
  const token = await getIdToken(userId).catch((error) => {
    throw new Error(getFirebaseErrorMessage(error))
  })
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)
  try {
    return await fetch(`${apiUrl}/library${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
      signal: controller.signal,
    })
  } catch {
    throw new Error(
      __DEV__
        ? `No Thannu server at ${apiUrl}. Start it on your computer with "npm run server".`
        : 'The Thannu server could not be reached. Check your connection.'
    )
  } finally {
    clearTimeout(timer)
  }
}

async function request(...args: Parameters<typeof send>) {
  let response = await send(...args)
  // Every request can safely be sent twice: it sets or deletes, never adds up.
  for (const delay of RETRY_DELAYS_MS) {
    if (!STARTING_STATUS.includes(response.status)) break
    await new Promise((resolve) => setTimeout(resolve, delay))
    response = await send(...args)
  }
  if (!response.ok) {
    const reason = await response.json().then((json) => json.error, () => null)
    throw new Error(reason ?? `The server answered with status ${response.status}.`)
  }
  return response.status === 204 ? null : await response.json()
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
