import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as oldAccount from '../lib/oldAccount'
import { startSync } from '../lib/icloudSync'

const SetupContext = createContext(null)

/**
 * Gets the app ready to use: opens the diary on this phone and, for people
 * updating from a version with logins, brings their diary over first.
 *
 * phase: 'loading' | 'importing' | 'importFailed' | 'openFailed' | 'ready'
 */
export function SetupProvider({ children }) {
  const [phase,   setPhase]   = useState('loading')
  const [error,   setError]   = useState('')
  const [account, setAccount] = useState(null)   // { id, email, imported } or null
  const [isNew,   setIsNew]   = useState(false)
  const [version, setVersion] = useState(0)      // goes up when an import or another device changes the diary

  const refresh = useCallback(async () => {
    const status = await oldAccount.getStatus()
    setAccount(status.account)
    setIsNew(status.isNew)
    return status
  }, [])

  const importDiary = useCallback(async () => {
    try {
      const result = await oldAccount.importDiary()
      setVersion(v => v + 1)
      return result
    } finally {
      await refresh()
    }
  }, [refresh])

  const start = useCallback(async () => {
    setError('')
    setPhase('loading')
    let status
    try { status = await refresh() } catch (err) {
      setError(err.message)
      setPhase('openFailed')
      return
    }
    if (status.account && !status.account.imported) {
      setPhase('importing')
      try { await importDiary() } catch (err) {
        setError(err.message)
        setPhase('importFailed')
        return
      }
    }
    setPhase('ready')
  }, [refresh, importDiary])

  useEffect(() => { start() }, [start])

  useEffect(() => {
    if (phase !== 'ready') return
    return startSync(() => {
      setVersion(v => v + 1)
      refresh().catch(() => {})
    })
  }, [phase, refresh])

  const value = useMemo(() => ({
    phase, error, account, isNew, version, start, importDiary,
    skipImport: () => setPhase('ready'),
    finishWelcome: async () => { await oldAccount.finishWelcome(); await refresh() },
    deleteOldAccount: async () => { await oldAccount.deleteOldAccount(); setVersion(v => v + 1); await refresh() },
  }), [phase, error, account, isNew, version, start, importDiary, refresh])

  return <SetupContext.Provider value={value}>{children}</SetupContext.Provider>
}

export function useSetup() {
  return useContext(SetupContext)
}
