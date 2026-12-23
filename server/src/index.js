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

let client
try {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 })
  await client.connect()
  const { app, library } = createApp({
    db: client.db(process.env.MONGODB_DB?.trim() || 'thannu'),
    projectId,
  })
  await library.createIndexes()
  app.listen(port, (error) => {
    if (error) {
      console.error(`Could not listen on port ${port}:`, error.message)
      process.exit(1)
    }
    console.log(`Connected to MongoDB. Thannu server is running on port ${port}.`)
  })
} catch (error) {
  // Only the message: the full error can contain the connection string.
  console.error('Could not connect to MongoDB:', error.message)
  console.error('Check MONGODB_URI, the database password and Network Access in Atlas (see SETUP.md).')
  process.exit(1)
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    void client.close().finally(() => process.exit(0))
  })
}
