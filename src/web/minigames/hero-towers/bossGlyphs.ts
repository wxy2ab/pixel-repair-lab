import type { BossArt, BossAspect } from './bossDuels'

// The codex, cast marker and target zones share these 20×20, even-odd silhouettes.
const danger = '#ff613a', support = '#ad70ff'
export const BOSS_GLYPHS: Record<BossArt, { color: string; path: string }> = {
  crush:   { color: danger, path: 'M1 2h18v7h-7v4H8V9H1ZM0 16l5-4 2 4h6l2-4 5 4-4-1-1 4H5l-1-4Z' },
  volley:  { color: danger, path: 'M2 1h3v9h2l-3.5 6L0 10h2Zm6 4h4v9h2l-4 6-4-6h2Zm7-4h3v9h2l-3.5 6-3.5-6h2Z' },
  nova:    { color: danger, path: 'M10 0l2.5 6L18 2l-4 5.5L20 10l-6 2.5 4 5.5-5.5-4L10 20l-2.5-6L2 18l4-5.5L0 10l6-2.5L2 2l5.5 4ZM10 7l-3 3 3 3 3-3Z' },
  bind:    { color: danger, path: 'M4 1h12v6h-3V4H7v3H4ZM1 8h18v11H1Zm7 3v5h4v-5Z' },
  silence: { color: danger, path: 'M0 7h4l6-6v18l-6-6H0Zm12 0 2-2 2 2 2-2 2 2-2 3 2 3-2 2-2-2-2 2-2-2 2-3Z' },
  charge:  { color: danger, path: 'M0 2h5l7 8-7 8H0l7-8Zm8 0h5l7 8-7 8H8l7-8Z' },
  summon:  { color: support, path: 'M10 0l3 6 6 1-5 5 2 7-6-4-6 4 2-7-5-5 6-1ZM9 7v2H7v2h2v2h2v-2h2V9h-2V7Z' },
  ward:    { color: support, path: 'M10 0l9 4v5q0 7-9 11Q1 16 1 9V4ZM8 5v3H5v3h3v4h4v-4h3V8h-3V5Z' },
  drain:   { color: danger, path: 'M10 0C8 5 3 9 3 13a7 7 0 0 0 14 0C17 9 12 5 10 0ZM6 11h8v3H6Z' },
  blink:   { color: danger, path: 'M0 1l8 9-8 9V1Zm20 0-8 9 8 9V1ZM10 1l3 3-3 3-3-3Zm0 12 3 3-3 3-3-3Z' },
  haste:   { color: support, path: 'M1 9l9-8 9 8v5l-9-7-9 7Zm3 6 6-5 6 5v5l-6-5-6 5Z' },
  storm:   { color: danger, path: 'M8 0h10l-7 8h7L5 20l3-9H2Z' },
}
export const BOSS_HUES: Record<BossAspect, string> = {
  stone: '#e6b175', frost: '#5be4ff', tide: '#369dff', flame: '#ff6532', storm: '#ffe151',
  grove: '#78e652', venom: '#adf52d', void: '#bd72ff', sun: '#ffb72e', blood: '#f63754',
}
