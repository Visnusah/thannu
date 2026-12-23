import { Directory, File, Paths } from 'expo-file-system'
import * as Sharing from 'expo-sharing'
import { Platform } from 'react-native'

const IMAGE_FOLDER = 'link-images'
const isWeb = Platform.OS === 'web'

// iOS moves the app's container on every update, so only file names are stored
// and the full path is worked out when an image is shown.
function imageFolder(): Directory {
  const folder = new Directory(Paths.document, IMAGE_FOLDER)
  if (!folder.exists) folder.create({ intermediates: true })
  return folder
}

/** Turn a stored custom image value into something an <Image> can load. */
export function resolveCustomImage(value: string | null | undefined): string | null {
  if (!value) return null
  if (isWeb || value.startsWith('data:')) return value
  return new File(Paths.document, IMAGE_FOLDER, value).uri
}

/** Copy a picked photo into the app so it survives the photo being deleted. */
export function storeCustomImage(linkId: string, sourceUri: string): string {
  const extension = /\.(png|webp|gif|heic)(\?|$)/i.exec(sourceUri)?.[1]?.toLowerCase() ?? 'jpg'
  const name = `${linkId}-${Date.now().toString(36)}.${extension}`
  new File(sourceUri).copy(new File(imageFolder(), name))
  return name
}

export function writeCustomImage(name: string, bytes: Uint8Array): string {
  const safeName = name.replace(/[^\w.-]/g, '_')
  const file = new File(imageFolder(), safeName)
  if (file.exists) file.delete()
  file.create()
  file.write(bytes)
  return safeName
}

export async function readCustomImage(name: string): Promise<Uint8Array | null> {
  if (isWeb || name.startsWith('data:')) return null
  const file = new File(Paths.document, IMAGE_FOLDER, name)
  return file.exists ? file.bytes() : null
}

export function deleteCustomImage(value: string | null | undefined): void {
  if (!value || isWeb || value.startsWith('data:')) return
  const file = new File(Paths.document, IMAGE_FOLDER, value)
  if (file.exists) file.delete()
}

/** Hand a generated file to the share sheet (or download it on web). */
export async function shareFile(name: string, mimeType: string, data: Uint8Array | string): Promise<void> {
  if (isWeb) {
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type: mimeType }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = name
    anchor.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    return
  }
  const file = new File(Paths.cache, name)
  if (file.exists) file.delete()
  file.create()
  file.write(data)
  await Sharing.shareAsync(file.uri, { mimeType, dialogTitle: name })
}

export type PickedFile = { name: string; bytes: Uint8Array }

/** Let the user choose one file. Resolves null when they cancel. */
export async function pickFile(extensions: string[]): Promise<PickedFile | null> {
  if (isWeb) {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = extensions.map((item) => `.${item}`).join(',')
      input.onchange = () => {
        const file = input.files?.[0]
        if (!file) return resolve(null)
        file
          .arrayBuffer()
          .then((buffer) => resolve({ name: file.name, bytes: new Uint8Array(buffer) }))
          .catch(reject)
      }
      input.addEventListener('cancel', () => resolve(null))
      input.click()
    })
  }
  // Exports often arrive with a generic MIME type, so accept any file here and
  // let the importer explain when the contents are not usable.
  const picked = await File.pickFileAsync()
  if (picked.canceled) return null
  return { name: picked.result.name, bytes: await picked.result.bytes() }
}
