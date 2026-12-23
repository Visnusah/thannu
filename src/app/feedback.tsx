import Constants from 'expo-constants'
import * as Linking from 'expo-linking'
import { useRouter } from 'expo-router'
import { useState } from 'react'
import { Platform, Pressable, Share, StyleSheet, TextInput, View } from 'react-native'

import { Screen, ScreenHeader } from '@/components'
import { Sticker, Text } from '@/components/ui'
import { useColors } from '@/hooks'
import { notify, soraFont, spacing, strokeWidth, thannuColors, thannuRadius } from '@/lib'

const KINDS = ['Problem', 'Idea', 'Other'] as const

// Where feedback goes. Without an address the message opens in the share menu.
const FEEDBACK_EMAIL = process.env.EXPO_PUBLIC_FEEDBACK_EMAIL?.trim()

export default function FeedbackScreen() {
  const router = useRouter()
  const colors = useColors()
  const [kind, setKind] = useState<(typeof KINDS)[number]>('Problem')
  const [message, setMessage] = useState('')
  const ready = message.trim().length > 0

  const send = async () => {
    const subject = `Thannu feedback: ${kind}`
    const body = `${message.trim()}\n\nThannu ${Constants.expoConfig?.version ?? ''}, ${Platform.OS} ${Platform.Version ?? ''}`
    try {
      if (FEEDBACK_EMAIL) {
        await Linking.openURL(
          `mailto:${FEEDBACK_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
        )
      } else {
        const result = await Share.share({ title: subject, message: `${subject}\n\n${body}` })
        if (result.action === Share.dismissedAction) return
      }
      router.back()
    } catch {
      notify('Could not open your mail app', 'Set up an email account on this device and try again.')
    }
  }

  return (
    <Screen scroll>
      <ScreenHeader title="Send Feedback" />
      <Text style={styles.label}>What is it about?</Text>
      <View style={styles.kinds}>
        {KINDS.map((item) => (
          <Pressable
            key={item}
            onPress={() => setKind(item)}
            accessibilityRole="radio"
            accessibilityState={{ checked: kind === item }}
            style={[
              styles.kind,
              {
                borderColor: kind === item ? colors.text : colors.border,
                backgroundColor: kind === item ? thannuColors.sun : colors.surface,
              },
            ]}
          >
            <Text style={{ fontWeight: '600', fontSize: 14, color: kind === item ? thannuColors.ink : colors.text }}>
              {item}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={styles.label}>Your message</Text>
      <TextInput
        value={message}
        onChangeText={setMessage}
        multiline
        textAlignVertical="top"
        placeholder={kind === 'Problem' ? 'What happened, and what did you expect?' : 'Tell us more'}
        placeholderTextColor={colors.secondary}
        accessibilityLabel="Your message"
        style={[styles.input, { color: colors.text, borderColor: colors.text, backgroundColor: colors.surface }]}
      />
      <Sticker
        color={ready ? thannuColors.sun : colors.border}
        disabled={!ready}
        onPress={() => void send()}
        faceStyle={styles.send}
      >
        <Text style={{ fontWeight: '700', color: ready ? thannuColors.ink : colors.secondary }}>Send feedback</Text>
      </Sticker>
    </Screen>
  )
}

const styles = StyleSheet.create({
  label: { fontSize: 15, fontWeight: '600', marginBottom: spacing.sm },
  kinds: { flexDirection: 'row', gap: spacing.sm, marginBottom: 24 },
  kind: {
    flex: 1,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.sm,
  },
  input: {
    minHeight: 180,
    padding: 14,
    paddingTop: 14,
    borderWidth: strokeWidth.chip,
    borderRadius: thannuRadius.md,
    fontSize: 15,
    lineHeight: 22,
    fontFamily: soraFont.regular,
    marginBottom: 20,
  },
  send: { height: 54, alignItems: 'center', justifyContent: 'center' },
})
