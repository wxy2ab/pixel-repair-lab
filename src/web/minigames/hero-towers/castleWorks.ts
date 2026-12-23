import * as THREE from 'three'
import { CASTLE_SOCKET } from './castleRig'
import type { Engine } from './engine'
import type { Effects } from './fx'
import type { CastleStyle } from './types'

// Surveyed on the four shipped Sculta meshes. Keep the stair or arch open, leave
// the original fire bowls on the great gate clear and build within the footings.
const FIT = {
  keep:      { front: [1.72, .95, 2.55], rear: [2.05, -1.3, 2.35], hall: [-.85, 2.75], radius: 2.8 },
  citadel:   { front: [2.72, 1.55, 3.38], rear: [2.72, -1.75, 3.72], hall: [-.7, 4.29], radius: 3.6 },
  palace:    { front: [3.32, 1.1, 3.35], rear: [3.32, -2.3, 4.05], hall: [-.65, 5.2], radius: 3.8 },
  greatgate: { front: [2.27, 1, 5.4], rear: [2.27, -1.05, 5.88], hall: [-.66, 5.08], radius: 3.2 },
}
const GOLD = '#ffcb52', BRASS = '#bc6c27', STEEL = '#536488', STONE = '#e4d8c0'
const BLUE = '#2254ae', SKY = '#51d9ff', SHADOW = '#172339', RUBY = '#d9313e'

// Bake the stone and metal into one vertex-coloured mesh per added storey.
// All the temporary primitives stay CPU-side. The finished geos belong to the scene.
function masonry(style: CastleStyle, level: number) {
  const xyz: number[] = [], rgb: number[] = []
  const color = new THREE.Color()
  function append(geo: THREE.BufferGeometry, paint: string, x: number, y: number, z: number) {
    const pos = geo.getAttribute('position'), index = geo.index
    color.set(paint)
    for (let i = 0, n = index?.count ?? pos.count; i < n; i++) {
      const v = index ? index.getX(i) : i
      xyz.push(pos.getX(v) + x, pos.getY(v) + y, pos.getZ(v) + z)
      rgb.push(color.r, color.g, color.b)
    }
    geo.dispose()
  }
  function drum(x: number, y: number, z: number, r: number, top: number, height: number, paint: string) {
    append(new THREE.CylinderGeometry(top,r,height,8,1,false,Math.PI/8),paint,x,y+height/2,z)
  }
  function box(x: number, y: number, z: number, w: number, h: number, d: number, paint: string, yaw = 0) {
    append(new THREE.BoxGeometry(w,h,d).rotateY(yaw),paint,x,y,z)
  }
  const { front:[fx,fz,fy], rear:[rx,rz,ry], hall:[hz,hy] } = FIT[style]
  const gun = CASTLE_SOCKET[style]
  if (level === 2) {
    // Armoured firing platform, gold chevrons, iron footings round the two gate towers.
    const top = gun.y - .37 * 1.25
    drum(0,top-.54,gun.z,.57,.8,.36,STEEL)
    drum(0,top-.18,gun.z,.86,.86,.12,GOLD)
    drum(0,top-.06,gun.z,.76,.76,.06,SHADOW)
    for (const side of [-1,1]) {
      const x = side * fx
      if (style === 'greatgate') {
        box(x,.5,0,1.57,.86,3.5,STEEL)
        box(x,.98,0,1.6,.14,3.54,GOLD)
        box(x,fy,0,1.55,.22,3.42,GOLD)
      } else {
        const r = style === 'palace' ? .49 : .8
        const bottom = style === 'palace' ? .8 : .01
        drum(x,bottom,fz,r+.12,r,.82,STEEL)
        drum(x,bottom+.79,fz,r+.05,r+.05,.14,GOLD)
        drum(x,fy,fz,r+.06,r+.06,.2,GOLD)
        drum(x,fy+.2,fz,r+.05,r,.23,BLUE)
      }
      const face = fz + (style === 'palace' ? .4 : .72)
      box(x,fy-.57,face,.47,1.04,.09,RUBY)
      box(x,fy-.05,face,.68,.13,.16,GOLD)
      append(new THREE.OctahedronGeometry(.24).scale(.82,1.48,.42),GOLD,x,fy-.52,face+.05)
    }
  } else if (level === 3) {
    // Two raised watchtowers, each with a lantern gallery and a blue double roof.
    for (const side of [-1,1]) {
      const x = rx * side
      drum(x,ry-.34,rz,.63,.65,1.51,STONE)
      drum(x,ry+.18,rz,.78,.68,.2,BRASS)
      for (let j=0;j<8;j++) {
        const angle = j*Math.PI/4
        box(x+Math.sin(angle)*.61,ry+.8,rz+Math.cos(angle)*.61,.19,.54,.04,SHADOW,angle)
      }
      drum(x,ry+1.11,rz,.67,.86,.19,GOLD)
      drum(x,ry+1.3,rz,.85,.45,.56,BLUE)
      drum(x,ry+1.86,rz,.54,.49,.11,GOLD)
      drum(x,ry+1.97,rz,.49,.055,.78,BLUE)
      drum(x,ry+2.73,rz,.125,0,.45,GOLD)
    }
  } else {
    // A fluted crown around the central keep. Its blue beacon and raised standards
    // identify the highest rank even on the night maps.
    drum(0,hy,hz,.91,.9,1.17,STONE)
    drum(0,hy+.08,hz,.98,.98,.2,GOLD)
    for (let j=0;j<8;j++) {
      const angle = j*Math.PI/4, x = Math.sin(angle), z = Math.cos(angle)
      box(x*.85,hy+.74,hz+z*.85,.38,.69,.04,BLUE,angle)
      box(x*.86,hy+.74,hz+z*.86,.13,.46,.05,SKY,angle)
      drum(x*.93,hy+1.45,hz+z*.93,.21,0,j%2 ? .6 : .98,GOLD)
    }
    drum(0,hy+1.12,hz,.94,1.17,.23,BRASS)
    drum(0,hy+1.35,hz,1.17,1.17,.2,GOLD)
    drum(0,hy+1.55,hz,.86,.19,.85,BLUE)
    drum(0,hy+2.35,hz,.3,.3,.19,GOLD)
    append(new THREE.OctahedronGeometry(.41).scale(1,1.75,1),SKY,0,hy+3.1,hz)
    for (const side of [-1,1]) {
      const x = fx * side, y = fy + (style === 'greatgate' ? .7 : 1.33)
      const z = style === 'greatgate' ? 1.22 : fz
      drum(x,y-.95,z,.35,.1,1.27,GOLD)
      drum(x,y+.32,z,.06,.055,1.32,GOLD)
      drum(x,y+1.62,z,.13,0,.26,GOLD)
      box(x-side*.4,y+1.21,z,.81,.53,.065,RUBY)
      box(x-side*.84,y+1.29,z,.22,.37,.065,RUBY)
      box(x-side*.21,y+1.21,z,.13,.57,.09,GOLD)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(xyz,3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(rgb,3))
  geo.computeVertexNormals()
  return geo
}

export class CastleWorks {
  private level = 1
  private gun = new THREE.Group()
  private raised?: THREE.Mesh
  private buildTime = 0
  private lastShot = 0

  constructor(private keep: THREE.Group, private style: CastleStyle, level: number,
    private stone: THREE.Material, private ballista: () => THREE.Mesh[]) {
    // A loaded game starts fully built without replaying the upgrade flash.
    this.build(level)
  }
  private build(level: number) {
    while (this.level < level) {
      // Several quick purchases must leave all earlier additions fully raised.
      if (this.raised) this.raised.scale.y = 1
      const mesh = this.raised = new THREE.Mesh(masonry(this.style, ++this.level), this.stone)
      mesh.castShadow = true
      this.keep.add(mesh)
      if (this.level === 2) {
        const { y, z } = CASTLE_SOCKET[this.style]
        this.gun.position.set(0,y-.37*1.25,z)
        this.gun.scale.setScalar(1.25)
        for (const part of this.ballista()) {
          part.castShadow = true
          this.gun.add(part)
        }
        this.keep.add(this.gun)
      }
    }
  }
  update(e: Pick<Engine, 'castleLevel' | 'castleShotT' | 'castleAimAngle'>, dt: number, fx: Effects) {
    if (e.castleLevel < 2) return false
    const { x, z } = this.keep.position
    const { y, z: forward } = CASTLE_SOCKET[this.style]
    const { radius, hall, rear } = FIT[this.style]
    let shadow = false
    if (e.castleLevel > this.level) {
      this.build(e.castleLevel)
      const top = this.level === 2 ? y : this.level === 3 ? rear[2]+3 : hall[1]+3.1
      const tint = this.level === 4 ? SKY : GOLD
      fx.ring(x,z,radius*.65,radius*1.3,tint,.46,.85)
      if (fx.reduced) shadow = true
      else {
        this.buildTime = .42
        fx.vfx.coil(x,z,radius,top,tint,'#fff6bc',.68,1.15,.2)
        fx.vfx.rise(x,z,radius,tint,18,radius*.74,1.4)
        fx.vfx.skirt(x,z,radius,9)
        fx.vfx.after(.43, () => fx.vfx.spell(x,top,z,tint,1.4))
      }
    }
    if (this.raised && this.buildTime > 0) {
      this.buildTime = Math.max(0,this.buildTime-dt)
      this.raised.scale.y = 1 - .38 * (this.buildTime/.42) ** 2
      shadow = this.buildTime === 0
    }
    const angle = this.keep.rotation.y
    const delta = e.castleAimAngle-angle
    const yaw = Math.atan2(Math.sin(delta), Math.cos(delta)) * (fx.reduced ? 1 : 1-THREE.MathUtils.smoothstep(e.castleShotT,1.2,1.8))
    this.gun.rotation.y = yaw
    const kick = fx.reduced ? 0 : .2 * Math.max(0, 1-e.castleShotT/.2)
    this.gun.position.x = -Math.sin(yaw)*kick
    this.gun.position.y = (y-.37*1.25) * (this.level === 2 ? this.raised!.scale.y : 1)
    this.gun.position.z = forward-Math.cos(yaw)*kick
    if (e.castleShotT < this.lastShot && !fx.reduced) {
      const ox = x+Math.sin(angle)*forward, oz = z+Math.cos(angle)*forward
      fx.vfx.strike(ox,y,oz,ox-Math.sin(e.castleAimAngle),oz-Math.cos(e.castleAimAngle),5,GOLD,.65)
    }
    this.lastShot = e.castleShotT
    return shadow
  }
}
