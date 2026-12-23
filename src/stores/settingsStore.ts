import AsyncStorage from '@react-native-async-storage/async-storage'
import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export type CollectionSort = 'oldest' | 'newest' | 'name' | 'saves' | 'priority'

type SettingsState = {
  hapticsEnabled: boolean
  remindersEnabled: boolean
  newSaveReminders: boolean
  priorityNudges: boolean
  digestTime: string // HH:mm
  quietHoursStart: string | null
  quietHoursEnd: string | null
  /** Open links in a browser sheet inside Thannu instead of leaving the app. */
  inAppBrowser: boolean
  collectionSort: CollectionSort
  lastBackupAt: number | null
  /** Firebase uid whose library is currently in the local stores. */
  libraryOwnerId: string | null
  /** Cloud database that `synced` refers to. See RemoteLibrary.libraryId. */
  cloudLibraryId: string | null
}

type SettingsActions = {
  setHapticsEnabled: (v: boolean) => void
  setRemindersEnabled: (v: boolean) => void
  setNewSaveReminders: (v: boolean) => void
  setPriorityNudges: (v: boolean) => void
  setDigestTime: (v: string) => void
  setQuietHoursStart: (v: string | null) => void
  setQuietHoursEnd: (v: string | null) => void
  setInAppBrowser: (v: boolean) => void
  setCollectionSort: (v: CollectionSort) => void
  setLastBackupAt: (v: number | null) => void
}

export const useSettingsStore = create<SettingsState & SettingsActions>()(
  persist(
    (set) => ({
      hapticsEnabled: true,
      remindersEnabled: true,
      newSaveReminders: true,
      priorityNudges: true,
      digestTime: '09:00',
      quietHoursStart: '22:00',
      quietHoursEnd: '08:00',
      inAppBrowser: true,
      collectionSort: 'oldest',
      lastBackupAt: null,
      libraryOwnerId: null,
      cloudLibraryId: null,

      setHapticsEnabled: (hapticsEnabled) => set({ hapticsEnabled }),
      setRemindersEnabled: (remindersEnabled) => set({ remindersEnabled }),
      setNewSaveReminders: (newSaveReminders) => set({ newSaveReminders }),
      setPriorityNudges: (priorityNudges) => set({ priorityNudges }),
      setDigestTime: (digestTime) => set({ digestTime }),
      setQuietHoursStart: (quietHoursStart) => set({ quietHoursStart }),
      setQuietHoursEnd: (quietHoursEnd) => set({ quietHoursEnd }),
      setInAppBrowser: (inAppBrowser) => set({ inAppBrowser }),
      setCollectionSort: (collectionSort) => set({ collectionSort }),
      setLastBackupAt: (lastBackupAt) => set({ lastBackupAt }),
    }),
    {
      name: 'settings-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
)
