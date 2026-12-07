export interface MiniGameLevel {
  kind: 'mini-game'
  game: string
  id: string
  order: number
  scenario: number
  title: { zh: string; en: string }
  seed?: number
}
