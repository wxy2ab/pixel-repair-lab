import type { TowerDefenseConfig } from '../shared/towerDefense'
import type { TowerFrame } from './towerDefenseArt'
import { towerLamps, towerShotPoint, type Volley } from './towerDefenseVolley'

type Pen = CanvasRenderingContext2D

function glow(p: Pen, x: number, y: number, radius: number, strength: number) {
  p.globalAlpha = strength * .25
  p.beginPath()
  p.arc(x, y, radius, 0, Math.PI * 2)
  p.fill()
  p.globalAlpha = strength * .6
  p.beginPath()
  p.arc(x, y, radius * .46, 0, Math.PI * 2)
  p.fill()
}

/** Project the same shots as the 3D view. All animation is sampled from the turn clock. */
export function paintTowerFx(p: Pen, config: TowerDefenseConfig, { amount, effects }: TowerFrame, volley: Volley) {
  if (!volley.length) return false
  let settling = false
  const time = effects ? (effects.now - effects.start) / effects.duration : amount
  p.save()
  p.globalCompositeOperation = 'lighter'
  p.lineCap = 'round'
  const brightness = Math.min(1, Math.sqrt(5 / volley.length))
  let lastPad: string | undefined
  for (const hit of volley) {
    const { shot, launch, impact, splash } = hit
    const { kind, target } = shot
    const muzzle = !shot.from && kind !== 'barracks' && shot.pad !== lastPad
    lastPad = shot.pad
    p.fillStyle = p.strokeStyle = towerLamps[kind]
    if (muzzle && amount < launch + .22 && (amount >= launch || kind === 'prism')) {
      const at = towerShotPoint(config, hit, 0)
      const charge = amount < launch ? amount / launch : 1 - (amount - launch) / .22
      if (kind === 'cannon' || kind === 'pulse' || kind === 'flak' || kind === 'frost') {
        // Match towerHead's recoil and the spacing of the two flak barrels.
        const pad = config.pads.find(p => p.id === shot.pad)!
        const angle = Math.atan2(shot.at.y - pad.y, shot.at.x - pad.x)
        const length = kind === 'cannon' || kind === 'flak' ? .375 - .06 * Math.sin(amount * Math.PI) : .353
        p.save()
        p.translate(pad.x, pad.y - .07)
        p.rotate(angle)
        if (kind === 'flak') {
          for (const y of [-.115, .115]) glow(p, length, y, .125, brightness * charge)
        } else glow(p, length, 0, .105 + charge * .11, brightness * charge)
        p.restore()
      } else glow(p, at.x, at.y - at.height * .22, .105 + charge * .11, brightness * charge)
    }
    if (amount < launch) continue

    // Chain lightning travels between targets. Splash and contact hits have no second projectile.
    if ((!shot.from || kind === 'arc') && kind !== 'barracks' && amount < impact) {
      const travel = (amount - launch) / (impact - launch)
      const head = towerShotPoint(config, hit, travel)
      glow(p, head.x, head.y - head.height * .22, splash ? .21 : .15, brightness)
      for (let i = 1; i <= 6 && travel > i * .052; i++) {
        const at = towerShotPoint(config, hit, travel - i * .052)
        const radius = (splash ? .105 : .065) * (1 - i / 8)
        const drift = (i % 2 ? 1 : -1) * i * .011
        p.globalAlpha = brightness * (1 - i / 8) * .68
        p.beginPath()
        p.arc(at.x, at.y - at.height * .22 + drift, radius, 0, Math.PI * 2)
        p.fill()
      }
    }
    const age = (time - impact) / .36
    if (age < 0 || age >= 1) continue
    settling = true
    const at = towerShotPoint(config, hit, 1)
    const x = at.x, y = at.y - at.height * .22
    const blast = splash > 0 && !shot.from
    const ice = kind === 'frost'
    const count = blast ? 11 : ice ? 6 : kind === 'rune' ? 8 : 5
    const fade = brightness * (1 - age)
    const reach = .21 + (blast ? .54 : .29) * (1 - (1 - age) ** 2)
    glow(p, x, y, (blast ? .42 : .21) * (1 - age), fade)
    p.globalAlpha = fade
    p.lineWidth = (ice ? .055 : .037) * (1 - .5 * age)
    p.beginPath()
    for (let i = 0; i < count; i++) {
      const angle = i * Math.PI * 2 / count + (ice ? 0 : kind === 'rune' ? age : target)
      const tip = reach * (ice || i % 2 ? 1 : .73)
      const inner = tip - (blast ? .19 : .12) * (1 - age)
      const dx = Math.cos(angle), dy = Math.sin(angle)
      p.moveTo(x + dx * inner, y + dy * inner)
      p.lineTo(x + dx * tip, y + dy * tip)
    }
    p.stroke()
  }
  p.restore()
  return settling
}
