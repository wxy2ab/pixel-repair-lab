import type { Eye, Stage } from './view/stage'
import type { Desk, Card, Tab } from './panels'
import type { Glen, GlenEvent } from './core'
import type { GlenSaves, Photo } from './save'
import type { LandId } from './world'
import type { ReactNode } from 'react'
import type { SoundMix } from './sounds'

export type Notebook = {
  favourites: string[]
  views: { eye: Eye; land: LandId; season: number; name: string }[]
  stamps: Record<string, { day: number; chapter: number; season: number }>
  counts: Record<string, number>
  skip?: boolean
  stamp?: string
}
export type WindowTools = {
  desk: Desk; stage: Stage | null; photos: Photo[]; card: Card | null; tab: Tab | null
  watch: boolean; ready: boolean; aiming: boolean; paused: boolean
  phase: 'title' | 'play' | 'end'; save(): void; pause(v: boolean): void
  startWatch(on: boolean): void; hold(): void; shoot(): void; sweep(): void
  jump(to: 'wish' | 'night'): void; handleEvents(): void
  recall(p: Photo, town: string, text: string, ink: string): void
}
export type Edition = {
  g: Glen; visiting: boolean; saves: GlenSaves; calm: boolean; blocked: boolean; mix: SoundMix
  onPhoto(): void
  person(id: number): string
  revisitBench: Desk['revisitBench']
  observe(list: readonly GlenEvent[]): void
  next: { label: string; run(): void }
  restart(): void
  coda(): string
  render(actions: WindowTools): ReactNode
}
