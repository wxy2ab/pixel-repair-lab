import { SURVIVAL_EFFECT_TICKS, SURVIVAL_STEP_MS, type SurvivalEnemy, type SurvivalEnemyKind, type SurvivalShot, type SurvivalState } from '../shared/survival'

type Pen = CanvasRenderingContext2D
type Turret = SurvivalState['turrets'][number]
const tau = Math.PI * 2

export function rangedLivery(kind: SurvivalEnemyKind | 'player') {
  switch (kind) {
    case 'gunner': return '#ff8c7a'
    case 'volley': return '#ff9fbb'
    case 'bomber': return '#ffad68'
  }
}

export function enemyBearing(enemy: SurvivalEnemy, state: SurvivalState) {
  if ((enemy.charging || enemy.dashing) && enemy.chargeAngle !== undefined) return enemy.chargeAngle
  if (state.tick < (enemy.aimUntil ?? 0)) {
    let dx = 0, dy = 0
    for (const threat of state.threats) if (threat.sourceId === enemy.id && threat.phase === 'warning') {
      dx += threat.to.x - threat.from.x
      dy += threat.to.y - threat.from.y
    }
    if (dx || dy) return Math.atan2(dy,dx)
  }
  return Math.atan2(state.player.y-enemy.y,state.player.x-enemy.x)
}

export function drawExpiry(p: Pen, tower: Turret, tick: number) {
  const remaining = (tower.expiresAt-tick)*SURVIVAL_STEP_MS/1000
  if (remaining <= 0 || remaining > 5) return
  p.save()
  p.strokeStyle = '#e9d883'; p.lineWidth = 2.4
  p.beginPath(); p.arc(tower.x,tower.y,22,-Math.PI/2,-Math.PI/2+tau*remaining/5); p.stroke()
  p.restore()
}

export function drawLauncher(p: Pen, kind: SurvivalEnemyKind, angle: number, radius: number, bob: number) {
  const color = rangedLivery(kind)
  if (!color) return
  p.save()
  p.translate(0, bob - radius * 1.15)
  p.rotate(angle)
  const paintTube = (bearing: number, length: number, width: number) => {
    p.save()
    p.rotate(bearing)
    p.fillStyle = '#1d2935'
    p.fillRect(radius * .35, -width/2, length, width)
    p.fillStyle = '#617181'
    p.fillRect(radius * .4, -width/2+1, length*.8, width*.35)
    p.fillStyle = color
    p.fillRect(radius*.35+length-4,-width/2,3,width)
    p.restore()
  }
  if (kind === 'volley') {
    for (const bearing of [-.38, 0, .38]) paintTube(bearing, radius*1.25, 4)
  } else if (kind === 'gunner') {
    paintTube(0, radius*1.65, 6)
    p.fillStyle = color
    p.fillRect(radius*.6, -5.5, 5, 3)
  } else {
    paintTube(0, radius*.9, 14)
    p.fillStyle = '#352b30'
    p.fillRect(radius*1.1, -4, 4, 8)
  }
  p.restore()
}

export function drawTurret(p: Pen, tower: Turret) {
  p.save()
  p.translate(tower.x,tower.y)
  p.fillStyle = '#15242e99'
  p.beginPath(); p.ellipse(1,2,19,9,0,0,tau); p.fill()
  p.fillStyle = '#44646b'
  p.strokeStyle = '#a4c4b2'; p.lineWidth = 1.5
  p.beginPath()
  p.moveTo(-17,-7); p.lineTo(-11,-15); p.lineTo(10,-15); p.lineTo(17,-7)
  p.lineTo(12,2); p.lineTo(-12,2); p.closePath(); p.fill(); p.stroke()
  for (const x of [-12,8]) {
    p.fillStyle = '#253d49'; p.fillRect(x,-10,5,10)
    p.fillStyle = '#88f6b0'; p.fillRect(x,-3,5,2)
  }
  p.fillStyle = '#7eaaa7'; p.fillRect(-10,-21,20,11)
  p.fillStyle = '#263f49'; p.fillRect(-8,-17,16,5)
  p.fillStyle = '#a1ffd5'; p.fillRect(-5,-16,8,2)
  p.translate(0,-16); p.rotate(tower.angle)
  p.fillStyle = '#273d4a'; p.fillRect(4,-3.5,19,7)
  p.fillStyle = '#9cc1bd'; p.fillRect(6,-2.5,14,2)
  p.fillStyle = '#75f7b6'; p.fillRect(20,-3,4,6)
  p.restore()
}

function burst(p: Pen, x: number, y: number, radius: number, age: number) {
  p.save()
  p.translate(x,y)
  p.globalAlpha = 1-age
  const size = radius*(.8+age)
  const glow = p.createRadialGradient(0,0,0,0,0,size)
  glow.addColorStop(0,'#fffacd')
  glow.addColorStop(.48,'#ffab43e6')
  glow.addColorStop(1,'#ff491900')
  p.fillStyle = glow
  p.fillRect(-size,-size,size*2,size*2)
  p.rotate(x+y)
  const reach = radius*(.5+age*(2-age)*1.7)
  for (let i=0;i<10;i++) {
    p.rotate(tau/10)
    p.fillStyle = i%2 ? '#fff0a5' : '#ff984a'
    const tip = reach*(1-.13*(i%3))
    const length = radius*(.58-.4*age)
    p.fillRect(tip-length,-1,length,2)
  }
  p.restore()
}

export function drawSurvivalBursts(p: Pen, state: SurvivalState) {
  for (const effect of state.effects) {
    const age = (state.tick-effect.tick)/SURVIVAL_EFFECT_TICKS
    if (effect.kind === 'burst') {
      burst(p,effect.x,effect.y-effect.radius*.75,effect.radius,age)
      continue
    }
    if (effect.kind !== 'loot') continue
    p.save()
    p.globalAlpha = 1-age
    for (const side of [-1,1]) {
      if (side < 0 ? !effect.parts : !effect.coins) continue
      p.fillStyle = side < 0 ? '#8affd3' : '#ffe181'
      for (let i=0;i<3;i++) {
        const x = effect.x+side*(20+6*Math.sin(i*2+age*3)), y = effect.y-5-i*8-age*30
        const r = i === 1 ? 4 : 2
        p.fillRect(x-r,y-1,r*2,2)
        p.fillRect(x-1,y-r,2,r*2)
      }
    }
    p.restore()
  }
  for (const hazard of state.threats) {
    if (hazard.phase !== 'active' || (hazard.kind !== 'blast' && hazard.kind !== 'artillery')) continue
    const age = (state.tick-hazard.fireTick)/(hazard.endTick-hazard.fireTick+1)
    burst(p,hazard.to.x,hazard.to.y,hazard.radius*.38,age)
  }
}

export function drawHostileAttacks(p: Pen, state: SurvivalState, layer?: 'warning' | 'active', quiet = false) {
  for (const hazard of state.threats) {
    // Artillery can originate beyond the camera. Keep its landing site above the actors.
    if (layer && (hazard.kind === 'artillery' ? layer !== 'active' : hazard.phase !== layer)) continue
    const { kind, phase, from, to, radius } = hazard
    p.save()
    const ink = kind === 'fan' ? '#ff95b3' : kind === 'blast' ? '#ffab67' : '#ff837f'
    p.lineWidth = 2
    if (kind === 'artillery') {
      const fuse = Math.min(1,Math.max(0,(state.tick-hazard.startTick)/Math.max(1,hazard.fireTick-hazard.startTick)))
      p.translate(to.x,to.y)
      p.fillStyle = phase === 'warning' ? '#dc453324' : '#ff923157'
      p.strokeStyle = '#5c2731'; p.lineWidth = 5
      p.beginPath(); p.arc(0,0,radius,0,tau); p.fill(); p.stroke()
      p.strokeStyle = '#ffba89'; p.lineWidth = 2; p.setLineDash([10,5]); p.stroke(); p.setLineDash([])
      p.strokeStyle = '#ff7160'; p.lineWidth = 3.5
      p.beginPath(); p.arc(0,0,radius-4,-Math.PI/2,-Math.PI/2+tau*fuse); p.stroke()
      for (let i=0; i<4; i++) {
        p.rotate(Math.PI/2)
        p.fillStyle = phase === 'warning' ? '#ffe6b9' : '#fff2a6'
        p.beginPath(); p.moveTo(radius-8,-5); p.lineTo(radius-16,0); p.lineTo(radius-8,5); p.fill()
      }
      p.strokeStyle = '#ffe4bb'; p.lineWidth = 2
      p.beginPath(); p.moveTo(-8,0); p.lineTo(-3,0); p.moveTo(8,0); p.lineTo(3,0)
      p.moveTo(0,-8); p.lineTo(0,-3); p.moveTo(0,8); p.lineTo(0,3); p.stroke()
      if (phase === 'active') {
        p.strokeStyle = '#ffdb98'; p.lineWidth = 3
        const shock = Math.min(1,(state.tick-hazard.fireTick+1)/Math.max(1,hazard.endTick-hazard.fireTick))
        p.beginPath(); p.arc(0,0,Math.max(3,radius*shock),0,tau); p.stroke()
      }
    } else if (kind === 'blast') {
      p.translate(to.x,to.y)
      p.fillStyle = phase === 'warning' ? '#f87a4928' : '#ff9c526b'
      p.strokeStyle = ink
      p.beginPath(); p.arc(0,0,radius,0,tau); p.fill(); p.stroke()
      // A tightening fuse and four inward ticks identify a targeted area even without color.
      const progress = Math.max(0,Math.min(1,(state.tick-hazard.startTick)/Math.max(1,hazard.fireTick-hazard.startTick)))
      if (phase === 'warning') {
        p.strokeStyle = '#ffdda6'
        p.setLineDash([4,5])
        p.beginPath(); p.arc(0,0,Math.max(4,radius*(1-progress)),0,tau); p.stroke()
        p.setLineDash([])
      }
      p.strokeStyle = phase === 'warning' ? ink : '#fff3ba'
      for (let i=0;i<4;i++) {
        p.rotate(Math.PI/2)
        p.beginPath(); p.moveTo(radius-4,-4); p.lineTo(radius-10,0); p.lineTo(radius-4,4); p.stroke()
      }
      p.beginPath(); p.moveTo(-5,0); p.lineTo(5,0); p.moveTo(0,-5); p.lineTo(0,5); p.stroke()
    } else if (phase === 'warning') {
      p.strokeStyle = ink
      p.globalAlpha = .62
      p.setLineDash(kind === 'fan' ? [5,6] : [12,6])
      p.beginPath(); p.moveTo(from.x,from.y); p.lineTo(to.x,to.y); p.stroke()
    } else {
      const angle = Math.atan2(to.y-from.y,to.x-from.x)
      p.translate(hazard.x,hazard.y); p.rotate(angle)
      if (!quiet) {
        const length = Math.min(radius*8,Math.hypot(hazard.x-from.x,hazard.y-from.y))
        if (length > radius*2.3) {
          const wake = p.createLinearGradient(-length,0,0,0)
          wake.addColorStop(0,ink+'00')
          wake.addColorStop(1,ink)
          p.fillStyle = wake
          p.beginPath(); p.moveTo(-length,0); p.lineTo(0,-radius*.8); p.lineTo(0,radius*.8); p.fill()
        }
      }
      p.fillStyle = '#381e31'; p.strokeStyle = ink
      p.beginPath(); p.moveTo(radius+1,0); p.lineTo(0,-radius); p.lineTo(-radius*2.3,0); p.lineTo(0,radius); p.closePath(); p.fill(); p.stroke()
      p.fillStyle = '#ffe6c0'
      p.beginPath(); p.arc(0,0,Math.max(1.8,radius*.5),0,tau); p.fill()
    }
    p.restore()
  }
}

export function drawArsenalShot(p: Pen, shot: SurvivalShot, quiet: boolean, spatial = false) {
  const { kind, from, to } = shot
  if (kind !== 'rail' && kind !== 'seeker' && kind !== 'blade' && kind !== 'turret') return false
  const dx = to.x-from.x, dy = to.y-from.y, length = Math.hypot(dx,dy)
  p.save()
  const lift = spatial ? 0 : kind === 'turret' ? 16 : 11
  p.translate(from.x,from.y-lift); p.rotate(Math.atan2(dy,dx))
  if (kind === 'blade') {
    const r = length
    p.fillStyle = '#90f5e12e'; p.strokeStyle = '#bafde8'; p.lineWidth = 2
    p.beginPath(); p.moveTo(0,0); p.arc(0,0,r,-.31,.31); p.closePath(); p.fill()
    p.beginPath(); p.moveTo(6,0); p.quadraticCurveTo(r*.63,-r*.18,r,0)
    p.quadraticCurveTo(r*.76,r*.085,r*.50,r*.035); p.closePath(); p.fill(); p.stroke()
  } else {
    p.strokeStyle = kind === 'rail' ? '#a09aff' : kind === 'seeker' ? '#ffcc83' : '#77f9a7'
    p.lineWidth = kind === 'rail' ? 6 : 3
    if (kind === 'turret') p.setLineDash([10,4])
    p.beginPath(); p.moveTo(0,0); p.lineTo(length,0); p.stroke()
    p.strokeStyle = '#edf7ef'; p.lineWidth = 1.4; p.stroke()
    if (kind === 'seeker') {
      p.fillStyle = '#ffb971'
      p.beginPath(); p.moveTo(length,0); p.lineTo(length-13,-4); p.lineTo(length-10,0)
      p.lineTo(length-13,4); p.closePath(); p.fill()
    }
    if (spatial) { p.restore(); return true }
    p.setLineDash([])
    const size = kind === 'turret' ? 8 : kind === 'rail' ? 10 : 5
    const muzzle = Math.min(length,kind === 'turret' ? 24 : 19)
    const scale = quiet ? .56 : Math.max(.32,1-shot.age/.2)
    p.save()
    p.translate(muzzle,0); p.scale(scale,scale)
    p.fillStyle = kind === 'turret' ? '#9bffc3' : kind === 'rail' ? '#d4bbff' : '#ffd392'
    p.beginPath(); p.moveTo(-3,-size*.6); p.lineTo(4,-2); p.lineTo(size*1.7,0)
    p.lineTo(4,2); p.lineTo(-3,size*.6); p.lineTo(0,0); p.fill()
    p.restore()
    p.translate(length,0); p.strokeStyle = kind === 'turret' ? '#adffcf' : '#ffe7cd'
    p.lineWidth = quiet ? 1.5 : 2.3
    const reach = quiet ? size : size*(.72+Math.min(1,shot.age/.18))
    for (let i=0;i<4;i++) {
      p.rotate(Math.PI/2)
      p.beginPath(); p.moveTo(2,1); p.lineTo(reach,3); p.stroke()
    }
  }
  p.restore()
  return true
}
