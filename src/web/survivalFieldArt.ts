import type { SurvivalEnemyKind } from '../shared/survival'
import type { SurvivalBuff, SurvivalSupply } from '../shared/survivalSupplies'

type Pen = CanvasRenderingContext2D
const steel = '#233745'
const edge = '#182b36'

function panel(p: Pen, fill: string, vertices: readonly number[], rim = edge) {
  p.fillStyle = fill
  p.strokeStyle = rim
  p.lineWidth = 1.6
  p.beginPath()
  p.moveTo(vertices[0], vertices[1])
  for (let i = 2; i < vertices.length; i += 2) p.lineTo(vertices[i], vertices[i+1])
  p.closePath(); p.fill(); p.stroke()
}

function plate(p: Pen, color: string, x: number, y: number, w: number, h: number) {
  p.fillStyle = color; p.fillRect(x, y, w, h)
}

export const supplyColors: Record<SurvivalBuff,string> = {
  haste: '#7ce4e9', plating: '#ffbe88', barrier: '#91caff', rapid: '#ffadcb', mending: '#9ff0ae',
}

// Each capsule carries its own pictogram, including in the reduced-motion view.
export function supplyGlyph(p: Pen, kind: SurvivalBuff) {
  p.strokeStyle = '#142d3d'; p.fillStyle = '#142d3d'; p.lineWidth = 2.3
  p.lineCap = 'square'; p.lineJoin = 'miter'; p.beginPath()
  if (kind === 'mending') {
    p.fillRect(-1.5,-5,3,10); p.fillRect(-5,-1.5,10,3)
  } else if (kind === 'barrier') {
    p.moveTo(0,-5); p.lineTo(4.5,-3.5); p.lineTo(3.5,1.5); p.lineTo(0,5); p.lineTo(-3.5,1.5); p.lineTo(-4.5,-3.5); p.closePath(); p.stroke()
  } else if (kind === 'plating') {
    for (const y of [-3,1]) { p.moveTo(-4,y); p.lineTo(0,y+2.5); p.lineTo(4,y) }
    p.stroke()
  } else if (kind === 'haste') {
    for (const x of [-4.5,.5]) { p.moveTo(x,-4); p.lineTo(x+3.5,0); p.lineTo(x,4) }
    p.stroke()
  } else {
    p.moveTo(1,-6); p.lineTo(-4,1); p.lineTo(-.5,1); p.lineTo(-1,6); p.lineTo(5,-1); p.lineTo(1,-1); p.closePath(); p.fill()
  }
}

export function drawFieldSupply(p: Pen, supply: SurvivalSupply, seconds: number, quiet: boolean) {
  p.save(); p.translate(supply.x,supply.y)
  p.fillStyle = '#192f3d94'; p.beginPath(); p.ellipse(0,2,13,5,0,0,Math.PI*2); p.fill()
  if (supply.kind === 'chest') {
    const bright = supply.quality === 'rare' ? '#efd2ff' : '#ffe192'
    const band = supply.quality === 'rare' ? '#b486d5' : '#d79a50'
    panel(p,'#4b464e',[-13,-10,-9,-17,8,-17,13,-10,13,0,9,3,-11,3,-13,0])
    panel(p,band,[-13,-10,-9,-16,8,-16,12,-10])
    for (const x of [-9,6]) plate(p,bright,x,-13,3,13)
    plate(p,steel,-12,-8,24,2); plate(p,bright,-3,-9,6,6); plate(p,steel,-1,-7,2,3)
    if (supply.quality === 'rare') panel(p,bright,[-3,-17,0,-22,3,-17,0,-15])
  } else {
    const lift = quiet ? 0 : Math.sin(seconds*2.4+supply.id)*1.2
    p.translate(0,lift-8)
    panel(p,'#42566b',[-9,-6,-5,-10,5,-10,9,-6,9,6,5,10,-5,10,-9,6])
    panel(p,supplyColors[supply.buff],[-7,-5,-4,-7,4,-7,7,-5,7,5,4,7,-4,7,-7,5])
    supplyGlyph(p,supply.buff)
  }
  p.restore()
}

export function batteryMarker(p: Pen, x: number, y: number) {
  p.save(); p.translate(x,y)
  panel(p,'#ad363a',[-4.7,-4.7,3,-4.7,5.5,-2.2,5.5,5,-5,5,-5,-2.3],'#ffe4bc')
  plate(p,'#fff1ca',-2,0,4,2); plate(p,'#fff1ca',0,-4,2,5)
  p.restore()
}

// Anchored outriggers and twin barrels contrast with the compact green field turret.
export function drawEnemyBattery(p: Pen, angle: number, charging: boolean) {
  for (const side of [-1,1]) {
    panel(p,steel,[side*22,2,side*19,-9,side*12,-10,side*13,3])
    plate(p,'#fca878',side*18-3,-3,6,3)
  }
  panel(p,'#814247',[-18,-5,-15,-17,-7,-22,9,-22,18,-16,19,-6,14,0,-13,0])
  panel(p,'#c67058',[-15,-15,-8,-22,8,-22,15,-15,10,-10,-10,-10])
  plate(p,edge,-8,-6,16,4)
  for (const x of [-5,0,5]) plate(p,'#ef9c73',x-1,-6,2,2)
  p.save(); p.translate(0,-17); p.rotate(angle)
  for (const y of [-4,4]) {
    panel(p,steel,[3,y-3,20,y-3,27,y-2,27,y+2,20,y+3,3,y+3])
    plate(p,charging ? '#ffeaa8':'#df967e',21,y-2,5,4)
  }
  panel(p,'#a84845',[-9,-8,3,-9,9,-5,9,5,3,9,-9,7,-12,0])
  plate(p,charging ? '#ffefa0':'#ffd299',-4,-3,5,5)
  p.restore()
}

export function drawDroneRig(p: Pen, kind: SurvivalEnemyKind, radius: number, phase: number, variant: number) {
  p.save(); p.scale(radius/13,radius/13)
  const bob = phase*.5
  if (kind === 'bomber') {
    for (const side of [-1,1]) {
      const x = side*9
      panel(p,steel,[x-5,-10,x+3,-10,x+6,-6,x+5,0,x-4,1,x-6,-3])
      for (const k of [-3,0,3]) plate(p,'#8c9ca6',x+k,-5,1.5,3)
      plate(p,'#b58163',x-4,-11,8,2)
      if (variant) plate(p,'#efb68a',x-2,-14+bob,4,3)
    }
  } else if (kind === 'sentinel') {
    for (const side of [-1,1]) {
      panel(p,'#90504f',[side*5,-13,side*13,-17,side*19,-10,side*18,-4,side*13,-11,side*7,-7])
      panel(p,steel,[side*7,-6,side*15,-8,side*16,-2,side*21,3,side*13,3,side*10,-1])
    }
    for (const side of [-1,1]) {
      panel(p,'#cd8157',[side*5,-29,side*8,-36,side*6,-36,side*2,-30])
      plate(p,'#ffe8a0',side*7-1,-37,2.3,2.3)
    }
  } else if (kind === 'volley') {
    for (const side of [-1,1]) panel(p,'#c988a6',[side*6,-16,side*16,-26,side*15,-14,side*8,-9])
  } else if (kind === 'gunner') {
    panel(p,'#aa7971',[-9,-12,-13,-18,-12,-27,-8,-27,-8,-19,-4,-15])
    plate(p,'#ffd198',-14,-29,5,3)
  }
  p.restore()
}

// The three close-range families have their own chassis, with the same dark visor,
// luminous eyes and bevelled metal plates as the station robots.
export function drawPatrolChassis(p: Pen, kind: 'scout' | 'brute' | 'dasher', radius: number, angle: number, bob: number, variant: number) {
  p.save(); p.scale(radius/13,radius/13)
  if (Math.cos(angle)<0) p.scale(-1,1)
  if (kind === 'scout') {
    p.translate(0,bob*.55)
    for (const side of [-1,1]) {
      panel(p,steel,[side*4,-15,side*13,-19,side*15,-16,side*7,-11])
      p.fillStyle = '#acb9b3'; p.strokeStyle = steel; p.lineWidth = 1.6
      p.beginPath(); p.ellipse(side*14,-19,7,2.5,0,0,Math.PI*2); p.fill(); p.stroke()
      plate(p,'#ffd08a',side*14-1.5,-21,3,3)
    }
    panel(p,'#a25840',[-10,-13,-7,-21,5,-23,12,-18,11,-10,5,-6,-5,-7])
    panel(p,'#eea96a',[-9,-16,-6,-21,5,-23,11,-18,6,-15])
    panel(p,steel,[-2,-15,11,-17,12,-12,6,-9,-1,-10])
    plate(p,'#fff2a5',4,-14,5,2)
    plate(p,'#a6dfd6',-3,-5,5,2)
    if (variant) { plate(p,steel,-4,-26,2,5); plate(p,'#ffe29d',-5,-27,4,2) }
  } else if (kind === 'dasher') {
    panel(p,steel,[-16,-1,-13,-6,7,-9,18,-5,13,0,0,2])
    panel(p,'#ba813b',[-13,-6,-17,-18,-8,-15,-2,-8,12,-10,18,-5,7,-3,-8,-2])
    panel(p,'#e1af57',[-10,-9,-12,-24,-6,-20,-2,-11,6,-15,12,-12,16,-7,4,-7])
    panel(p,steel,[-1,-12,7,-15,14,-10,4,-9])
    plate(p,'#88f7e8',6,-12,4,2)
    plate(p,'#99f2e5',-16,-5,6,2)
    if (variant) { plate(p,'#ffe6a0',-9,-15,3,4); plate(p,'#ffe6a0',-5,-11,3,3) }
  } else {
    panel(p,steel,[-16,-6,-11,-12,10,-12,16,-7,13,0,-12,0])
    for (const x of [-10,-5,0,5,10]) plate(p,'#95a3a8',x,-5,3,2)
    panel(p,'#82758f',[-14,-8,-12,-17,-7,-21,9,-20,15,-14,13,-7,6,-5,-9,-5])
    panel(p,'#b7a6c5',[-12,-17,-7,-22,7,-23,13,-18,7,-15,-6,-15])
    panel(p,steel,[0,-15,12,-17,14,-13,11,-10,0,-10])
    plate(p,'#ffce86',3,-13,7,2)
    plate(p,'#c2bfd0',-10,-12,5,2)
    if (variant) { plate(p,'#deb473',-10,-17,2,4); plate(p,'#deb473',-6,-18,2,4) }
  }
  p.restore()
}
