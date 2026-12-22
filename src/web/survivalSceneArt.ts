import type { SurvivalConfig, SurvivalShot, SurvivalState } from '../shared/survival'
import { SURVIVAL_CHARGE_DISTANCE, SURVIVAL_HOLD_RADIUS, SURVIVAL_STEP_MS } from '../shared/survival'
import { drawPixelEffect } from './pixelEffectSprites'
import { createSurvivalTerrain } from './survivalTerrain'
import { batteryMarker, drawDroneRig, drawEnemyBattery, drawFieldSupply, drawPatrolChassis, supplyGlyph } from './survivalFieldArt'
import type { Locale } from '../shared/types'
import { drawArsenalShot, drawExpiry, drawHostileAttacks, drawLauncher, drawSurvivalBursts, drawTurret, enemyBearing, rangedLivery } from './survivalBattleArt'

type Pen = CanvasRenderingContext2D
type Point = { x: number; y: number }
const tau = Math.PI * 2
const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(high, n))

function ellipse(p: Pen, x: number, y: number, rx: number, ry: number, color: string) {
  p.fillStyle = color
  p.beginPath(); p.ellipse(x, y, rx, ry, 0, 0, tau); p.fill()
}

function relayBeacon(p: Pen, target: Point, elapsed: number, quiet: boolean) {
  p.save()
  p.translate(target.x, target.y)
  const pulse = quiet ? .45 : (elapsed * .7) % 1
  ellipse(p, 0, 0, 29, 24, '#12332eac')
  p.strokeStyle = '#ffda91'
  p.lineWidth = 2.5
  p.beginPath(); p.ellipse(0,0,27,22,0,0,tau); p.stroke()
  p.globalAlpha = .7 * (1 - pulse)
  p.beginPath(); p.ellipse(0,0,30 + pulse * 18,24 + pulse * 15,0,0,tau); p.stroke()
  p.globalAlpha = 1
  p.fillStyle = '#172c35'
  p.fillRect(-10,-12,20,13)
  p.fillStyle = '#52aa9b'
  p.fillRect(-10,-12,20,4)
  p.fillStyle = '#ffe0a0'
  p.fillRect(-2,-31,3,20)
  p.beginPath(); p.moveTo(0,-38); p.lineTo(8,-30); p.lineTo(0,-22); p.lineTo(-8,-30); p.closePath(); p.fill()
  p.fillStyle = '#886a45'
  p.fillRect(-2,-32,4,4)
  p.restore()
}

function holdZone(p: Pen, target: Point, player: Point, fraction: number) {
  const inside = Math.hypot(player.x-target.x,player.y-target.y) <= SURVIVAL_HOLD_RADIUS
  p.save()
  p.translate(target.x,target.y)
  p.fillStyle = inside ? '#65e4b42e' : '#f7bf6530'
  p.strokeStyle = inside ? '#a1f1ce' : '#f9d896'
  p.lineWidth = 3
  p.beginPath(); p.arc(0,0,SURVIVAL_HOLD_RADIUS,0,tau); p.fill(); p.stroke()
  p.setLineDash([5,10])
  p.lineWidth = 1.5
  p.beginPath(); p.arc(0,0,SURVIVAL_HOLD_RADIUS-6,0,tau); p.stroke()
  p.setLineDash([])
  p.lineWidth = 5
  p.beginPath(); p.arc(0,0,35,-Math.PI/2,-Math.PI/2 + tau*fraction); p.stroke()
  p.restore()
}

function loot(p: Pen, drop: SurvivalState['drops'][number], elapsed: number, quiet: boolean) {
  const { x, y } = drop
  const drift = quiet ? 0 : Math.sin(elapsed * 4.5 + drop.id) * 1.6
  const r = drop.value > 1 ? 8 : 6
  ellipse(p,x,y + 4,r * 1.2,3,'#172c3590')
  if (drop.kind === 'coin') {
    const face = y + drift - 3
    if (drop.value >= 6) ellipse(p,x-2,face+3,r+1,r,'#d18532')
    ellipse(p,x,face+1,r,r,'#9b591f')
    ellipse(p,x,face-1,r,r,'#ffcf5e')
    p.strokeStyle = '#c28730'
    p.lineWidth = 1.2
    p.beginPath(); p.arc(x,face-1,r-1.8,0,tau); p.stroke()
    p.fillStyle = '#fff0a1'
    p.fillRect(x-1.5,face-4,3,6)
    return
  }
  p.fillStyle = '#17484a'
  p.beginPath()
  p.moveTo(x,y-r-2+drift); p.lineTo(x+r+1,y-1+drift); p.lineTo(x,y+r+drift); p.lineTo(x-r-1,y-1+drift); p.fill()
  p.fillStyle = '#63e5b6'
  p.beginPath(); p.moveTo(x,y-r+drift); p.lineTo(x+r-1,y-1+drift); p.lineTo(x,y+r-2+drift); p.lineTo(x-r+1,y-1+drift); p.fill()
  p.fillStyle = '#dcffd6'
  p.fillRect(x-1.5,y-r+2+drift,3,3)
}

function aimTool(p: Pen, angle: number, firing: boolean) {
  p.save()
  p.translate(0,-12)
  p.rotate(angle)
  const kick = firing ? -2 : 0
  p.fillStyle = '#1b3039'
  p.fillRect(8 + kick,-4,17,8)
  p.fillStyle = '#99c9bd'
  p.fillRect(10 + kick,-3,12,3)
  p.fillStyle = '#5ddccc'
  p.fillRect(22 + kick,-3,4,6)
  p.restore()
}

type Bot = SurvivalState['player'] & {
  kind: 'player' | SurvivalState['enemies'][number]['kind']
  radius: number; phase: number; firing?: boolean; dashing?: boolean; marked?: boolean
  charging?: boolean; chargeAngle?: number; id?: number
}

function drawBot(p: Pen, atlas: HTMLImageElement, bot: Bot, elapsed: number, quiet: boolean) {
  const { kind, radius, hp, maxHp, angle, hitAt, phase, dashing, firing = false } = bot
  const player = kind === 'player'
  const sentinel = kind === 'sentinel'
  const col = player ? 0 : sentinel || kind === 'brute' || kind === 'bomber' ? 3 : kind === 'dasher' || kind === 'volley' ? 2 : 1
  const shade = rangedLivery(kind) ?? (player ? '#99f8d1' : sentinel ? '#ff7971' : kind === 'brute' ? '#cc8fdb' : kind === 'dasher' ? '#fbc267' : '#f49d7f')
  p.save()
  p.translate(bot.x, bot.y)
  ellipse(p,1,2,radius * 1.13,radius * .50,'#10202d99')
  if (player) {
    p.strokeStyle = '#a3f5cf'
    p.lineWidth = 1.6
    p.beginPath(); p.ellipse(0,0,radius * 1.4,radius * .70,0,0,tau); p.stroke()
  } else if (dashing) {
    p.save()
    p.rotate(angle)
    p.strokeStyle = '#ffd584ad'
    p.lineWidth = 2.4
    for (const offset of [-5, 0, 5]) {
      p.beginPath()
      p.moveTo(-radius * 1.2, offset)
      p.lineTo(-radius * (offset ? 2 : 2.8), offset)
      p.stroke()
    }
    p.restore()
  }
  let size = radius * (player ? 3.8 : 3.35)
  const bob = quiet ? 0 : Math.sin(phase) * 1.5
  if (kind === 'brute') size *= .92
  if (sentinel) {
    p.save()
    p.rotate(bot.chargeAngle ?? angle)
    p.strokeStyle = '#ff8d69'
    p.lineWidth = 3
    p.setLineDash([7, 4])
    p.beginPath(); p.arc(0,0,radius + 3,0,tau); p.stroke()
    p.restore()
  }
  const row = hp < maxHp * .4 ? 1 : 0
  if (player && Math.sin(angle) < 0) aimTool(p,angle,firing)
  p.save()
  // The shared atlas faces left. Mirror it while running towards the right.
  if (Math.cos(angle) > .12) p.scale(-1,1)
  const patrol = kind === 'scout' || kind === 'dasher' || kind === 'brute'
  if (!patrol && kind !== 'battery' && atlas.complete && atlas.naturalWidth) {
    p.drawImage(atlas, col * 144, row * 144,144,144, -size / 2, -size * .89 + bob, size,size)
  } else if (!patrol && kind !== 'battery') {
    p.fillStyle = shade
    p.fillRect(-radius*.74,-radius*1.8+bob,radius*1.48,radius*1.5)
    p.fillStyle = '#203543'
    p.fillRect(-radius*.6,-radius*1.45+bob,radius*1.2,radius*.48)
    p.fillStyle = '#d8fff0'
    p.fillRect(-radius*.37,-radius*1.36+bob,2.6,3.2); p.fillRect(radius*.15,-radius*1.36+bob,2.6,3.2)
  }
  p.restore()
  if (kind === 'battery') drawEnemyBattery(p,angle,!!bot.charging)
  else if (patrol) drawPatrolChassis(p,kind,radius,angle,bob,(bot.id ?? 0) % 2)
  else if (!player) {
    drawDroneRig(p,kind,radius,bob,(bot.id ?? 0) % 2)
    drawLauncher(p,kind,angle,radius,bob)
  }
  if (sentinel) {
    // Armoured shoulder pods and a row of warning lamps distinguish the super unit at a glance.
    for (const side of [-1, 1]) {
      const x = side * radius * .87
      p.fillStyle = '#473441'; p.fillRect(x - 6,-size*.48+bob,12,15)
      p.fillStyle = '#f1a960'; p.fillRect(x - 5,-size*.49+bob,10,5)
      p.fillStyle = '#ff6e56'; p.fillRect(x - 3,-size*.38+bob,6,2)
    }
  }
  if (player && Math.sin(angle) >= 0) aimTool(p,angle,firing)
  if (!player && (sentinel || kind === 'battery' || hp < maxHp) && hp > 0) {
    const y = kind === 'battery' ? -36 : patrol ? -radius*2.26 : -size*.93
    p.fillStyle = '#162935'; p.fillRect(-radius, y, radius*2, 3)
    p.fillStyle = kind === 'battery' ? '#ff9876' : shade; p.fillRect(-radius, y, radius*2 * hp/maxHp, 2)
  }
  if (bot.marked) {
    const y = -size - 3
    p.fillStyle = '#263341'
    p.strokeStyle = '#ffda91'
    p.lineWidth = 2
    p.beginPath(); p.moveTo(0,y+5); p.lineTo(-5,y); p.lineTo(0,y-5); p.lineTo(5,y); p.closePath(); p.fill(); p.stroke()
  }
  if (!quiet && hitAt >= 0 && elapsed - hitAt < .22) {
    drawPixelEffect(p, player ? 'impact' : 'spark', (elapsed-hitAt)/.22, 0, -radius, player ? 54 : radius*2.4)
  }
  p.restore()
}

// Match the offset tool on Sprout and the centered turret barrel in survival3d.
export function survivalMuzzle({ kind, from, to }: SurvivalShot) {
  const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
  const dx = (to.x - from.x) / length, dy = (to.y - from.y) / length
  const turret = kind === 'turret'
  const reach = Math.min(length, turret ? 24 : 25), side = turret ? 0 : 8
  return { x: from.x + reach * dx + side * dy, y: from.y + reach * dy - side * dx, height: turret ? 19 : 22, dx, dy }
}

function beam(p: Pen, shot: SurvivalShot, quiet: boolean, lift = 0) {
  const fade = Math.max(0,1 - shot.age / .2)
  const coil = shot.kind === 'coil'
  let {from,to} = shot
  if (lift && shot.kind !== 'nova') {
    const start = coil || shot.kind === 'blade' ? { ...from, height: 11 } : survivalMuzzle(shot)
    from = { x: start.x, y: start.y - start.height * lift }
    if (shot.kind !== 'mortar') to = { x: to.x, y: to.y - 11 * lift }
  }
  const startY = from.y - (lift ? 0 : 11), endY = to.y - (lift ? 0 : 10)
  p.save()
  p.globalAlpha = quiet ? .65 : .95 * fade
  p.lineCap = 'round'
  if (drawArsenalShot(p,lift ? { ...shot, from, to } : shot,quiet,!!lift)) { p.restore(); return }
  if (shot.kind === 'nova' || shot.kind === 'mortar') {
    const center = shot.kind === 'nova' ? from : to
    const radius = Math.max(1,shot.radius ?? 30)
    const progress = quiet ? 1 : .22 + .78 * Math.min(1, shot.age / .16)
    p.strokeStyle = shot.kind === 'nova' ? '#a1e8ff' : '#ffc575'
    p.fillStyle = shot.kind === 'nova' ? '#89cfff16' : '#ffad5b25'
    p.lineWidth = 4
    p.beginPath(); p.arc(center.x, center.y, radius * progress, 0, tau); p.fill(); p.stroke()
    if (!quiet) {
      const rays = shot.kind === 'nova' ? 8 : 5
      p.save(); p.translate(center.x,center.y); p.rotate(shot.id*.71)
      p.strokeStyle = shot.kind === 'nova' ? '#dcf7ff' : '#ffdda1'; p.lineWidth = 2
      for (let ray=0;ray<rays;ray++) {
        p.rotate(tau/rays); p.beginPath()
        p.moveTo(radius*progress*.78,0); p.lineTo(radius*progress*.96,0); p.stroke()
      }
      p.restore()
    }
    if (shot.kind === 'mortar') {
      p.setLineDash([6,5]); p.lineWidth = 1.6
      p.beginPath(); p.moveTo(from.x, startY)
      p.quadraticCurveTo((from.x + to.x)/2,(from.y + to.y)/2 - 36,to.x,to.y); p.stroke()
      if (!quiet && !lift) drawPixelEffect(p,'impact', shot.age / .2,to.x,to.y-4,52)
    }
    p.restore()
    return
  }
  if (shot.kind === 'scatter' && !lift) {
    const angle = Math.atan2(to.y-from.y,to.x-from.x)
    const muzzle = Math.min(32,Math.hypot(to.x-from.x,to.y-from.y))
    p.fillStyle = '#ffca7350'
    p.beginPath(); p.moveTo(from.x,from.y-11)
    p.arc(from.x,from.y-11,muzzle,angle-.28,angle+.28); p.closePath(); p.fill()
    p.save(); p.translate(to.x,to.y-10); p.rotate(angle)
    p.fillStyle = '#ffe0a3'
    for (const side of [-1,1]) p.fillRect(-5,side*4-1.1,3.5,2.2)
    p.restore()
  }
  p.beginPath()
  p.moveTo(from.x,startY)
  if (coil) {
    const dx = to.x-from.x, dy = endY-startY, len = Math.hypot(dx,dy) || 1
    for (let step = 1; step < 6; step++) {
      const bend = Math.sin(shot.id * 2.4 + step * 2.2) * 6
      p.lineTo(from.x + dx*step/6 - dy/len*bend, startY + dy*step/6 + dx/len*bend)
    }
  }
  p.lineTo(to.x,endY)
  p.strokeStyle = coil ? '#bd99e3' : shot.kind === 'scatter' ? '#ffd58c' : '#79ffe1'
  p.lineWidth = quiet ? 1.6 : coil ? 4 : shot.kind === 'scatter' ? 2.1 : 3
  p.stroke()
  if (!quiet) {
    p.strokeStyle = '#fff3cd'; p.lineWidth = 1.2; p.stroke()
    if (coil) {
      p.strokeStyle = '#ead6ff'; p.lineWidth = 1.7
      p.beginPath(); p.arc(to.x,endY,4+shot.age*34,0,tau); p.stroke()
    }
  }
  p.restore()
  if (!quiet && !lift) drawPixelEffect(p, 'spark', shot.age / .2, to.x, endY, coil ? 39 : 30)
}

export type SurvivalView = { x: number; y: number; width: number; height: number; scale: number; verticalScale: number }
export function survivalView(config: SurvivalConfig, player: Point, w: number, h: number, tilt = 1): SurvivalView {
  const scale = Math.min(1.38, Math.max(.56, w / (w < 600 ? 510 : 950)), h / 350) * (tilt < 1 ? 1.15 : 1)
  const vw = w/scale, vh = h/(scale * tilt)
  return { x:clamp(player.x-vw/2,-36,Math.max(-36,config.width-vw+36)), y:clamp(player.y-vh/2,-36,Math.max(-36,config.height-vh+36)),
    width:vw,height:vh,scale,verticalScale:scale*tilt }
}

function radarBounds(config: SurvivalConfig, width: number) {
  const scale = (width < 500 ? 79 : 112) / Math.max(config.width,config.height)
  const w = Math.round(config.width*scale), h = Math.round(config.height*scale)
  return { x: width - w - 12, y: 12, w, h, legendHeight: config.batteries?.length ? 17 : 0 }
}

export function survivalGroundPoint(config: SurvivalConfig, view: SurvivalView, screen: Point): Point | undefined {
  const width = view.width * view.scale, height = view.height * view.verticalScale
  if (screen.x < 0 || screen.y < 0 || screen.x >= width || screen.y >= height) return
  const radar = radarBounds(config, width)
  if (screen.x >= radar.x-3 && screen.x <= radar.x+radar.w+3 && screen.y >= radar.y-3 && screen.y <= radar.y+radar.h+radar.legendHeight+3) return
  const x = view.x + screen.x / view.scale, y = view.y + screen.y / view.verticalScale
  if (x >= 0 && x <= config.width && y >= 0 && y <= config.height) return { x, y }
}

function minimap(p: Pen, config: SurvivalConfig, state: SurvivalState | undefined, view: SurvivalView, width: number, locale: Locale) {
  const { x, y, w, h, legendHeight } = radarBounds(config, width)
  const sx = w/config.width, sy = h/config.height
  p.save()
  p.translate(x,y)
  p.fillStyle = '#11232ece'
  p.fillRect(-3,-3,w+6,h+6+legendHeight)
  if (legendHeight) {
    batteryMarker(p,6,h+11)
    p.fillStyle = '#ffe7c9'; p.font = 'bold 10px system-ui,sans-serif'
    p.fillText(locale === 'zh' ? '敌方重炮' : 'Artillery',16,h+14,w-17)
  }
  p.strokeStyle = '#a8c4bb8c'
  p.lineWidth = 1
  p.strokeRect(-.5,-.5,w+1,h+1)
  p.beginPath(); p.rect(0,0,w,h); p.clip()
  p.fillStyle = '#6aa59525'
  p.fillRect(view.x*sx,view.y*sy,view.width*sx,view.height*sy)
  p.strokeStyle = '#a5d2bb83'
  p.strokeRect(view.x*sx,view.y*sy,view.width*sx,view.height*sy)
  if (state) {
    p.fillStyle = '#ffa982'
    for (const enemy of state.enemies) {
      if (enemy.kind === 'battery') continue
      if (enemy.kind === 'sentinel') {
        p.strokeStyle = '#ff7771'; p.lineWidth = 1.6
        p.beginPath(); p.arc(enemy.x*sx,enemy.y*sy,3.7,0,tau); p.stroke()
      } else if (enemy.kind === 'brute' && state.task?.kind === 'intercept') {
        p.strokeStyle = '#ffda91'
        p.strokeRect(enemy.x*sx-2,enemy.y*sy-2,4,4)
      } else if (rangedLivery(enemy.kind)) {
        p.strokeStyle = '#ff9f99'
        p.beginPath(); p.moveTo(enemy.x*sx,enemy.y*sy-2.1); p.lineTo(enemy.x*sx+1.8,enemy.y*sy+1.3)
        p.lineTo(enemy.x*sx-1.8,enemy.y*sy+1.3); p.closePath(); p.stroke()
      } else {
        p.fillRect(enemy.x*sx-1.15,enemy.y*sy-1.15,2.3,2.3)
      }
    }
    p.fillStyle = '#a4ffe1'
    for (const tower of state.turrets) p.fillRect(tower.x*sx-1.8,tower.y*sy-1.8,3.6,3.6)
    const target = state.task?.target
    if (target) {
      p.save(); p.translate(target.x*sx,target.y*sy); p.rotate(Math.PI/4)
      p.fillStyle='#ffcd72'; p.fillRect(-2.8,-2.8,5.6,5.6); p.restore()
    }
  }
  const px = (state?.player.x ?? config.width/2)*sx, py=(state?.player.y ?? config.height/2)*sy
  ellipse(p,px,py,2.8,2.8,'#9affd3')
  // Every living emplacement stays above swarm markers even outside the camera.
  for (const e of state?.enemies ?? []) if (e.kind === 'battery' && e.hp > 0)
    batteryMarker(p,clamp(e.x*sx,5.5,w-5.5),clamp(e.y*sy,5.5,h-5.5))
  p.restore()
}

function offscreenTarget(p: Pen, config: SurvivalConfig, target: Point, view: SurvivalView, w: number, h: number) {
  const x = (target.x - view.x)*view.scale, y = (target.y-view.y)*view.verticalScale
  const pad = 24
  if (x >= pad && x < w-pad && y >= pad && y < h-pad) return
  const dx=x-w/2, dy=y-h/2
  const t = Math.min((w/2-pad)/Math.abs(dx), (h/2-pad)/Math.abs(dy))
  let tx=w/2+dx*t, ty=h/2+dy*t
  // Leave the miniature map legible when guiding the player towards the north-east.
  const radar = radarBounds(config,w)
  if (tx > radar.x-14 && ty < radar.y+radar.h+radar.legendHeight+14) ty=radar.y+radar.h+radar.legendHeight+14
  p.save()
  p.translate(tx,ty)
  p.rotate(Math.atan2(dy,dx))
  ellipse(p,0,0,11,11,'#172c33e8')
  p.fillStyle='#ffda91'
  p.beginPath(); p.moveTo(7,0); p.lineTo(-3,-5); p.lineTo(-1,0); p.lineTo(-3,5); p.fill()
  p.restore()
}

export function drawChargeWarning(p: Pen, enemy: SurvivalState['enemies'][number]) {
  if (!enemy.charging || enemy.chargeAngle === undefined) return
  p.save()
  p.translate(enemy.x,enemy.y)
  p.rotate(enemy.chargeAngle)
  p.fillStyle = '#ff745d32'
  p.fillRect(0,-enemy.radius,SURVIVAL_CHARGE_DISTANCE,enemy.radius*2)
  p.strokeStyle = '#ffa187'; p.lineWidth = 2; p.setLineDash([8,7])
  p.strokeRect(0,-enemy.radius,SURVIVAL_CHARGE_DISTANCE,enemy.radius*2)
  p.restore()
}

export function survivalRadar(p: Pen, config: SurvivalConfig, state: SurvivalState | undefined, view: SurvivalView, w: number, h: number, locale: Locale = 'zh') {
  if (state?.task?.target) offscreenTarget(p,config,state.task.target,view,w,h)
  minimap(p,config,state,view,w,locale)
}

function supplyPickupEffect(p: Pen, state: SurvivalState) {
  if (!state.lastSupply) return
  const progress = (state.tick-state.lastSupply.tick)*SURVIVAL_STEP_MS/460
  if (progress >= 0 && progress < 1)
    drawPixelEffect(p,'pickup',progress,state.player.x,state.player.y-18,48)
}

// Screen-space effects use the same ground-plane projection as the orthographic camera.
export function drawSpatialEffects(p: Pen, state: SurvivalState, view: SurvivalView, quiet: boolean) {
  p.save()
  p.scale(view.scale,view.verticalScale)
  p.translate(-view.x,-view.y)
  for (const enemy of state.enemies) drawChargeWarning(p,enemy)
  for (const tower of state.turrets) drawExpiry(p,tower,state.tick)
  const tilt = view.verticalScale/view.scale
  const lift = Math.sqrt(1-tilt*tilt)/tilt
  for (const supply of state.supplies) if (supply.kind === 'buff') {
    const h = quiet ? 12 : 12+Math.sin(state.elapsed*2.4+supply.id)*1.2
    p.save(); p.translate(supply.x,supply.y-(h+7)*lift)
    p.scale(.92,.92/tilt); supplyGlyph(p,supply.buff); p.restore()
  }
  const task = state.task
  if (task?.kind === 'hold' && task.target && task.progress > 0) {
    p.strokeStyle = '#aaf2cd'; p.lineWidth = 4
    p.beginPath(); p.arc(task.target.x,task.target.y,35,-Math.PI/2,-Math.PI/2+tau*task.progress/task.goal); p.stroke()
  }
  for (const shot of state.shots) beam(p,shot,quiet,lift)
  drawHostileAttacks(p,state,undefined,quiet)
  p.restore()
}

export function createSurvivalPainter(p: Pen, config: SurvivalConfig, atlas: HTMLImageElement, deck: HTMLImageElement, locale: Locale = 'zh') {
  const terrain = createSurvivalTerrain(p,config,deck)
  return (state: SurvivalState | undefined, w: number, h: number, quiet: boolean) => {
    const player = state?.player ?? {x:config.width/2,y:config.height/2,hp:1,maxHp:1,angle:0,hitAt:-1}
    const view = survivalView(config,player,w,h)
    const {scale, width:vw, height:vh} = view
    p.save()
    p.scale(scale,scale)
    p.translate(-view.x,-view.y)
    const visible=(at:Point)=>at.x > view.x-65 && at.x < view.x+vw+65 && at.y > view.y-45 && at.y < view.y+vh+80
    terrain({left:view.x,top:view.y,right:view.x+vw,bottom:view.y+vh})
    if (state && !quiet) drawSurvivalBursts(p,state)
    const elapsed = state?.elapsed ?? 0
    const task = state?.task
    const target = task?.target
    if (target) {
      if (task.kind === 'hold') holdZone(p, target, player, task.progress / task.goal)
      if (visible(target)) relayBeacon(p,target,elapsed,quiet)
    }
    for (const drop of state?.drops ?? []) if (visible(drop)) loot(p,drop,elapsed,quiet)
    for (const supply of state?.supplies ?? []) if (visible(supply)) drawFieldSupply(p,supply,elapsed,quiet)
    for (const e of state?.enemies ?? []) drawChargeWarning(p,e)
    if (state) {
      drawHostileAttacks(p,state,'warning',quiet)
      if (state.shield > 0) {
        p.strokeStyle = '#9bcfff'; p.lineWidth = 2
        p.beginPath(); p.ellipse(player.x,player.y,27,16,0,0,tau); p.stroke()
      }
      for (const tower of state.turrets) if (visible(tower)) {
        drawExpiry(p,tower,state.tick)
        drawTurret(p,tower)
      }
    }
    let playerDrawn = false
    const lastShot = state?.shots.findLast(shot => shot.kind !== 'coil' && shot.kind !== 'nova' && shot.kind !== 'turret')
    const angle = lastShot ? Math.atan2(lastShot.to.y - player.y,lastShot.to.x-player.x) : player.angle
    const drawPlayer = () => drawBot(p, atlas, {
      ...player, kind: 'player', radius: 14, angle, phase: elapsed * 7, firing: !!lastShot,
    }, elapsed, quiet)
    // Y sorting makes the feet stay on the floor even when a swarm crosses in front of Sprout.
    const visibleEnemies = state?.enemies.filter(visible).sort((a,b)=>a.y-b.y) ?? []
    for (const e of visibleEnemies) {
      if (!playerDrawn && e.y >= player.y) {drawPlayer();playerDrawn=true}
      drawBot(p, atlas, { ...e, angle: enemyBearing(e,state!), phase: elapsed * 9 + e.id,
        charging: e.charging || (e.kind === 'battery' && state!.tick < (e.aimUntil ?? 0)),
        marked: state?.task?.kind === 'intercept' && (e.kind === 'brute' || e.kind === 'sentinel') }, elapsed, quiet)
    }
    if (!playerDrawn) drawPlayer()
    if (state && !quiet) supplyPickupEffect(p,state)
    for (const shot of state?.shots ?? []) beam(p,shot,quiet)
    if (state) drawHostileAttacks(p,state,'active',quiet)
    p.restore()
    survivalRadar(p,config,state,view,w,h,locale)
    return view
  }
}
