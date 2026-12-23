const fs = require('fs')
const path = require('path')
const { withDangerousMod } = require('expo/config-plugins')
const plist = require('@expo/plist').default

const EXTENSION_FOLDER = 'expo-sharing-extension'
const SOURCE = path.join(__dirname, '..', 'targets', 'share-popup', 'ShareIntoViewController.swift')

/**
 * expo-sharing creates an iOS share extension that immediately opens the whole
 * app. This swaps its view controller for our own popup, which saves the link
 * without leaving the app the user was in.
 *
 * List this BEFORE "expo-sharing" in app.json: config plugins run last to
 * first, and the extension's files have to exist by the time this runs.
 */
module.exports = function withSharePopup(config, { displayName = 'Thannu' } = {}) {
  return withDangerousMod(config, [
    'ios',
    (config) => {
      const folder = path.join(config.modRequest.platformProjectRoot, EXTENSION_FOLDER)
      const controller = path.join(folder, 'ShareIntoViewController.swift')
      if (!fs.existsSync(controller)) {
        throw new Error(
          'withSharePopup: the expo-sharing extension was not generated. Keep "./plugins/withSharePopup" before "expo-sharing" in app.json.'
        )
      }
      fs.copyFileSync(SOURCE, controller)

      // Name under the icon in the share menu.
      const infoPath = path.join(folder, 'Info.plist')
      const info = plist.parse(fs.readFileSync(infoPath, 'utf8'))
      info.CFBundleDisplayName = displayName
      fs.writeFileSync(infoPath, plist.build(info))
      return config
    },
  ])
}
