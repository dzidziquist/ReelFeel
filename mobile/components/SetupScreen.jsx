import { View, Text, TouchableOpacity, ActivityIndicator, StyleSheet } from 'react-native'
import { useSetup } from '../context/SetupContext'
import { useTheme } from '../context/ThemeContext'

/** Shown instead of the app until the diary on this phone is ready. */
export default function SetupScreen() {
  const { phase, error, start, skipImport } = useSetup()
  const { theme } = useTheme()

  if (phase === 'loading') {
    return (
      <View style={[s.screen, { backgroundColor: theme.bg0 }]}>
        <ActivityIndicator size="large" color={theme.red} />
      </View>
    )
  }

  const importing = phase === 'importing'
  const title = {
    importing:    'Moving your diary to this phone',
    importFailed: 'Your diary has not moved yet',
    openFailed:   'Your diary could not be opened',
  }[phase]
  const body = {
    importing:    'ReelFeel no longer needs a login. This happens once.',
    importFailed: `${error}\n\nNothing is lost: your diary is still in your old account.`,
    openFailed:   error,
  }[phase]

  return (
    <View style={[s.screen, { backgroundColor: theme.bg0 }]}>
      <Text style={s.emoji}>🎞️</Text>
      <Text style={[s.title, { color: theme.text }]}>{title}</Text>
      <Text style={[s.body, { color: theme.textSub }]}>{body}</Text>
      {importing ? <ActivityIndicator size="large" color={theme.red} /> : (
        <TouchableOpacity accessibilityRole="button" onPress={start} style={[s.btn, { backgroundColor: theme.red }]}>
          <Text style={s.btnText}>Try again</Text>
        </TouchableOpacity>
      )}
      {phase === 'importFailed' && (
        <TouchableOpacity accessibilityRole="button" onPress={skipImport} style={s.link}>
          <Text style={[s.linkText, { color: theme.gold }]}>Move it later</Text>
        </TouchableOpacity>
      )}
    </View>
  )
}

const s = StyleSheet.create({
  screen:   { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 },
  emoji:    { fontSize: 54, marginBottom: 12 },
  title:    { fontSize: 22, fontWeight: '900', textAlign: 'center', marginBottom: 10 },
  body:     { fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 28 },
  btn:      { alignSelf: 'stretch', borderRadius: 6, paddingVertical: 15, alignItems: 'center' },
  btnText:  { color: '#fff', fontWeight: '900', fontSize: 16 },
  link:     { paddingVertical: 16 },
  linkText: { fontSize: 14, fontWeight: '700' },
})
