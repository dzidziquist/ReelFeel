import { Platform } from 'react-native'

/** The web demo embedded on dzidziquist.com: sample data, no account. */
export const webDemo = Platform.OS === 'web' && process.env.EXPO_PUBLIC_WEB_DEMO === '1'

const asked = webDemo && typeof location !== 'undefined' ? new URLSearchParams(location.search).get('theme') : null
/** The page hosting the demo picks light or dark with ?theme=. */
export const webDemoTheme = asked === 'light' || asked === 'dark' ? asked : null

if (webDemo && typeof document !== 'undefined') {
  const style = document.createElement('style')
  style.textContent = '*{scrollbar-width:none}*::-webkit-scrollbar{display:none}'
  document.head.appendChild(style)
}
