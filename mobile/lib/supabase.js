// Used only by lib/oldAccount.js, to bring over diaries from the days of logins.
import 'react-native-url-polyfill/auto'
import { createClient } from '@supabase/supabase-js'
import * as SecureStore from 'expo-secure-store'

const supabaseUrl  = process.env.EXPO_PUBLIC_SUPABASE_URL
const supabaseKey  = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  throw new Error(
    'Missing Supabase config. Copy .env.example to .env and fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.'
  )
}

// Chunked storage adapter: SecureStore has a 2 KB/key limit
const adapter = {
  async getItem(key) {
    const n = parseInt(await SecureStore.getItemAsync(key + '_n') ?? '0')
    if (!n) return null
    let value = ''
    for (let i = 0; i < n; i++) value += (await SecureStore.getItemAsync(`${key}_${i}`)) ?? ''
    return value
  },
  async setItem(key, value) {
    const size = 1800
    const n = Math.ceil(value.length / size)
    await SecureStore.setItemAsync(key + '_n', String(n))
    for (let i = 0; i < n; i++)
      await SecureStore.setItemAsync(`${key}_${i}`, value.slice(i * size, (i + 1) * size))
  },
  async removeItem(key) {
    const n = parseInt(await SecureStore.getItemAsync(key + '_n') ?? '0')
    await SecureStore.deleteItemAsync(key + '_n')
    for (let i = 0; i < n; i++) await SecureStore.deleteItemAsync(`${key}_${i}`)
  },
}

// The name supabase-js picks by default, spelled out because readStoredUser
// must find sessions saved by earlier versions of the app.
const storageKey = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`

/** The old account this phone is signed in to, without asking the network. */
export async function readStoredUser() {
  const raw = await adapter.getItem(storageKey)
  if (!raw) return null
  try { return JSON.parse(raw)?.user ?? null } catch { return null }
}

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    storage: adapter,
    storageKey,
    // Refreshed when an import needs it; otherwise the app stays off the server
    autoRefreshToken: false,
    persistSession: true,
    detectSessionInUrl: false,
    // PKCE: email links carry a one-time code that only this device can
    // exchange (it holds the verifier), so a link minted for another
    // account cannot sign anyone in.
    flowType: 'pkce',
  },
})

/** Signs out on this phone even if the server cannot be reached. */
export async function forgetSession() {
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  await adapter.removeItem(storageKey)
}
