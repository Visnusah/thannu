import { randomUUID } from 'node:crypto'

/**
 * Every query here is limited to one `userId`, which comes from the verified
 * token. Ids are made on the phone, so they are only unique per user.
 */
export function createLibrary(db) {
  const users = db.collection('users')
  const collections = db.collection('collections')
  const links = db.collection('links')

  async function upsertAll(target, userId, documents) {
    if (documents.length === 0) return
    const updatedAt = new Date()
    await target.bulkWrite(
      documents.map(({ id, ...fields }) => ({
        updateOne: {
          filter: { userId, id },
          update: { $set: { ...fields, updatedAt } },
          upsert: true,
        },
      })),
      { ordered: false }
    )
  }

  return {
    async createIndexes() {
      await Promise.all([
        collections.createIndex({ userId: 1, id: 1 }, { unique: true }),
        links.createIndex({ userId: 1, id: 1 }, { unique: true }),
      ])
    },

    /**
     * `libraryId` is made once per user and database. When the app sees a new
     * one it knows this is a different database, not one where everything has
     * been deleted, and uploads its own copy.
     */
    async read(userId) {
      const fields = { projection: { _id: 0, userId: 0, updatedAt: 0 } }
      const [user, collectionDocs, linkDocs] = await Promise.all([
        users.findOneAndUpdate(
          { _id: userId },
          { $setOnInsert: { libraryId: randomUUID(), createdAt: new Date() } },
          { upsert: true, returnDocument: 'after' }
        ),
        collections.find({ userId }, fields).sort({ createdAt: 1 }).toArray(),
        links.find({ userId }, fields).sort({ createdAt: -1 }).toArray(),
      ])

      // A link can arrive before its collection, or after another phone deleted
      // that collection, so missing parents are handled here and not on write.
      const ids = new Set(collectionDocs.map((item) => item.id))
      const existing = (id) => (id && ids.has(id) ? id : null)
      return {
        libraryId: user.libraryId,
        collections: collectionDocs.map((item) => ({
          ...item,
          parentId: existing(item.parentId),
          createdAt: item.createdAt.getTime(),
        })),
        links: linkDocs.map((item) => ({
          ...item,
          collectionId: existing(item.collectionId),
          createdAt: item.createdAt.getTime(),
          reviewedAt: item.reviewedAt?.getTime() ?? null,
        })),
      }
    },

    saveCollections: (userId, documents) => upsertAll(collections, userId, documents),
    saveLinks: (userId, documents) => upsertAll(links, userId, documents),

    /** Deletes a collection and those inside it. Their links become unsorted. */
    async deleteCollection(userId, id) {
      const all = await collections
        .find({ userId }, { projection: { _id: 0, id: 1, parentId: 1 } })
        .toArray()
      const doomed = new Set([id])
      for (let size = 0; size !== doomed.size; ) {
        size = doomed.size
        for (const item of all) if (doomed.has(item.parentId)) doomed.add(item.id)
      }
      const ids = [...doomed]
      await links.updateMany(
        { userId, collectionId: { $in: ids } },
        { $set: { collectionId: null, updatedAt: new Date() } }
      )
      await collections.deleteMany({ userId, id: { $in: ids } })
    },

    async deleteLink(userId, id) {
      await links.deleteOne({ userId, id })
    },

    /** Keeps `libraryId`, so the user's other phones also drop their copy. */
    async deleteEverything(userId) {
      await links.deleteMany({ userId })
      await collections.deleteMany({ userId })
    },
  }
}
