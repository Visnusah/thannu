# CLAUDE.md — Thannu App Architecture & Specification

Project memory and technical specification for Thannu. Read this document first, then `design.md` for UI specifications.

---

## 1. Project Overview & Mission

**Thannu(थान्नु)** ("सामान वा कामलाई तह लगाउनु, मिलाएर राख्नु": to put things away in order) is an iOS & Web application (built with Expo Go & React Native) that centralizes posts, links, and content saved from Instagram, TikTok, YouTube, X (Twitter), Reddit, Pinterest, and the open web — while actively nudging users to revisit them.

### Core Differentiators
1. **Priority-Driven Nudges:** Folder-level priority flags (`high`, `medium`, `low`) drive intelligent notification cadences.
2. **Review Inbox ("Save Waiting"):** Unreviewed saves land in a clean inbox for quick sorting, tagging, or reviewing.
3. **Cloud Synchronization:** Cloud persistence in **MongoDB Atlas** for collections, links, tags, and notes, through the API server in `server/`, paired with **Firebase Authentication**.
4. **Rich Export & Sharing:** Multi-format exports (**ZIP**, **CSV**, **JSON**) for single items, collections, or entire library backups.
5. **Strict Security & Encryption Standard:** Complete transport protection (HTTPS/TLS), AES email encryption at rest, and secure password hashing.

---

## 2. Technology Stack & Cloud Integrations

| Layer | Technology | Usage & Notes |
|---|---|---|
| **Framework** | Expo (SDK 58) + React Native + TypeScript | Native mobile & web cross-platform execution |
| **Routing** | Expo Router (File-based navigation) | Stack & Tab layout architecture |
| **UI Design** | Vanilla CSS / StyleSheet + Reanimated 3 | Neo-brutalist sticker styling with responsive touch feedback |
| **Authentication** | Firebase Auth (v10 JS SDK) | Email/Password, Google OAuth, and Demo Mode (`test@gmail.com` / `12345`) |
| **Cloud Database** | MongoDB Atlas, behind `server/` (Node, Express, `mongodb`, `jose`) | Production cloud persistence for links, collections, tags, and notes. The app never connects to MongoDB itself |
| **Local Backup State** | Zustand + AsyncStorage | Instant offline fallback & theme hydration |
| **File Systems & Export**| `expo-file-system`, `expo-sharing`, `fflate` | CSV, ZIP, and JSON export/import handlers |
| **In-app browser** | `expo-web-browser` | Opens saved links over the app; toggle in Settings |
| **Icons & Fonts** | `@expo/vector-icons`, Sora (`@expo-google-fonts/sora`) | High-contrast neo-brutalist glyph set |

---

## 3. Directory Structure

```
thannu/
├── src/
│   ├── app/                       # Expo Router screens. No tab bar: Home is the hub
│   │   ├── _layout.tsx            # Stack, fonts, auth gate, cloud sync, background services
│   │   ├── index.tsx              # Home: quick save, review banner, collections grid
│   │   ├── collection/[id].tsx    # Pinned and other saves of one collection
│   │   ├── save/[id].tsx          # Link detail as a pager (swipe between links)
│   │   ├── review.tsx             # New saves, one at a time
│   │   ├── search.tsx             # Search and tag filter
│   │   ├── share.tsx              # thannu://share?url=… opens only the save popup
│   │   ├── settings.tsx, feedback.tsx, info/[document].tsx
│   │   └── login.tsx, register.tsx
│   ├── components/                # SaveLinkSheet, LinkDetail, LinkCard, CollectionCard, …
│   │   └── ui/                    # Sticker, IconButton, BottomSheet, Text, Input
│   ├── hooks/
│   │   ├── useCloudSync.ts        # Two-way sync. Mount once, in the root layout
│   │   ├── useLibraryActions.ts   # Actions that edit the library (local first, then cloud)
│   │   ├── useSaveLink.ts         # The one way to save a link
│   │   └── useAppServices.ts      # Reminder scheduling and iOS share popup exchange
│   ├── services/                  # backup(+Format), metadata, reminders, sharedInbox, api, firebase
│   ├── stores/                    # Zustand + AsyncStorage
│   └── lib/                       # Theme tokens, sources, files, dialogs, documents (legal text)
├── targets/share-popup/           # Native iOS share popup (Swift)
├── plugins/withSharePopup.js      # Installs that popup into the generated iOS project
├── server/                        # API between the app and MongoDB Atlas
│   ├── src/                       # index (start), app (routes), auth (token check), library (queries), validate
│   └── test/
├── SETUP.md                       # Where every Firebase and MongoDB value comes from and goes
└── design.md
```

### Things that are easy to break
- **Share popup:** needs a development or production build. Expo Go cannot appear in the share menu. After changing it run `npx expo prebuild --clean` or a new EAS build. It and `src/services/sharedInbox.ts` share a JSON format; change both together.
- **Unsynced data:** `synced: false` marks local changes the cloud has not seen. Always edit through the store actions so it is set.
- **Deleting a link:** no question first. `startDelete` hides it and offers Undo for 8 seconds; only then is the cloud copy deleted. `syncLibrary` skips that id until then.
- **Sync status:** requests that change the library go through `reported()` or `syncNow`, so failures reach `syncStore` and the user sees them.
- **App updates:** a push to `master` publishes the JavaScript to installed apps (`.github/workflows/app.yml`). After a native change (package with native code, `app.json` plugins or permissions, Expo upgrade) raise `version` in `app.json` and build a new APK, or old apps receive code they cannot run.
- **Local-only link fields:** `customImage`, `siteName` and `faviconUrl` are not sent to the server.
- **Cloud access:** the server takes the user only from the verified Firebase token (`req.userId`). Every query in `server/src/library.js` must filter on it; nothing else separates users.
- **Changing databases:** `libraryId` is made per user and database. When it changes the app marks everything unsynced and uploads it. Without that check an empty database looks like a library where everything was deleted, and the sync deletes the local copy.
- **Secrets:** `MONGODB_URI` belongs in `server/.env` only. Everything named `EXPO_PUBLIC_` is readable in the app.
- **Dialogs:** use `confirm()` / `notify()` from `@/lib`; `Alert` does nothing on web.
- **Privacy text** in `src/lib/documents.ts` has to match what the app really does.

---

## 4. Security & Encryption Specification

The application implements enterprise-grade security controls to ensure data protection in transit and at rest.

### 4.1 Transport Layer Security (HTTPS/TLS)
- All client-to-backend communication (Thannu server, Firebase Auth, and Metadata API) is conducted strictly over **HTTPS (TLS 1.2 / TLS 1.3)**.
- HTTP traffic is denied; HTTP request upgrade policies are enforced.

### 4.2 AES Email Storage Encryption
- User email addresses are encrypted before being written to persistent storage using **AES-256 (Advanced Encryption Standard in Galois/Counter Mode)**.
- Decryption is performed in-memory only during authenticated user session rendering.

### 4.3 Password Hashing & Auth Integrity
- Passwords are **never stored or transmitted in plain text**.
- Password hashing is enforced using strong cryptographic salt algorithms (e.g., PBKDF2 / SHA-256 salted hashing via Firebase Auth).
- Valid email format validation (`^[^\s@]+@[^\s@]+\.[^\s@]+$`) is enforced prior to auth submission.

### 4.4 Demo Credentials & Testing Rules
- Demo login credentials: `test@gmail.com` / `12345`.
- **UI Privacy Constraint:** Demo password and credentials must **never** be rendered in plaintext on public authentication UI screens.

### 4.5 Security Proof of Concept (PoC) & Wireshark Audit Guidelines
To document and verify the security controls:
1. **Wireshark Capture Scenario:** Capture network interfaces during user Signup and Login flows.
2. **TLS Verification:** Verify that packet payloads display TLS Encrypted Application Data (`Application Data Protocol: Hypertext Transfer Protocol`).
3. **Plaintext Search:** Perform string search for passwords or unencrypted emails in packet captures; confirm zero matches.
4. **Audit Report PDF:** Document SSL/TLS certificate chain, AES encryption function implementations, password hash verification, and Wireshark screenshot evidence.

---

## 5. Cloud Data Model (MongoDB Atlas & Local Sync)

Field names are the same in MongoDB, the API and the local stores. Dates are `Date` in MongoDB and milliseconds in the API. `collections` and `links` have a unique index on `userId` + `id`, because ids are made on the phone.

### 5.1 `collections`
- `userId` (Firebase uid), `id`, `name`, `icon` (Ionicons key), `color`
- `priority` (`high` | `medium` | `low` | `none`)
- `parentId` (another collection, or null)
- `createdAt`, `updatedAt`

Counts are worked out from the links and not stored.

### 5.2 `links`
- `userId` (Firebase uid), `id`, `url`, `title`, `description`, `domain`, `imageUrl`
- `collectionId` (null for Unsorted), `tags` (array of strings), `notes`
- `reviewedAt` (null if unreviewed/new), `isPinned`
- `createdAt`, `updatedAt`

### 5.3 `users`
- `_id` (Firebase uid), `libraryId`, `createdAt`. No email address is stored.

### 5.4 API (all but `/health` need `Authorization: Bearer <Firebase ID token>`)
| Request | Does |
|---|---|
| `GET /library` | Everything the user has, plus `libraryId` |
| `PUT /library/collections`, `PUT /library/links` | Adds or replaces up to 200 items |
| `DELETE /library/collections/:id` | Deletes it and those inside it; their links become unsorted |
| `DELETE /library/links/:id`, `DELETE /library` | Deletes one link, or everything |

---

## 6. Functional Specifications & Feature Modules

### 6.1 Authentication & Registration Flow
- **Minimalist Auth Screen (`/login`, `/register`):** Modern neo-brutalist card styling with high-contrast inputs.
- **Email & Password Login:** Verifies credentials against securely hashed auth stores.
- **Google OAuth:** One-tap social sign-in integration.
- **Registration Flow:** Validates email format -> creates AES-encrypted user record -> redirects directly to `/` (Home) upon completion.

### 6.2 Collections Management & Folder Editing
- **Create & Edit Collection Modal:** Customize folder `Name`, select `Color` swatch, choose `Icon`, and set `Priority Flag`.
- **Priority Cadence:** High priority folders highlight with dashed borders and flag indicators.

### 6.3 Link Details Screen (`/save/[id]`)
- **Tags System:** Inline tag addition and removal with colored pills.
- **Notes Editor:** Editable multi-line notes area persisted to cloud storage.
- **Domain & Hero Media:** Custom media header with domain favicon.
- **Action Cluster:**
  - `Open Link`: Opens external link via system browser.
  - `Share`: Generates shareable payload in text, CSV, or ZIP format.
  - `Move`: Re-assigns link to a different collection.
  - `Refresh`: Re-fetches website Open Graph metadata.
  - `Delete`: Soft/hard deletes link entry.

### 6.4 Pop-out Action Cluster
- Long-pressing a collection or link card activates a floating action cluster:
  - **Pencil Icon:** Quick Edit folder/link properties.
  - **Share Icon:** Triggers pop-out share dialog (ZIP / CSV / Formatted Text).
  - **Trash Icon:** Prompts delete confirmation.

### 6.5 Import & Export Engine
- **Export Formats:**
  - **CSV Export:** Generates standardized `.csv` containing URL, Title, Collection, Tags, and Notes.
  - **ZIP Archive Export:** Bundles collection manifest, `.csv`, and `.json` data into a single `.zip` file using `expo-file-system` and `expo-sharing`.
  - **JSON Export:** Structured backup payload for complete data restoration.
- **Import Engine:** Supports CSV, HTML bookmarks, and JSON backup restoration.

### 6.6 Full Settings Page Functionality
All buttons and triggers on `/settings` are fully wired:
- **Preferences:** Haptic feedback toggle, New Save reminders toggle, Dark mode toggle.
- **Data Management:** Export Backup (ZIP/CSV/JSON picker), Restore Backup (File picker), Import Bookmarks.
- **Account Actions:** Delete All Data (with double confirmation dialog).

---

## 7. Quality Assurance & Definition of Done

Each feature implementation must meet the following criteria:
- **TypeScript:** Strict compilation with zero errors (`npm run typecheck`).
- **Web & Native Compatibility:** Runs without layout breaking on iOS, Android, and Web (`npx expo export --platform web`).
- **Persistence Verification:** Data operations reflect instantly in UI state and synchronize with the server/AsyncStorage.
- **Security Validation:** Encryption and HTTPS requirements verified.