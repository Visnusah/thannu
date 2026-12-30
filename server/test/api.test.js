// Needs a MongoDB that may be written to, never the real one:
//   TEST_MONGODB_URI=mongodb://127.0.0.1:27017 npm test
import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'

import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { MongoClient } from 'mongodb'

import { createApp } from '../src/app.js'

const uri = process.env.TEST_MONGODB_URI
const projectId = 'test-project'
const options = { skip: uri ? false : 'TEST_MONGODB_URI is not set' }

let client, db, server, base, key

before(async () => {
  if (!uri) return
  const pair = await generateKeyPair('RS256')
  key = pair.privateKey
  const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(pair.publicKey)), alg: 'RS256' }] })
  client = await new MongoClient(uri).connect()
  db = client.db(`thannu_test_${process.pid}`)
  const { app, library } = createApp({ db, projectId, keys })
  await library.createIndexes()
  await new Promise((resolve) => (server = app.listen(0, resolve)))
  base = `http://127.0.0.1:${server.address().port}`
})

after(async () => {
  if (!uri) return
  server.close()
  await db.dropDatabase()
  await client.close()
})

function token(uid, { project = projectId, expires = '1h', signWith = key } = {}) {
  return new SignJWT({})
    .setProtectedHeader({ alg: 'RS256' })
    .setSubject(uid)
    .setIssuer(`https://securetoken.google.com/${project}`)
    .setAudience(project)
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(signWith)
}

async function call(uid, method, path, body) {
  const response = await fetch(base + path, {
    method,
    headers: { Authorization: `Bearer ${await token(uid)}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  })
  const text = await response.text()
  return { status: response.status, body: text.startsWith('{') ? JSON.parse(text) : null }
}
const read = async (uid) => (await call(uid, 'GET', '/library')).body

test('rejects a missing, expired, forged or foreign sign-in', options, async () => {
  const forged = (await generateKeyPair('RS256')).privateKey
  const status = async (authorization) =>
    (await fetch(`${base}/library`, { headers: authorization ? { authorization } : {} })).status
  assert.equal(await status(), 401)
  assert.equal(await status('Bearer nonsense'), 401)
  assert.equal(await status(`Bearer ${await token('ann', { expires: '-1h' })}`), 401)
  assert.equal(await status(`Bearer ${await token('ann', { signWith: forged })}`), 401)
  assert.equal(await status(`Bearer ${await token('ann', { project: 'other' })}`), 401)
  assert.equal(await status(`Bearer ${await token('ann')}`), 200)
})

test('saves, updates and returns a library', options, async () => {
  const link = {
    id: 'l1', url: 'https://example.com', title: 'One', tags: ['a', 5], notes: 'n', collectionId: 'c1',
    reviewedAt: null, createdAt: 1000, isPinned: true, userId: 'someone-else',
  }
  assert.equal((await call('bea', 'PUT', '/library/links', { links: [link] })).status, 204)
  // The collection has not arrived yet, so the link is unsorted for now.
  assert.equal((await read('bea')).links[0].collectionId, null)

  await call('bea', 'PUT', '/library/collections', { collections: [{ id: 'c1', name: 'Food', priority: 'high', createdAt: 5 }] })
  await call('bea', 'PUT', '/library/links', { links: [{ ...link, title: 'Two', reviewedAt: 2000 }] })
  const library = await read('bea')
  assert.equal(library.links.length, 1)
  assert.deepEqual(library.links[0], {
    id: 'l1', url: 'https://example.com', title: 'Two', description: '', domain: '', imageUrl: null,
    collectionId: 'c1', tags: ['a'], notes: 'n', reviewedAt: 2000, isPinned: true, createdAt: 1000,
  })
  assert.equal(library.collections[0].priority, 'high')
})

test('keeps users apart, even when ids are the same', options, async () => {
  await call('cat', 'PUT', '/library/links', { links: [{ id: 'same', url: 'https://cat.example' }] })
  await call('dan', 'PUT', '/library/links', { links: [{ id: 'same', url: 'https://dan.example' }] })
  await call('dan', 'DELETE', '/library/links/same')
  await call('dan', 'DELETE', '/library')
  assert.equal((await read('cat')).links[0].url, 'https://cat.example')
  assert.equal((await read('dan')).links.length, 0)
})

test('deleting a collection deletes those inside it and unsorts their links', options, async () => {
  await call('eve', 'PUT', '/library/collections', {
    collections: [{ id: 'child', parentId: 'top' }, { id: 'top' }, { id: 'other' }],
  })
  await call('eve', 'PUT', '/library/links', { links: [{ id: 'l', url: 'https://e.example', collectionId: 'child' }] })
  await call('eve', 'DELETE', '/library/collections/top')
  const library = await read('eve')
  assert.deepEqual(library.collections.map((item) => item.id), ['other'])
  assert.equal(library.links[0].collectionId, null)
})

test('keeps the library id after deleting everything', options, async () => {
  const [first, second] = await Promise.all([read('fay'), read('fay')])
  assert.equal(first.libraryId, second.libraryId)
  await call('fay', 'DELETE', '/library')
  assert.equal((await read('fay')).libraryId, first.libraryId)
  assert.notEqual((await read('gus')).libraryId, first.libraryId)
})

test('answers "not ready" while the database is out of reach', options, async () => {
  let problem = 'Starting.'
  const { app } = createApp({ db, projectId, getProblem: () => problem })
  const early = await new Promise((resolve) => {
    const instance = app.listen(0, () => resolve(instance))
  })
  const health = () => fetch(`http://127.0.0.1:${early.address().port}/health`)
  assert.equal((await health()).status, 503)
  problem = null
  assert.equal((await health()).status, 200)
  early.close()
})

test('refuses bad input', options, async () => {
  const put = async (path, body) => (await call('hal', 'PUT', path, body)).status
  assert.equal(await put('/library/links', { links: [{ id: { $gt: '' }, url: 'https://x.example' }] }), 400)
  assert.equal(await put('/library/links', { links: [{ id: 'x' }] }), 400)
  assert.equal(await put('/library/links', {}), 400)
  assert.equal(await put('/library/links', { links: Array(201).fill({ id: 'x', url: 'https://x.example' }) }), 400)
  assert.equal((await call('hal', 'GET', '/nothing')).status, 404)
  assert.equal((await read('hal')).links.length, 0)
})
