import { MongoClient } from 'mongodb'

import { createApp } from './app.js'

function required(name) {
  const value = process.env[name]?.trim()
  if (!value) {
    console.error(`${name} is missing. Add it to server/.env (see SETUP.md).`)
    process.exit(1)
  }
  return value
}

const uri = required('MONGODB_URI')
const projectId = required('FIREBASE_PROJECT_ID')
const port = Number(process.env.PORT) || 4000

const RETRY_MS = 10_000

/** What to do about a failed connection, or null when trying again may help. */
function explain(error) {
  const text = `${error.message} ${error.cause?.message ?? ''}`
  if (/bad auth|authentication failed/i.test(text)) {
    return { fatal: true, hint: 'The database user or password in MONGODB_URI is wrong.' }
  }
  if (/alert number 80|tlsv1 alert internal error/i.test(text)) {
    return {
      hint: 'Atlas does not allow this computer. Open cloud.mongodb.com > Network Access > Add IP Address > Add Current IP Address.',
    }
  }
  if (/ENOTFOUND|querySrv/i.test(text)) {
    return { hint: 'The cluster address was not found. Check the internet connection and MONGODB_URI.' }
  }
  // Only the message: the full error can contain the connection string.
  return { hint: error.message }
}

async function connect(client) {
  for (let lastHint = null; ; ) {
    try {
      await client.connect()
      return
    } catch (error) {
      const { fatal, hint } = explain(error)
      if (hint !== lastHint) console.error(`Could not connect to MongoDB. ${hint}`)
      if (fatal) process.exit(1)
      if (lastHint === null) console.error('Trying again every 10 seconds.')
      lastHint = hint
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS))
    }
  }
}

let client
try {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 })
} catch (error) {
  console.error('MONGODB_URI is not a valid connection string:', error.message)
  process.exit(1)
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    void client.close().finally(() => process.exit(0))
  })
}

let problem = 'The server is starting. Try again in a minute.'
const { app, library } = createApp({
  db: client.db(process.env.MONGODB_DB?.trim() || 'thannu'),
  projectId,
  getProblem: () => problem,
})
app.listen(port, (error) => {
  if (error) {
    console.error(`Could not listen on port ${port}:`, error.message)
    process.exit(1)
  }
  console.log(`Listening on port ${port}. Connecting to MongoDB...`)
})

await connect(client)
await library.createIndexes()
problem = null
console.log('Connected to MongoDB. The Thannu server is ready.')
