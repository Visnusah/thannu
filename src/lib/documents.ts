export type DocumentSection = { heading: string; body: string }
export type AppDocument = { title: string; updated?: string; sections: DocumentSection[] }

// Keep the privacy text in step with what the app does. If cloud sync, sign-in
// or link previews change, this has to change too.
export const documents = {
  guide: {
    title: 'How To',
    sections: [
      { heading: 'Save a link', body: 'Copy a link, tap the paste icon on Home, then pick a collection. You can also make a new collection from the same sheet.' },
      { heading: 'Save from another app', body: 'In Instagram, YouTube, a browser or any other app, tap Share and choose Thannu. On iPhone a small sheet slides up: pick a collection and you stay in the app you were using. If you do not see Thannu, scroll to the end of the row of apps, tap More and turn it on.' },
      { heading: 'Review new saves', body: 'Links stay marked NEW until you have looked at them. Tap "new saves waiting" on Home to go through them one at a time. Swipe left for the next one and right to go back.' },
      { heading: 'Move between links', body: 'Open any link, then swipe left or right to see the others in the same collection.' },
      { heading: 'Pin a link', body: 'Open the link and tap the pin. Pinned links stay at the top of their collection.' },
      { heading: 'Change the image', body: 'Open the link and tap Change image. Pick a photo, or go back to the original image from the site.' },
      { heading: 'Delete a link', body: 'Open the link and tap Delete. If it was a mistake, tap Undo in the message that appears. It stays for 8 seconds.' },
      { heading: 'Check that your links are backed up', body: 'Cloud Sync in Settings shows whether everything is backed up. If something could not be uploaded, tap it to try again. Your links stay on this device meanwhile.' },
      { heading: 'Edit, share or delete a collection', body: 'Press and hold a collection on Home. Links from a deleted collection move to Unsorted.' },
      { heading: 'Back up your library', body: 'In Settings, Export Backup makes a ZIP, JSON or CSV file. Restore from Backup reads the ZIP or JSON again. Import Bookmarks reads files from browsers and other apps.' },
    ],
  },
  privacy: {
    title: 'Privacy Policy',
    updated: '24 December 2026',
    sections: [
      { heading: 'What Thannu keeps', body: 'The links you save, with their titles, descriptions, images, tags and notes, your collections, and your settings.' },
      { heading: 'On your device', body: 'Your library is stored on your device, so it works without a connection. Photos you choose as link images never leave your device unless you export a backup.' },
      { heading: 'Your account and sync', body: 'You sign in with an email address and password through Firebase Authentication, a Google service. Thannu never sees or stores your password. While you are signed in, a copy of your links and collections is kept in a MongoDB Atlas cloud database so you can use them on another device. It is stored under your account number, without your email address.' },
      { heading: 'Link previews', body: 'To show a title and image, your device asks the website you saved for that page. The website sees this like any other visit. YouTube, TikTok and Vimeo links use their public preview service.' },
      { heading: 'What Thannu does not do', body: 'There are no ads, no analytics and no tracking. Your data is not sold or shared.' },
      { heading: 'Deleting your data', body: 'Delete All Data in Settings removes every link and collection from this device and from the cloud. It cannot be undone. Your sign-in account stays until you ask for it to be removed through Send Feedback.' },
    ],
  },
  terms: {
    title: 'Terms of Service',
    updated: '23 December 2026',
    sections: [
      { heading: 'Using Thannu', body: 'Thannu helps you save and organise links for your own use. Use it lawfully, and keep your sign-in details to yourself.' },
      { heading: 'Your content', body: 'What you save stays yours. The pages behind the links belong to their owners, and their own terms apply when you open them.' },
      { heading: 'Other services', body: 'Names and logos such as Instagram, TikTok and YouTube belong to their owners. Thannu is not connected to or endorsed by them.' },
      { heading: 'No guarantee', body: 'Thannu is a student project and is provided as it is. Links can stop working and data can be lost, so export a backup of anything important.' },
      { heading: 'Changes', body: 'These terms may change as the app does. The date above shows the latest version.' },
    ],
  },
} satisfies Record<string, AppDocument>

export type DocumentName = keyof typeof documents
