// Kingdom Towers plays by the rules of Hero Towers, but whoever has won a level there has not won it here. Every key either game
// writes to the browser's store carries the game's name, so a page only has to say once which of the two it is.
export type Realm = 'hero-towers' | 'kingdom-towers'
let realm: Realm = 'hero-towers'
/** Said by a game's page before anything is read. */
export const enterRealm = (name: Realm) => { realm = name }
export const realmNow = () => realm
/** The key of the game being played, given the one Hero Towers uses. */
export const mine = (key: string) => (realm === 'hero-towers' ? key : key.replace('hero-towers', realm))
