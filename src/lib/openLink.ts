import * as Linking from 'expo-linking'
import { Platform } from 'react-native'
import * as WebBrowser from 'expo-web-browser'

import { notify } from '@/lib/dialog'
import { thannuColors } from '@/lib/theme'
import { useSettingsStore } from '@/stores/settingsStore'

/**
 * Open a saved link. With "Use In-App Browser" on, the page slides up in a
 * browser sheet over Thannu; closing it lands back on the same screen.
 */
export async function openLink(url: string): Promise<void> {
  try {
    if (Platform.OS !== 'web' && useSettingsStore.getState().inAppBrowser) {
      await WebBrowser.openBrowserAsync(url, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        controlsColor: thannuColors.ink,
        toolbarColor: thannuColors.sun,
        enableBarCollapsing: true,
      })
      return
    }
    await Linking.openURL(url)
  } catch (error) {
    console.warn('[openLink] Could not open link:', error)
    notify('Unable to open link', 'Check your connection and try again.')
  }
}
