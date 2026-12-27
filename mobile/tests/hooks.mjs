// Lets Node run the app's lib/ files: resolves extensionless imports and swaps
// the native modules for stand-ins (SQLite is real, through node:sqlite).
import { registerHooks } from 'node:module'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const stand = {
  'react-native-url-polyfill/auto': '',
  'react-native': `
    export const Platform = { OS: 'ios' }
    export const AppState = { addEventListener: () => ({ remove() {} }) }`,
  'expo-secure-store': `
    const m = globalThis.secureStore
    export const AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY = 1
    export const getItemAsync = async k => m.get(k) ?? null
    export const setItemAsync = async (k, v) => { m.set(k, v) }
    export const deleteItemAsync = async k => { m.delete(k) }`,
  'expo-sqlite': `
    import { DatabaseSync } from 'node:sqlite'
    export async function openDatabaseAsync() {
      const db = new DatabaseSync(globalThis.dbPath)
      return {
        execAsync: async sql => db.exec(sql),
        getAllAsync: async sql => db.prepare(sql).all(),
        runAsync: async (sql, args) => { globalThis.beforeWrite?.(args); db.prepare(sql).run(...args) },
        withTransactionAsync: async fn => {
          db.exec('BEGIN')
          try { await fn(); db.exec('COMMIT') } catch (e) { db.exec('ROLLBACK'); throw e }
        },
      }
    }`,
}

registerHooks({
  resolve(spec, ctx, next) {
    if (spec in stand) return { url: `stand:${spec}`, shortCircuit: true }
    if (spec.startsWith('.') && ctx.parentURL?.startsWith('file:') && !ctx.parentURL.includes('/node_modules/')) {
      const [path, query] = spec.split('?')
      const url = new URL(path + '.js', ctx.parentURL)
      if (existsSync(fileURLToPath(url))) return { url: url.href + (query ? `?${query}` : ''), format: 'module', shortCircuit: true }
    }
    return next(spec, ctx)
  },
  load(url, ctx, next) {
    if (url.startsWith('stand:')) return { format: 'module', source: stand[url.slice(6)], shortCircuit: true }
    return next(url, ctx)
  },
})
