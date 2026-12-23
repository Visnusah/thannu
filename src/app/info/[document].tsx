import { useLocalSearchParams } from 'expo-router'
import { StyleSheet, View } from 'react-native'

import { Screen, ScreenHeader } from '@/components'
import { Text } from '@/components/ui'
import { documents, type AppDocument, type DocumentName } from '@/lib/documents'

export function generateStaticParams(): { document: string }[] {
  return Object.keys(documents).map((document) => ({ document }))
}

/** How To, Privacy Policy and Terms of Service. */
export default function InfoScreen() {
  const { document } = useLocalSearchParams<{ document: string }>()
  const content: AppDocument | undefined = documents[document as DocumentName]

  return (
    <Screen scroll>
      <ScreenHeader title={content?.title ?? 'Not found'} />
      {content?.updated && (
        <Text variant="caption" style={styles.updated}>Last updated {content.updated}</Text>
      )}
      {content?.sections.map((section) => (
        <View key={section.heading} style={styles.section}>
          <Text style={styles.heading} accessibilityRole="header">{section.heading}</Text>
          <Text variant="bodySmall" style={styles.body}>{section.body}</Text>
        </View>
      ))}
    </Screen>
  )
}

const styles = StyleSheet.create({
  updated: { marginBottom: 20 },
  section: { marginBottom: 24, maxWidth: 620 },
  heading: { fontSize: 17, lineHeight: 24, fontWeight: '700', marginBottom: 6 },
  body: { fontSize: 15, lineHeight: 24 },
})
