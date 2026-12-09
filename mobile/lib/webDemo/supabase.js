// Web demo stand-in for lib/supabase.js: a signed-in sample user and nothing
// else. Data calls go through lib/webDemo/queries.js instead.
import { DEMO_USER } from './catalog'

const session = { user: DEMO_USER, access_token: 'demo' }
const off = () => Promise.resolve({ data: null, error: new Error('Not available in the demo.') })

export const supabase = {
  auth: {
    getSession: () => Promise.resolve({ data: { session }, error: null }),
    getUser: () => Promise.resolve({ data: { user: DEMO_USER }, error: null }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
    signInWithPassword: () => Promise.resolve({ data: { session }, error: null }),
    signUp: off,
    signOut: () => Promise.resolve({ error: null }),
    resetPasswordForEmail: off,
    updateUser: off,
    exchangeCodeForSession: off,
  },
  from: () => { throw new Error('Not available in the demo.') },
  functions: { invoke: off },
  rpc: off,
}
