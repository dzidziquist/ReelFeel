import { useEffect, useRef } from 'react'
import { AppState, Alert } from 'react-native'
import { Stack, useRouter, useSegments } from 'expo-router'
import * as Linking from 'expo-linking'
import { SetupProvider, useSetup } from '../context/SetupContext'
import { ThemeProvider, useTheme } from '../context/ThemeContext'
import ErrorBoundary from '../components/ErrorBoundary'
import SetupScreen from '../components/SetupScreen'
import { openEmailLink } from '../lib/oldAccount'
import { getDiary, getWatchlist, getInsights } from '../lib/queries'
import { updateWidgetEntry, updateWidgetWatchlist, updateWidgetStats } from '../lib/widgetBridge'

function WidgetRefresher() {
  const { version } = useSetup()
  const lastRefresh = useRef(0)

  async function refresh(force = false) {
    const now = Date.now()
    if (!force && now - lastRefresh.current < 5 * 60 * 1000) return
    lastRefresh.current = now
    try {
      const [diary, watchlist, insights] = await Promise.all([getDiary(), getWatchlist(), getInsights()])
      updateWidgetEntry(diary)
      updateWidgetWatchlist(watchlist)
      updateWidgetStats(insights)
    } catch (_) {}
  }

  useEffect(() => { refresh(true) }, [version])

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state === 'active') refresh()
    })
    return () => sub.remove()
  }, [])

  return null
}

// First launch only: say hello, and offer to bring over a diary from an old account.
// Also leaves the welcome screen by itself if a diary arrives from iCloud meanwhile.
function WelcomeGuard() {
  const { isNew } = useSetup()
  const segments  = useSegments()
  const router    = useRouter()

  useEffect(() => {
    if (isNew && segments[0] !== '(auth)') router.replace('/(auth)/welcome')
    else if (!isNew && segments[1] === 'welcome') router.dismissTo('/(tabs)')
  }, [isNew, segments[1]])

  return null
}

function AppStack() {
  const { theme } = useTheme()
  const hdr = { backgroundColor: theme.headerBg }
  return (
    <Stack>
      <Stack.Screen name="(auth)"         options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)"         options={{ headerShown: false }} />
      <Stack.Screen name="log"            options={{ presentation: 'modal', title: 'Log Entry', headerStyle: hdr, headerTintColor: theme.text }} />
      <Stack.Screen name="media/[tmdbId]" options={{ headerShown: false }} />
    </Stack>
  )
}

function AppContent() {
  const { phase } = useSetup()
  if (phase !== 'ready') return <SetupScreen />
  return (
    <>
      <WelcomeGuard />
      <EmailLinkHandler />
      <WidgetRefresher />
      <AppStack />
    </>
  )
}

// Links in emails about an old account: password resets and sign-up confirmations.
function EmailLinkHandler() {
  const { importDiary } = useSetup()
  const router  = useRouter()
  const handled = useRef(new Set())

  useEffect(() => {
    // Email links (PKCE flow) arrive as reelfeel://reset-password?code=...
    // Tokens in a URL fragment (the old implicit flow) are deliberately
    // ignored: anyone could craft such a link with their own account's tokens.
    const handleUrl = async ({ url }) => {
      if (!url) return
      const { hostname, path, queryParams = {} } = Linking.parse(url)
      // reelfeel://reset-password parses as hostname, https://…/reset-password as path
      const isReset = [hostname, path].some(p => (p ?? '').replace(/^\/+|\/+$/g, '') === 'reset-password')

      if (queryParams.error) {
        Alert.alert('Link expired', 'This link is invalid or has expired. Please request a new one.')
        if (isReset) router.replace('/(auth)/forgot-password')
        return
      }

      const code = queryParams.code
      if (!code || handled.current.has(code)) return
      handled.current.add(code)

      let recovery
      try { recovery = await openEmailLink(String(code)) } catch {
        Alert.alert(
          'Could not open link',
          'Open the email link on the same device you requested it from, or request a new one.',
        )
        if (isReset) router.replace('/(auth)/forgot-password')
        return
      }
      if (isReset) return
      if (recovery) { router.replace('/(auth)/reset-password'); return }
      try {
        await importDiary()
        router.dismissTo('/(tabs)')
      } catch (err) { Alert.alert('Your diary has not moved yet', err.message) }
    }
    Linking.getInitialURL().then(url => { if (url) handleUrl({ url }) })
    const sub = Linking.addEventListener('url', handleUrl)
    return () => sub.remove()
  }, [])
  return null
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <SetupProvider>
          <AppContent />
        </SetupProvider>
      </ThemeProvider>
    </ErrorBoundary>
  )
}
