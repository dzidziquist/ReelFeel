// Web demo stand-in for lib/oldAccount.js: there is no old account to bring over.
const off = () => Promise.reject(new Error('Not available in the demo.'))

export const getStatus = () => Promise.resolve({ account: null, isNew: false })
export const finishWelcome = () => Promise.resolve()
export const importDiary = off
export const signIn = off
export const sendPasswordReset = off
export const openEmailLink = off
export const setPassword = off
export const deleteOldAccount = off
