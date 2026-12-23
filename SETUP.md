# Thannu setup: Firebase and MongoDB Atlas

You fill in two files. Neither is uploaded to GitHub.

| File | What goes in it | Who can see it |
|---|---|---|
| `.env.local` (project folder) | Firebase config, server address | Everyone who has the app. These values are public by design |
| `server/.env` | MongoDB connection string, Firebase project ID | Only you. **Contains your database password** |

```
Phone ── email + password ──> Firebase        checks the password, returns a token
Phone ── token + links ─────> Thannu server   checks the token (the server/ folder)
                                   └────────> MongoDB Atlas
```

The app cannot talk to MongoDB directly, because the database password would then
be inside every copy of the app. The small server keeps it private.

You need [Node.js](https://nodejs.org) 22.24 or newer. Check with `node -v`.

---

## Step 1: Firebase (sign-in)

### Create the project

1. Open the [Firebase console](https://console.firebase.google.com) and create a
   project, or open the one you have. Google Analytics is not needed.
2. Open **Authentication** and click **Get started**.
3. Under **Sign-in method**, choose **Email/Password**, turn on the first switch
   and save. Leave "Email link" off.

### Get the config

1. Click the gear icon, then **Project settings**.
2. Under **Your apps**, click the **Web** icon (`</>`), give the app a name and
   register it. Use the Web app for iPhone and Android too.
3. Firebase shows a `firebaseConfig` block. You can find it again on this page.

### Paste it

Create your own copy of the template. Skip this if you already have a
`.env.local`, because it would overwrite it:

```bash
cp -n .env.example .env.local
```

Open `.env.local` and copy each value, without quotes or commas:

| In `firebaseConfig` | In `.env.local` |
|---|---|
| `apiKey` | `EXPO_PUBLIC_FIREBASE_API_KEY` |
| `authDomain` | `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` |
| `projectId` | `EXPO_PUBLIC_FIREBASE_PROJECT_ID` |
| `storageBucket` | `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET` |
| `messagingSenderId` | `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` |
| `appId` | `EXPO_PUBLIC_FIREBASE_APP_ID` |

All six are needed. If your old file has other lines, such as ones for a previous
database, delete them.

---

## Step 2: MongoDB Atlas (database)

### Create the database

1. Sign in to [MongoDB Atlas](https://cloud.mongodb.com) and create a cluster.
   The **Free** one is enough.
2. **Create a database user.** Atlas asks for this when you first click
   **Connect**; later it is under **Database Access**. Click **Autogenerate Secure
   Password** and copy the password. This is not your Atlas login.
   For more safety, give this user the role **Read and write to any database**
   instead of Atlas admin.
3. **Allow your computer to connect.** Under **Network Access**, click **Add IP
   Address**, then **Add Current IP Address**. Do this again when you change Wi-Fi.

### Get the connection string

1. On your cluster, click **Connect**, then **Drivers**.
2. Copy the string that starts with `mongodb+srv://`.
3. Replace `<db_password>`, including the `<` and `>`, with the password from above.
   If you chose your own password and it has characters such as `@ : / ? # %`,
   either pick one with only letters and numbers or
   [encode it](https://www.mongodb.com/docs/atlas/troubleshoot-connection/#special-characters-in-connection-string-password).

### Paste it

```bash
cp -n server/.env.example server/.env
```

Open `server/.env`:

| Name | Value |
|---|---|
| `MONGODB_URI` | The connection string, with the password filled in |
| `MONGODB_DB` | Keep `thannu` |
| `FIREBASE_PROJECT_ID` | Same as `EXPO_PUBLIC_FIREBASE_PROJECT_ID` |
| `PORT` | Keep `4000` |

You do not have to create tables. The server does that on its first start.

---

## Step 3: Run it

Install once:

```bash
npm install
```

```bash
npm run server:install
```

Then use two terminals. First the server:

```bash
npm run server
```

It should say `Connected to MongoDB. Thannu server is running on port 4000.`

Then the app:

```bash
npx expo start --go --clear
```

Scan the QR code with a phone on the **same Wi-Fi**. The app finds the server on
your computer by itself, so `EXPO_PUBLIC_API_URL` stays empty.

### Check that it works

1. Create an account in the app. It appears in Firebase under
   **Authentication > Users**.
2. Save a link. It appears in Atlas under **Browse Collections > thannu > links**.

Expo reads `.env.local` only when it starts, so restart it with `--clear` after
every change. Restart the server after changing `server/.env`.

---

## Step 4: Put the server online

Needed when the app has to work without your computer, for example in an EAS
build. Any host that runs Node works. With [Render](https://render.com):

1. Click **New > Web Service** and choose this GitHub repository.
2. Fill in:

   | Field | Value |
   |---|---|
   | Root Directory | `server` |
   | Build Command | `npm install` |
   | Start Command | `npm start` |
   | Instance Type | Free |

3. Add the environment variables `MONGODB_URI`, `MONGODB_DB` and
   `FIREBASE_PROJECT_ID`, with the same values as in `server/.env`. Leave out
   `PORT`; Render sets it.
4. In Atlas, under **Network Access**, allow Render to connect. Its addresses are
   listed in the service's **Connect** menu under **Outbound**. Allowing `0.0.0.0/0`
   also works, but then only the database password protects your data.
5. Deploy, then open `https://your-server.onrender.com/health`. It should show
   `{"ok":true}`.

Free Render servers sleep when nobody uses them, so the first sync after a break
can take about a minute.

### Tell the app

For a build made with EAS, add the server address and the six Firebase values as
environment variables on [expo.dev](https://expo.dev) (your project >
**Environment variables**), for the environment you build with:

```
EXPO_PUBLIC_API_URL=https://your-server.onrender.com
```

A released app only accepts an address that starts with `https://`. To use the
online server while developing too, put the same line in `.env.local`.

---

## If something goes wrong

Sync problems show up in the Expo terminal as `[useCloudSync] Sync failed: ...`.
Links stay on the phone meanwhile and upload once it works.

| What you see | What to do |
|---|---|
| "Authentication is unavailable until this Expo build has Firebase configuration" | One of the six Firebase values is empty, or Expo was not restarted |
| "Email sign-in is turned off" | Turn on Email/Password (step 1) |
| "The Firebase API key is not right" | Copy `apiKey` again, without quotes |
| Server: `MONGODB_URI is missing` | `server/.env` does not exist or the line is empty |
| Server: `bad auth` or `Authentication failed` | Wrong database password. Set a new one under Database Access |
| Server: `ENOTFOUND` or `querySrv` | The cluster address in the connection string is wrong or incomplete |
| Server: timed out or `Could not connect to any servers` | Your IP address is not allowed. See Network Access (step 2) |
| Sync failed: `Network request failed` | The server is not running, the phone is on another Wi-Fi, or a firewall blocks port 4000 |
| Sync failed: "belongs to another Firebase project" | `FIREBASE_PROJECT_ID` in `server/.env` is not the app's project ID |

---

## Keep these private

- Never commit `.env.local` or `server/.env`. Git already ignores both.
- Never put the MongoDB connection string in `.env.local`, or in any name that
  starts with `EXPO_PUBLIC_`. Those values can be read from the app.
- If the connection string ever leaks, change that user's password in Atlas under
  **Database Access**, then update `server/.env` and your host.
