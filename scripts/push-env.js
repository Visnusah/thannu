// Copies the app settings from .env.local to Expo's servers, so builds made
// with EAS have them too. .env.local itself never leaves this computer.
//   npm run env:push
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const REQUIRED = ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'STORAGE_BUCKET', 'MESSAGING_SENDER_ID', 'APP_ID'].map(
  (name) => `EXPO_PUBLIC_FIREBASE_${name}`
)
// Only these are sent, so nothing else in the file can end up there by accident.
const OPTIONAL = ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_FEEDBACK_EMAIL']

// npm runs scripts from the project folder.
const source = path.resolve('.env.local')
if (!fs.existsSync(source)) {
  console.error('.env.local does not exist. Follow SETUP.md, step 1.')
  process.exit(1)
}
const values = require('node:util').parseEnv(fs.readFileSync(source, 'utf8'))
const missing = REQUIRED.filter((name) => !values[name]?.trim())
if (missing.length > 0) {
  console.error(`Missing in .env.local: ${missing.join(', ')}`)
  process.exit(1)
}
if (values.EXPO_PUBLIC_API_URL && !values.EXPO_PUBLIC_API_URL.startsWith('https://')) {
  console.error('EXPO_PUBLIC_API_URL must start with https:// for an installed app.')
  process.exit(1)
}

const names = [...REQUIRED, ...OPTIONAL.filter((name) => values[name]?.trim())]
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'thannu-env-'))
const file = path.join(folder, '.env')
fs.writeFileSync(file, names.map((name) => `${name}=${values[name].trim()}\n`).join(''), { mode: 0o600 })

const environments = ['development', 'preview', 'production'].flatMap((name) => ['--environment', name])
const result = spawnSync('eas', ['env:push', ...environments, '--path', file, '--force'], { stdio: 'inherit' })
fs.rmSync(folder, { recursive: true, force: true })

if (result.error) {
  console.error('The eas command was not found. Install it with: npm install -g eas-cli')
  process.exit(1)
}
if (result.status !== 0) process.exit(result.status ?? 1)
console.log(`\nSent: ${names.join(', ')}`)
if (!values.EXPO_PUBLIC_API_URL) {
  console.log('EXPO_PUBLIC_API_URL is empty, so installed apps will not sync yet. See SETUP.md, step 4.')
}
