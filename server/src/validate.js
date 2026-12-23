// Turns untrusted JSON into documents with known fields and types. Everything
// that reaches a query is a plain string, so `{ "$gt": "" }` cannot get in.

const PRIORITIES = new Set(['high', 'medium', 'low', 'none'])
const MAX_ITEMS = 200
const MAX_TEXT = 20_000

export class InvalidRequest extends Error {}

const isId = (value) => typeof value === 'string' && value.length > 0 && value.length <= 128
const text = (value) => (typeof value === 'string' ? value.slice(0, MAX_TEXT) : '')
const optionalId = (value) => (isId(value) ? value : null)

function date(value) {
  const parsed = typeof value === 'number' ? new Date(value) : null
  return parsed && !Number.isNaN(parsed.getTime()) ? parsed : null
}

function items(value) {
  if (!Array.isArray(value) || value.length > MAX_ITEMS) {
    throw new InvalidRequest(`Send a list of at most ${MAX_ITEMS} items.`)
  }
  for (const item of value) {
    if (!isId(item?.id)) throw new InvalidRequest('Every item needs an id.')
  }
  return value
}

export function parseCollections(body) {
  return items(body?.collections).map((item) => ({
    id: item.id,
    name: text(item.name),
    icon: text(item.icon),
    color: text(item.color),
    priority: PRIORITIES.has(item.priority) ? item.priority : 'none',
    parentId: optionalId(item.parentId),
    createdAt: date(item.createdAt) ?? new Date(),
  }))
}

export function parseLinks(body) {
  return items(body?.links).map((item) => {
    if (typeof item.url !== 'string' || !item.url) throw new InvalidRequest('Every link needs a url.')
    return {
      id: item.id,
      url: item.url,
      title: text(item.title),
      description: text(item.description),
      domain: text(item.domain),
      imageUrl: typeof item.imageUrl === 'string' ? item.imageUrl : null,
      collectionId: optionalId(item.collectionId),
      tags: Array.isArray(item.tags) ? item.tags.filter((tag) => typeof tag === 'string').slice(0, 200) : [],
      notes: text(item.notes),
      reviewedAt: date(item.reviewedAt),
      isPinned: item.isPinned === true,
      createdAt: date(item.createdAt) ?? new Date(),
    }
  })
}
