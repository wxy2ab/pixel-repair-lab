// Pictures and tracks the game can do without: see ASSET-REQUESTS.md. As soon as one of these files lies in art/, the
// site and the offline build use it; until then the title is plain text, a phone shows the middle of the wide painting
// and every battle has the same music.
const files = import.meta.glob<string>(['./art/keyart-portrait.webp', './art/logo-en.webp', './art/siege-late.mp3', './art/finale.mp3'],
  { eager: true, query: '?url', import: 'default' })
export const PORTRAIT = files['./art/keyart-portrait.webp']
export const ENGLISH_LOGO = files['./art/logo-en.webp']
export const LATE_SIEGE = files['./art/siege-late.mp3']
export const FINALE = files['./art/finale.mp3']
