import { useState } from 'react'
import { View, Text, TouchableOpacity, Alert, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { useSetup } from '../../context/SetupContext'
import { useTheme } from '../../context/ThemeContext'
import { syncSupported } from '../../lib/icloudSync'

export default function Welcome() {
  const { finishWelcome } = useSetup()
  const { theme } = useTheme()
  const router    = useRouter()
  const [busy, setBusy] = useState(false)

  async function begin() {
    setBusy(true)
    try {
      await finishWelcome()   // WelcomeGuard then opens the app
    } catch (err) {
      Alert.alert('Error', err.message)
      setBusy(false)
    }
  }

  return (
    <View style={[s.screen, { backgroundColor: theme.bg0 }]}>
      <Text style={s.emoji}>🎞️</Text>
      <Text style={[s.title, { color: theme.text }]}>ReelFeel</Text>
      <View style={[s.underline, { backgroundColor: theme.red }]} />
      <Text style={[s.subtitle, { color: theme.gold }]}>your feelings, your films.</Text>
      <Text style={[s.body, { color: theme.textSub }]}>
        {syncSupported
          ? 'No account needed. Your diary stays on this phone and in your own iCloud.'
          : 'No account needed. Your diary stays on this phone.'}
      </Text>

      <TouchableOpacity accessibilityRole="button" onPress={begin} disabled={busy} style={[s.btn, { backgroundColor: theme.red }]}>
        <Text style={s.btnText}>Start my diary</Text>
      </TouchableOpacity>
      <TouchableOpacity accessibilityRole="button" onPress={() => router.push('/(auth)/login')} style={s.link}>
        <Text style={[s.linkText, { color: theme.gold }]}>I had an account before</Text>
      </TouchableOpacity>
    </View>
  )
}

const s = StyleSheet.create({
  screen:    { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26 },
  emoji:     { fontSize: 54, marginBottom: 6 },
  title:     { fontSize: 42, fontWeight: '900', letterSpacing: -1.5 },
  underline: { height: 4, width: 80, borderRadius: 2, marginTop: 6, marginBottom: 10 },
  subtitle:  { fontSize: 13, fontStyle: 'italic', fontWeight: '500' },
  body:      { fontSize: 14, lineHeight: 21, textAlign: 'center', marginTop: 36, marginBottom: 28 },
  btn:       { alignSelf: 'stretch', borderRadius: 6, paddingVertical: 15, alignItems: 'center' },
  btnText:   { color: '#fff', fontWeight: '900', fontSize: 16, letterSpacing: 0.5 },
  link:      { paddingVertical: 18 },
  linkText:  { fontSize: 14, fontWeight: '700' },
})
