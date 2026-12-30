import { Ionicons } from '@expo/vector-icons'
import Constants from 'expo-constants'
import * as Haptics from 'expo-haptics'
import { useRouter } from 'expo-router'
import * as Updates from 'expo-updates'
import { useState, type ReactNode } from 'react'
import { ActivityIndicator, Platform, Pressable, StyleSheet, Switch, View } from 'react-native'

import { ActionSheet, Screen, ScreenHeader } from '@/components'
import { ScreenErrorBoundary } from '@/components/error'
import { Text } from '@/components/ui'
import { syncNow, useAuth, useColors, useIsDark, useLibraryActions } from '@/hooks'
import { APP_NAME, confirm, notify, spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'
import { pickFile } from '@/lib/files'
import { exportLibrary, importLibrary, type ExportFormat } from '@/services/backup'
import { parseImport, type ImportData } from '@/services/backupFormat'
import { getFirebaseErrorMessage, signOut } from '@/services/firebase'
import { requestReminderPermission } from '@/services/reminders'
import { isCloudConfigured } from '@/services/api'
import { useLinksStore, useSettingsStore, useSyncStore, useThemeStore, useUnsyncedCount } from '@/stores'

/** "1.0.0", with the date of the last update the app received since it was installed. */
function versionLabel(): string {
  const version = Constants.expoConfig?.version ?? '1.0.0'
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return version
  const date = Updates.createdAt.toLocaleString([], {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
  return `${version}, updated ${date}`
}

const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`

function SettingsScreenContent() {
  const router = useRouter()
  const isDark = useIsDark()
  const { user } = useAuth()
  const { deleteAllData } = useLibraryActions()
  const settings = useSettingsStore()
  const setThemeMode = useThemeStore((state) => state.setMode)
  const linkCount = useLinksStore((state) => state.links.length)
  const sync = useSyncStore()
  const unsynced = useUnsyncedCount()

  const [busy, setBusy] = useState<'export' | 'restore' | 'import' | 'delete' | null>(null)
  const [exportOpen, setExportOpen] = useState(false)
  const [restoring, setRestoring] = useState<ImportData | null>(null)

  const syncInBackground = () => {
    if (user) syncNow(user.uid).catch((error) => console.warn('[Settings] Sync failed:', error))
  }

  const changeReminders = async (enabled: boolean) => {
    settings.setNewSaveReminders(enabled)
    if (!enabled) return
    if ((await requestReminderPermission()) === 'denied') {
      settings.setNewSaveReminders(false)
      notify('Notifications are off', 'Allow notifications for Thannu in your phone settings, then turn this on again.')
    }
  }

  const runExport = async (format: ExportFormat) => {
    setBusy('export')
    try {
      await exportLibrary(format)
    } catch (error) {
      console.warn('[Settings] Export failed:', error)
      notify('Export failed', 'The backup file could not be created. Try again.')
    } finally {
      setBusy(null)
    }
  }

  const readFile = async (kind: 'restore' | 'import'): Promise<ImportData | null> => {
    setBusy(kind)
    try {
      const file = await pickFile(kind === 'restore' ? ['zip', 'json'] : ['zip', 'json', 'html', 'htm', 'csv'])
      if (!file) return null
      const data = parseImport(file.bytes)
      if (kind === 'restore' && !data.isBackup) {
        notify('Not a Thannu backup', `${file.name} was made by another app. Use Import Bookmarks for it.`)
        return null
      }
      if (data.links.length === 0 && data.collections.length === 0) {
        notify('No links found', `${file.name} does not contain any web links.`)
        return null
      }
      return data
    } catch (error) {
      console.warn('[Settings] Could not read file:', error)
      notify('Could not read that file', error instanceof Error ? error.message : 'Pick another file and try again.')
      return null
    } finally {
      setBusy(null)
    }
  }

  const applyImport = (data: ImportData, mode: 'merge' | 'replace') => {
    try {
      const { added, skipped, newCollections } = importLibrary(data, mode)
      syncInBackground()
      notify(
        added > 0 ? `${plural(added, 'link')} added` : 'Nothing new to add',
        [
          newCollections > 0 && `${plural(newCollections, 'new collection')}.`,
          skipped > 0 && `${plural(skipped, 'link')} already in your library.`,
        ].filter(Boolean).join(' ') || undefined
      )
    } catch (error) {
      console.warn('[Settings] Import failed:', error)
      notify('Import failed', 'Your library was not changed. Try the file again.')
    }
  }

  const replaceLibrary = async (data: ImportData) => {
    const confirmed = await confirm({
      title: 'Replace your library?',
      message: `Your ${plural(linkCount, 'link')} will be deleted and replaced with ${data.links.length} from the backup.`,
      confirmLabel: 'Replace',
      destructive: true,
    })
    if (confirmed) applyImport(data, 'replace')
  }

  const importBookmarks = async () => {
    const data = await readFile('import')
    if (!data) return
    const confirmed = await confirm({
      title: `Import ${plural(data.links.length, 'link')}?`,
      message: data.collections.length > 0
        ? `Sorted into ${plural(data.collections.length, 'collection')}. Links you already have are skipped.`
        : 'Saved to Unsorted. Links you already have are skipped.',
      confirmLabel: 'Import',
    })
    if (confirmed) applyImport(data, 'merge')
  }

  const deleteEverything = async () => {
    const first = await confirm({
      title: 'Delete all data?',
      message: 'This removes every link, collection, tag and note from this device and from the cloud.',
      confirmLabel: 'Continue',
      destructive: true,
    })
    if (!first) return
    const second = await confirm({
      title: 'Are you sure?',
      message: `${plural(linkCount, 'link')} will be gone for good. This cannot be undone.`,
      confirmLabel: 'Delete everything',
      destructive: true,
    })
    if (!second) return
    setBusy('delete')
    try {
      await deleteAllData()
      if (settings.hapticsEnabled) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      notify('All data deleted', 'Your library is empty.')
    } catch (error) {
      console.warn('[Settings] Delete all failed:', error)
      notify('Nothing was deleted', 'The cloud copy could not be reached. Check your connection and try again.')
    } finally {
      setBusy(null)
    }
  }

  const logOut = async () => {
    const confirmed = await confirm({
      title: 'Sign out?',
      message: 'Your library stays on this device for when you sign in again.',
      confirmLabel: 'Sign out',
      destructive: true,
    })
    if (!confirmed) return
    try {
      await signOut()
    } catch (error) {
      notify('Could not sign out', getFirebaseErrorMessage(error))
    }
  }

  const failed = sync.error !== null
  const waiting = `${plural(unsynced, 'change')} not backed up.`
  const syncStatus = !isCloudConfigured
    ? 'Off. Your links are only on this device.'
    : sync.syncing
      ? 'Syncing…'
      : sync.error !== null
        ? `${unsynced > 0 ? waiting : 'Could not sync.'} ${sync.error} Tap to try again.`
        : unsynced > 0
          ? `${waiting} Tap to sync now.`
          : sync.lastSyncedAt
            ? `Everything is backed up. Checked at ${new Date(sync.lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            : 'Waiting to sync'

  return (
    <Screen scroll>
      <ScreenHeader title="Settings" />

      <Section title="Preferences">
        <ToggleRow
          icon="pulse-outline"
          title="Haptic Feedback"
          subtitle="Vibrate for actions and selections"
          value={settings.hapticsEnabled}
          onValueChange={(value) => {
            settings.setHapticsEnabled(value)
            if (value) void Haptics.impactAsync()
          }}
        />
        {Platform.OS !== 'web' && (
          <>
            <ToggleRow
              icon="notifications-outline"
              title="New Save Reminders"
              subtitle={`Daily at ${settings.digestTime} while saves are waiting`}
              value={settings.newSaveReminders}
              onValueChange={(value) => void changeReminders(value)}
            />
            <ToggleRow
              icon="compass-outline"
              title="Use In-App Browser"
              subtitle="Read web pages without leaving Thannu"
              value={settings.inAppBrowser}
              onValueChange={settings.setInAppBrowser}
            />
          </>
        )}
        <ToggleRow
          icon="moon-outline"
          title="Dark Mode"
          value={isDark}
          onValueChange={(value) => setThemeMode(value ? 'dark' : 'light')}
        />
      </Section>

      <Section title="Your data">
        <SettingsRow
          icon={failed ? 'cloud-offline-outline' : 'cloud-done-outline'}
          title="Cloud Sync"
          subtitle={syncStatus}
          danger={failed}
          busy={sync.syncing}
          disabled={!isCloudConfigured}
          onPress={syncInBackground}
        />
        <SettingsRow
          icon="share-outline"
          title="Export Backup"
          subtitle={
            settings.lastBackupAt
              ? `Last backup ${new Date(settings.lastBackupAt).toLocaleDateString()}`
              : 'All collections and links in one file'
          }
          busy={busy === 'export'}
          onPress={() => setExportOpen(true)}
        />
        <SettingsRow
          icon="cloud-download-outline"
          title="Restore from Backup"
          subtitle="From a Thannu .zip or .json file"
          busy={busy === 'restore'}
          onPress={() => void readFile('restore').then(setRestoring)}
        />
        <SettingsRow
          icon="bookmarks-outline"
          title="Import Bookmarks"
          subtitle="From other apps: .zip, .json, .html or .csv"
          busy={busy === 'import'}
          onPress={() => void importBookmarks()}
        />
      </Section>

      <Section title="Support">
        <SettingsRow icon="book-outline" title="How To" onPress={() => router.push('/info/guide')} />
        <SettingsRow icon="chatbubble-ellipses-outline" title="Send Feedback" onPress={() => router.push('/feedback')} />
        <SettingsRow icon="lock-closed-outline" title="Privacy Policy" onPress={() => router.push('/info/privacy')} />
        <SettingsRow icon="document-text-outline" title="Terms of Service" onPress={() => router.push('/info/terms')} />
      </Section>

      <Section title="Account">
        <SettingsRow
          icon="log-out-outline"
          title="Sign Out"
          subtitle={user?.email ?? undefined}
          onPress={() => void logOut()}
        />
        <SettingsRow
          icon="trash-outline"
          title="Delete All Data"
          subtitle="Erase every link and collection"
          danger
          busy={busy === 'delete'}
          onPress={() => void deleteEverything()}
        />
      </Section>

      <View style={styles.about}>
        <Text style={styles.aboutName}>{APP_NAME}</Text>
        <Text variant="caption" style={styles.aboutText}>न छरियोस् सामान, न अड्कियोस् काम; समयमै थान्को लगाउनु नै सफलताको नाम!</Text>
        <Text variant="caption">Version {versionLabel()}</Text>
      </View>

      <ActionSheet
        visible={exportOpen}
        title="Export Backup"
        onClose={() => setExportOpen(false)}
        actions={[
          { icon: 'archive-outline', label: 'ZIP', detail: 'Everything, with your own images', onPress: () => void runExport('zip') },
          { icon: 'code-slash-outline', label: 'JSON', detail: 'Links and collections, can be restored', onPress: () => void runExport('json') },
          { icon: 'grid-outline', label: 'CSV', detail: 'For Excel or Google Sheets', onPress: () => void runExport('csv') },
        ]}
      />
      <ActionSheet
        visible={restoring !== null}
        title="Restore from Backup"
        subtitle={restoring ? `${plural(restoring.links.length, 'link')} in ${plural(restoring.collections.length, 'collection')}` : undefined}
        onClose={() => setRestoring(null)}
        actions={
          restoring
            ? [
                { icon: 'git-merge-outline', label: 'Add to my library', detail: 'Keeps what you have, adds what is missing', onPress: () => applyImport(restoring, 'merge') },
                { icon: 'swap-horizontal-outline', label: 'Replace my library', detail: 'Deletes what you have first', destructive: true, onPress: () => void replaceLibrary(restoring) },
              ]
            : []
        }
      />
    </Screen>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const colors = useColors()
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      <View style={[styles.group, { borderColor: colors.text, backgroundColor: colors.surface }]}>{children}</View>
    </View>
  )
}

type RowProps = {
  icon: keyof typeof Ionicons.glyphMap
  title: string
  subtitle?: string
  danger?: boolean
}

function RowBody({ icon, title, subtitle, danger }: RowProps) {
  const colors = useColors()
  const color = danger ? colors.danger : colors.text
  return (
    <>
      <Ionicons name={icon} size={24} color={color} />
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color }]}>{title}</Text>
        {subtitle && <Text variant="caption">{subtitle}</Text>}
      </View>
    </>
  )
}

function SettingsRow({
  busy = false,
  disabled = false,
  onPress,
  ...body
}: RowProps & { busy?: boolean; disabled?: boolean; onPress: () => void }) {
  const colors = useColors()
  return (
    <Pressable
      onPress={onPress}
      disabled={busy || disabled}
      accessibilityRole="button"
      accessibilityState={{ busy, disabled }}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.border },
        pressed && { backgroundColor: colors.border },
      ]}
    >
      <RowBody {...body} />
      {busy ? (
        <ActivityIndicator color={colors.text} />
      ) : disabled ? null : (
        <Ionicons name="chevron-forward" size={20} color={colors.secondary} />
      )}
    </Pressable>
  )
}

function ToggleRow({
  value,
  onValueChange,
  ...body
}: RowProps & { value: boolean; onValueChange: (value: boolean) => void }) {
  const colors = useColors()
  return (
    <View style={[styles.row, { borderBottomColor: colors.border }]}>
      <RowBody {...body} />
      <Switch
        value={value}
        onValueChange={onValueChange}
        accessibilityLabel={body.title}
        trackColor={{ false: colors.border, true: thannuColors.mint }}
        thumbColor="#FFFFFF"
        ios_backgroundColor={colors.border}
      />
    </View>
  )
}

export default function SettingsScreen() {
  return (
    <ScreenErrorBoundary screenName="Settings">
      <SettingsScreenContent />
    </ScreenErrorBoundary>
  )
}

const styles = StyleSheet.create({
  section: { marginBottom: 26 },
  sectionTitle: { fontSize: 15, lineHeight: 21, fontWeight: '700', marginBottom: 10 },
  group: { borderWidth: strokeWidth.card, borderRadius: thannuRadius.md, overflow: 'hidden' },
  // The last row's divider hides under the group's outline.
  row: {
    minHeight: 66,
    marginBottom: -1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  rowText: { flex: 1 },
  rowTitle: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  about: { alignItems: 'center', gap: 4, paddingVertical: spacing.md },
  aboutName: { fontSize: 18, lineHeight: 28, fontWeight: '700' },
  aboutText: { fontSize: 13, lineHeight: 22 },
})
