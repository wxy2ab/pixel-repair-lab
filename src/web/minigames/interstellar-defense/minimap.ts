// The whole field on a stamp, for when the player has zoomed in: one dot per soldier, one square per building, the places
// in the colours of their owners and a frame around what is on screen.
import { LIVING } from './crowd'
import type { Battle } from './engine'
import { H, W } from './maps'
import type { Spot } from './missions/kit'
import { FIGURES, glyphOf, LOST_COLOR, MARKS } from './scene/spots'
import type { BattleView } from './scene/view'
import type { Side } from './types'

const DOT = [[70, 160, 255], [255, 96, 78], [255, 200, 92]] as const, INK = ['#4aa8ff', '#ff5a4d', '#ffc85c'] as const
/** Land, trodden ways, walls of rock and the brink. */
const LAND = [52, 56, 84, 245], ROAD = [66, 68, 98, 245], ROCK = [116, 110, 148, 245], BRINK = [92, 92, 128, 245], SPACE = [6, 8, 18, 200]
/** Size of its canvas when the field lies on its side. */
export const MAP_SIZE = [W * 1.5, H * 1.5] as const
/** The signs of a task, small enough for a stamp. Made when the first of them is needed. */
const signs = new Map<string, Path2D>()
const signOf = (spot: Spot) => { const outline = FIGURES[glyphOf(spot) ?? ''] ?? MARKS[spot.kind].path; let path = signs.get(outline); if (!path) signs.set(outline, path = new Path2D(outline)); return path }
export class Minimap {
  private readonly dots = document.createElement('canvas')
  private image?: ImageData
  private land?: Uint8ClampedArray
  constructor(private readonly battle: Battle, private readonly side: Side = 0) {}
  /** Field position to a spot on the map, turned the same way as the big picture. */
  private at(x: number, y: number, turn: number): [number, number] { return turn > .1 ? [y, W - x] : turn < -.1 ? [H - y, x] : [x, y] }
  /** Field position under a spot of the map, both sides from 0 to 1. */
  where(u: number, v: number, turn: number): [number, number] { return turn > .1 ? [W - v * W, u * H] : turn < -.1 ? [v * W, H - u * H] : [u * W, v * H] }
  /** The land never changes, so it is drawn once. */
  private survey(wide: number, turn: number) {
    const { rock, shore, open } = this.battle.field, land = new Uint8ClampedArray(W * H * 4)
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const [u, v] = this.at(x + .5, y + .5, turn), c = y * W + x, out = shore(x + .5, y + .5)
      land.set(out > 0 ? SPACE : out > -1.3 ? BRINK : rock[c] ? ROCK : open[c] ? ROAD : LAND, ((v | 0) * wide + (u | 0)) * 4)
    }
    return land
  }
  draw(canvas: HTMLCanvasElement, view: BattleView) {
    const { battle, dots } = this, { turn } = view, wide = turn ? H : W, tall = turn ? W : H, ctx = canvas.getContext('2d'), small = dots.getContext('2d')
    if (!ctx || !small) return
    if (dots.width !== wide || !this.image || !this.land) { dots.width = wide; dots.height = tall; this.image = small.createImageData(wide, tall); this.land = this.survey(wide, turn) }
    const { data } = this.image, { crowd } = battle
    data.set(this.land)
    // Whoever is invisible out there is not on the map either.
    for (let i = 0; i < crowd.top; i++) if (crowd.alive[i] === LIVING && (crowd.side[i] === this.side || !crowd.unseen(i))) {
      const [u, v] = this.at(crowd.x[i], crowd.y[i], turn), k = ((v | 0) * wide + (u | 0)) * 4, tone = DOT[crowd.side[i]]
      data[k] = tone[0]; data[k + 1] = tone[1]; data[k + 2] = tone[2]; data[k + 3] = 255
    }
    small.putImageData(this.image, 0, 0)
    const scale = canvas.width / wide
    ctx.imageSmoothingEnabled = false; ctx.setTransform(scale, 0, 0, canvas.height / tall, 0, 0); ctx.clearRect(0, 0, wide, tall); ctx.drawImage(dots, 0, 0)
    for (const s of battle.structs) {
      if (s.kind === 'turret') continue
      const [u, v] = this.at(s.x, s.y, turn), r = s.kind === 'core' ? 5 : 2.1
      // What belongs to a task has six corners; its sign comes on top.
      if (s.kind === 'thing') { ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(u + Math.cos(k * Math.PI / 3) * 3.1, v + Math.sin(k * Math.PI / 3) * 3.1); ctx.closePath(); ctx.fillStyle = INK[s.side]; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = '#0b0e18'; ctx.stroke(); continue }
      ctx.fillStyle = '#0b0e18'; ctx.fillRect(u - r - .5, v - r - .5, r * 2 + 1, r * 2 + 1); ctx.fillStyle = INK[s.side]; ctx.fillRect(u - r, v - r, r * 2, r * 2)
    }
    for (const site of battle.contest.sites) {
      const [u, v] = this.at(site.x, site.y, turn)
      ctx.beginPath(); ctx.arc(u, v, 5, 0, 7); ctx.fillStyle = '#0b0e18d0'; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = INK[site.owner]; ctx.stroke()
    }
    // The ring of the own radar, on its way across the field.
    const post = battle.structs.find(s => s.side === this.side && s.def?.role === 'radar'), { sweep } = battle.sides[this.side]
    if (post && sweep > 0 && sweep < 1) { const [u, v] = this.at(post.x, post.y, turn); ctx.beginPath(); ctx.arc(u, v, sweep * Math.hypot(W, H), 0, 7); ctx.lineWidth = 2.5; ctx.strokeStyle = `rgba(143, 233, 255, ${(.75 * (1 - sweep * .7)).toFixed(2)})`; ctx.stroke() }
    // Capsules nobody has opened yet.
    for (const pod of battle.sky.pods) {
      const [u, v] = this.at(pod.x, pod.y, turn)
      ctx.beginPath(); ctx.moveTo(u, v - 5); ctx.lineTo(u + 5, v); ctx.lineTo(u, v + 5); ctx.lineTo(u - 5, v); ctx.closePath(); ctx.fillStyle = '#ffd25c'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#0b0e18'; ctx.stroke()
    }
    // Places of the task, by the same signs as on the field: dim while they wait, grey when they are lost.
    for (const spot of view.shown) {
      const { x, y, r, kind, state = 'active', share, act, line } = spot, [u, v] = this.at(x, y, turn), color = state === 'lost' ? LOST_COLOR : MARKS[kind].color, size = state === 'idle' ? 9 : 11
      ctx.globalAlpha = state === 'idle' ? .75 : state === 'done' || state === 'lost' ? .7 : 1
      if (line !== undefined) { const [a, b] = this.at(x - Math.sin(line) * r, y + Math.cos(line) * r, turn), [c, d] = this.at(x + Math.sin(line) * r, y - Math.cos(line) * r, turn); ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c, d); ctx.lineWidth = 1.6; ctx.strokeStyle = color; ctx.stroke() }
      else if (r > 5 || act?.ready) { ctx.beginPath(); ctx.arc(u, v, Math.max(7.5, r), 0, 7); ctx.lineWidth = 1; ctx.strokeStyle = color + '90'; ctx.stroke() }
      if (share !== undefined && share > 0 && state !== 'done' && state !== 'lost') { ctx.beginPath(); ctx.arc(u, v, 7.2, -Math.PI / 2, -Math.PI / 2 + Math.min(1, share) * Math.PI * 2); ctx.lineWidth = 1.6; ctx.strokeStyle = color; ctx.stroke() }
      ctx.save(); ctx.translate(u - size / 2, v - size / 2); ctx.scale(size / 24, size / 24); const path = signOf(spot); ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#0b0e18e6'; ctx.stroke(path); if (state === 'done') { ctx.lineWidth = 2.4; ctx.strokeStyle = color; ctx.stroke(path) } else { ctx.fillStyle = color; ctx.fill(path) } ctx.restore(); ctx.globalAlpha = 1
    }
    const { course, pilot: { flight } } = view
    if (flight) {
      // The round, and how much of it is left.
      const { round, at } = flight, line = (from: number, to: number, tone: string) => {
        ctx.beginPath(); for (let i = from; i <= to; i += 3) { const [u, v] = this.at(round.x[i], round.y[i], turn); ctx.lineTo(u, v) }
        ctx.lineWidth = 1.6; ctx.strokeStyle = tone; ctx.stroke()
      }
      line(0, Math.floor(at), '#8fe9ff50'); line(Math.floor(at), round.x.length - 1, '#8fe9ffd0')
    }
    if (course.deep) {
      // The drone itself and where it looks.
      const [u, v] = this.at(course.x, course.y, turn), a = course.yaw - turn, tip = (r: number, off: number): [number, number] => [u + Math.sin(a + off) * r, v - Math.cos(a + off) * r]
      ctx.beginPath(); ctx.moveTo(u, v); ctx.lineTo(...tip(34, -.42)); ctx.lineTo(...tip(34, .42)); ctx.closePath(); ctx.fillStyle = '#ffffff30'; ctx.fill()
      ctx.beginPath(); ctx.moveTo(...tip(7, 0)); ctx.lineTo(...tip(6, 2.5)); ctx.lineTo(...tip(2.5, Math.PI)); ctx.lineTo(...tip(6, -2.5)); ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#0b0e18'; ctx.stroke()
      return
    }
    // The corners of the picture, on the ground.
    ctx.beginPath()
    for (const [sx, sy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const [x, y] = view.unproject(sx * view.size[0], sy * view.size[1]), [u, v] = this.at(x, y, turn); ctx.lineTo(u, v) }
    ctx.closePath(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffffffd0'; ctx.stroke()
  }
}
