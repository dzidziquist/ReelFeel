import { useState } from 'react'
import {
  View, Text, TextInput, TouchableOpacity,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, StyleSheet,
} from 'react-native'
import { useRouter } from 'expo-router'
import { useSetup } from '../../context/SetupContext'
import { signIn } from '../../lib/oldAccount'
import { useTheme } from '../../context/ThemeContext'

export default function Login() {
  const { importDiary } = useSetup()
  const router     = useRouter()
  const { theme }  = useTheme()

  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [error, setError]       = useState('')
  const [loading, setLoading]   = useState(false)

  async function handleLogin() {
    if (!email || !password) { setError('Fill in all fields.'); return }
    if (!/\S+@\S+\.\S+/.test(email)) { setError('Please enter a valid email address.'); return }
    setError('')
    setLoading(true)
    try {
      await signIn({ email, password })
      await importDiary()
      router.dismissTo('/(tabs)')
    } catch (err) {
      setError(err.message || 'Could not bring your diary over.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <KeyboardAvoidingView style={[s.flex, { backgroundColor: theme.bg0 }]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.inner}>

          <View style={s.logoWrap}>
            <Text style={s.logoEmoji}>🎞️</Text>
            <Text style={[s.title, { color: theme.text }]}>ReelFeel</Text>
            <View style={[s.titleUnderline, { backgroundColor: theme.red }]} />
            <Text style={[s.subtitle, { color: theme.gold }]}>bring your old diary over.</Text>
          </View>

          <Text style={[s.intro, { color: theme.textSub }]}>
            Sign in once to copy your diary and watchlist onto this phone. After that, ReelFeel needs no login.
          </Text>

          {error ? (
            <View style={[s.errorBox, { borderColor: theme.red, backgroundColor: theme.bg1 }]}>
              <Text style={[s.errorText, { color: theme.red }]}>✕  {error}</Text>
            </View>
          ) : null}

          <Text style={[s.label, { color: theme.textSub }]}>Email</Text>
          <TextInput
            style={[s.input, { backgroundColor: theme.bg1, borderColor: theme.text, color: theme.text }]}
            placeholder="you@example.com"
            placeholderTextColor={theme.textMut}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
            value={email}
            onChangeText={setEmail}
          />

          <Text style={[s.label, { color: theme.textSub }]}>Password</Text>
          <TextInput
            style={[s.input, { backgroundColor: theme.bg1, borderColor: theme.text, color: theme.text }]}
            placeholder="your password"
            placeholderTextColor={theme.textMut}
            secureTextEntry
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={handleLogin}
          />

          <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')} style={s.forgotWrap}>
            <Text style={[s.forgotLink, { color: theme.gold }]}>Forgot password?</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleLogin}
            disabled={loading}
            style={[s.btn, { backgroundColor: theme.red, opacity: loading ? 0.7 : 1 }]}
          >
            {loading
              ? <ActivityIndicator color="#fff" />
              : <Text style={s.btnText}>Bring my diary over</Text>
            }
          </TouchableOpacity>

          <View style={s.footer}>
            <Text style={[s.footerMut, { color: theme.textMut }]}>Not now?</Text>
            <TouchableOpacity onPress={() => router.canGoBack() ? router.back() : router.replace('/(tabs)')}>
              <Text style={[s.footerLink, { color: theme.gold }]}>  Go back</Text>
            </TouchableOpacity>
          </View>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const s = StyleSheet.create({
  flex:           { flex: 1 },
  scroll:         { flexGrow: 1, justifyContent: 'center' },
  inner:          { paddingHorizontal: 26, paddingVertical: 48 },
  logoWrap:       { alignItems: 'center', marginBottom: 28 },
  intro:          { fontSize: 14, lineHeight: 21, textAlign: 'center', marginBottom: 28 },
  logoEmoji:      { fontSize: 54, marginBottom: 6 },
  title:          { fontSize: 42, fontWeight: '900', textAlign: 'center', letterSpacing: -1.5 },
  titleUnderline: { height: 4, width: 80, borderRadius: 2, marginTop: 6, marginBottom: 10 },
  subtitle:       { fontSize: 13, textAlign: 'center', fontStyle: 'italic', fontWeight: '500' },
  errorBox:       { borderWidth: StyleSheet.hairlineWidth, borderRadius: 6, paddingHorizontal: 14, paddingVertical: 11, marginBottom: 16 },
  errorText:      { fontSize: 13, fontWeight: '700' },
  label:          { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase', marginBottom: 7 },
  input:          {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 13,
    fontSize: 15,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 6,
    elevation: 2,
  },
  forgotWrap:     { alignSelf: 'flex-end', marginBottom: 22 },
  forgotLink:     { fontSize: 13, fontWeight: '600' },
  btn:            {
    borderRadius: 6,
    paddingVertical: 15,
    alignItems: 'center',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 3,
  },
  btnText:        { color: '#fff', fontWeight: '900', fontSize: 16, letterSpacing: 0.5 },
  footer:         { flexDirection: 'row', justifyContent: 'center' },
  footerMut:      { fontSize: 13 },
  footerLink:     { fontSize: 13, fontWeight: '700' },
})
