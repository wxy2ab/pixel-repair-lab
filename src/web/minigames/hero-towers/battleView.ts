// What the battle screen needs from whatever draws the battlefield. Hero Towers answers it with three.js, Kingdom Towers with
// Babylon.js; the rules, the panels and the pointer know nothing of either.
import type { Enemy, Engine, GameEvent, Tower } from './engine'
import type { ArtEvent } from './heroArts'
import type { RivalEvent } from './rivalArts'
import type { TrickEvent } from './trickArts'
import type { Point } from './types'

/** What the player is about to do, painted on the ground under the pointer. */
export interface AimShape {
  x: number; z: number; r: number; ok: boolean
  /** A shot starts here and flies this far through the pointer, `r` wide to either side. */
  line?: { x: number; z: number; len: number }
  /** Golden instead of blue, for the skills that only this hero has. */
  own?: boolean
  /** Small circles where single things will lie. */
  spots?: { x: number; z: number }[]
  /** Chevrons along the road that something will run. */
  way?: { x: number; z: number; heading: number }[]
  /** A second circle, where whoever steps into the first one comes out. */
  exit?: { x: number; z: number }
}
export interface Pick {
  ground: Point | null
  castle: boolean
  pad: number
  tower: Tower | null
  hero: boolean
  enemy: number
  /** A tree, rock or crystal the hero can harvest, or -1. */
  node: number
  /** A place of the map's wonder, or -1. */
  wonder: number
}
export interface Selection {
  pad?: number
  tower?: Tower | null
  range?: { x: number; z: number; r: number; color?: string } | null
  rally?: Point | null
  cursor?: AimShape | null
  /** A place of the map's wonder and the act whose reach to show; the first one that has any when left out. */
  wonder?: { spot: number; act?: number } | null
}
export type RoarEvent = Extract<GameEvent, { t: 'roar' }>
export type ActEvent = Extract<GameEvent, { t: 'order' | 'drill' }>
export interface BattleView {
  /** Words that rise over the field, in the player's language. */
  lvText: string
  dismountText: string
  dodgeText: string
  bubbleText: ((ev: RoarEvent) => string) | null
  abilityText: ((kind: string) => string) | null
  actText: (ev: ActEvent) => string
  rivalText: ((ev: RivalEvent, by: Enemy | undefined) => string) | null
  trickText: ((ev: TrickEvent) => string) | null
  towerText: ((how: 'hush' | 'stitch' | 'stare') => string) | null
  artText: ((ev: ArtEvent) => string) | null

  follow: boolean
  distance: number
  readonly minDistance: number
  readonly maxDistance: number
  /** Screen pixels at the right and at the bottom that a panel covers. */
  cover: { right: number; bottom: number }
  resize(width: number, height: number): void
  zoom(factor: number): void
  pan(dx: number, dy: number): void
  focus(x: number, z: number): void
  groundAt(x: number, y: number): Point | null
  pick(x: number, y: number): Pick
  wakeTree(): void
  handle(events: GameEvent[]): void
  markMove(x: number, z: number): void
  setSelection(selection: Selection): void
  frame(dt: number): void
  dispose(): void
}
export type MakeView = (canvas: HTMLCanvasElement, overlay: HTMLElement | null, engine: Engine) => BattleView
