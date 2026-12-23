import * as THREE from 'three'
import type { BossBody } from './bosslook'
import type { BossAspect, BossDuel } from './bossDuels'
import { BOSS_HUES } from './bossGlyphs'

const AXIS = new THREE.Vector3(0, 1, 0)
const WHITE = new THREE.Color(0xffffff)
const TAU = Math.PI * 2
const sides = [-1,1]
const dark: Record<BossAspect, string> = {
  stone:'#714943', frost:'#337ecb', tide:'#123bb1', flame:'#c91c24', storm:'#6851dd',
  grove:'#157344', venom:'#7636a5', void:'#411472', sun:'#ed7322', blood:'#700739',
}

/** Spell constructs, attached to the very same matrix as the moving body.
 * A single faceted shard, stretched into blades, spars and segments of light;
 * no extra copy of the original character, rig, hit box or targeting radius. */
export class BossMantle {
  readonly mesh: THREE.InstancedMesh<THREE.OctahedronGeometry, THREE.MeshBasicMaterial>
  private readonly root = new THREE.Matrix4()
  private readonly part = new THREE.Matrix4()
  private readonly dir = new THREE.Vector3()
  private readonly position = new THREE.Vector3()
  private readonly scale = new THREE.Vector3()
  private readonly rotation = new THREE.Quaternion()
  private readonly shade = new THREE.Color()
  private readonly hue = new THREE.Color()
  private readonly tip = new THREE.Color()
  private count = 0

  constructor() {
    const shape = new THREE.OctahedronGeometry(1)
    const normal = shape.getAttribute('normal')
    const tints = new THREE.BufferAttribute(new Float32Array(normal.count * 3), 3)
    for (let i = 0; i < normal.count; i++) {
      const tone = .68 + normal.getY(i) * .34 + normal.getX(i) * .24
      tints.setXYZ(i, tone, tone, tone)
    }
    shape.setAttribute('color', tints)
    this.mesh = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true }), 2048)
    this.mesh.name = 'Boss conjurations'
    this.mesh.frustumCulled = false
    this.mesh.setColorAt(0, this.hue)
    this.mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.begin()
    this.end()
  }

  begin() { this.count = 0 }
  end() {
    this.mesh.visible = this.count > 0
    this.mesh.count = this.count
    if (this.count) for (const a of [this.mesh.instanceMatrix, this.mesh.instanceColor!]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, this.count * a.itemSize)
      a.needsUpdate = true
    }
  }
  dispose() {
    this.mesh.removeFromParent()
    this.mesh.geometry.dispose()
    this.mesh.material.dispose()
    this.mesh.dispose()
  }

  private blade(x: number,y: number,z: number, X: number,Y: number,Z: number, r: number, color = this.hue) {
    if (this.count >= this.mesh.instanceMatrix.count) return
    this.dir.set(X-x, Y-y, Z-z)
    const length = this.dir.length()
    this.position.set((x+X)*.5, (y+Y)*.5, (z+Z)*.5)
    this.rotation.setFromUnitVectors(AXIS, this.dir.normalize())
    this.scale.set(r, length*.5, r)
    this.part.compose(this.position, this.rotation, this.scale).premultiply(this.root)
    this.mesh.setMatrixAt(this.count, this.part)
    this.mesh.setColorAt(this.count++, color)
  }

  /** A broken halo in the tilted plane behind the shoulders. */
  private halo(n: number, radius: number, a: number, sun: boolean) {
    for (let i = 0; i < n; i++) {
      const t = a + TAU*i/n, c = Math.cos(t), s = Math.sin(t)
      const x = c*radius, y = .62 + s*radius, z = -.78 - s*.48
      const dx = s*radius*2.8/n, dy = c*radius*2.8/n
      this.blade(x+dx,y-dy,z+dy*.52, x-dx,y+dy,z-dy*.52, .088, i%2 ? this.hue : this.tip)
      if (sun || i%3 === 0) {
        const ray = i%2 ? .27 : .5
        this.blade(x,y,z, x+c*ray,y+s*ray,z-s*ray*.52, .1)
      }
    }
  }

  draw(kind: string, duel: BossDuel, body: BossBody, pose: THREE.Matrix4, clock: number, reduced: boolean) {
    if (duel.phase !== 2) return
    const {aspect, chapter} = duel.profile
    const time = reduced ? 0 : clock
    const open = reduced ? 1 : 1 - .94 * Math.min(1, duel.ascendT / 1.25)**3
    const height = body.h - body.low
    const unit = THREE.MathUtils.clamp(Math.max(height, body.w, body.l)*.286, .85, 3.08)
    const size = unit * open / body.scale * (chapter ? 1.09 : 1)
    const rise = (body.low + height*.64 + Math.sin(time*2.6)*.04*unit) / body.scale
    this.root.makeScale(size, size, size).setPosition(0, rise, 0).premultiply(pose)
    this.hue.set(BOSS_HUES[aspect])
    this.shade.set(dark[aspect])
    this.tip.copy(this.hue).lerp(WHITE, .78)
    const flap = Math.sin(time*3.4) * .17
    const cast = duel.cast && !reduced ? 1 - duel.cast.remaining/duel.cast.duration : 0
    const king = kind === 'demonKing'

    // Great weapons flank the unit so a body or a shield never hides them.
    if (aspect === 'sun' || aspect === 'void') {
      this.halo(king ? 20 : 14, king ? 1.28 : 1.04, time*.32, aspect === 'sun')
      if (aspect === 'void') {
        // Burning pupil and opposing lids above the demon's horns.
        const y = king ? 1.5 : 1.22
        for (const s of sides) {
          this.blade(s*.62,y,-1.2, 0,y+.28,-1.33, .09)
          this.blade(s*.62,y,-1.2, 0,y-.24,-1.05, .09)
        }
        this.blade(0,y-.26,-1.07, 0,y+.32,-1.35, .16, this.tip)
      }
    }
    for (const side of sides) {
      const x = side * (1.19 + cast*.13)
      const lift = .12*side*Math.sin(time*2.3) + cast*.45
      switch (aspect) {
        case 'stone': {
          // Obsidian floating maul, capped in hot mineral seams.
          this.blade(x,-.9+lift,.38, x,.82+lift,.38, .115, this.shade)
          this.blade(x-.58,.52+lift,.38, x+.58,.52+lift,.38, .42, this.shade)
          this.blade(x-.67,.68+lift,.38, x+.67,.68+lift,.38, .24)
          this.blade(x,.35+lift,.65, x,.95+lift,.45, .14, this.tip)
          for (let i=0; i<3; i++) {
            const a = time*1.25 + i*TAU/6, dx = side*Math.sin(a)*1.17, dz = side*Math.cos(a)*1.17
            const h = -.55 + Math.sin(2*a)*.21
            this.blade(dx,h-.32,dz, dx,h+.25,dz, .23, i===1 ? this.hue : this.shade)
          }
          break
        }
        case 'frost':
        case 'flame':
          // Ice fans point out and down. Fire plumes stream up and backwards.
          for (let i=0; i<5; i++) {
            const fire = aspect === 'flame'
            const dx = side * (fire ? 1.8-i*.29 : 1.92-i*.24)
            const dy = (fire ? .62+i*.23 : -.66+i*.5) + flap + cast*.24
            const dz = -.5 - (fire ? i*.22 : .1*i)
            this.blade(side*.22,-.24,-.2, dx,dy,dz, .26-i*.019, this.shade)
            this.blade(side*.55,.01,-.18, dx*1.07,dy+.17,dz, .155)
            this.blade(dx*.81,dy-.04,dz, dx*1.07,dy+.23,dz, .083, this.tip)
          }
          this.blade(side*.35,.52,.14, side*.8,1.22,-.16, .24)
          this.blade(side*.76,1.09,-.15, side*.64,1.63,-.44, .12, this.tip)
          break
        case 'tide':
          this.blade(x,-1+lift,.45, x,1.4+lift,.45, .103, this.tip)
          for (let i=-1; i<=1; i++) {
            this.blade(x,.26+lift,.45, x+i*.34,.54+lift,.45, .11)
            this.blade(x+i*.34,.46+lift,.45, x+i*.34,1.48+lift-.31*Math.abs(i),.45, .13)
          }
          for (let i=0; i<3; i++)
            this.blade(side*.23,-.24,-.22, side*(1.54-i*.32),.12+i*.34+flap,-1.15, .22, i===0 ? this.shade : this.hue)
          break
        case 'storm':
          for (let i=0; i<2; i++) {
            const y = .21+i*.73+flap
            this.blade(side*.25,0,-.22, side*1.54,y,-.75, .17, this.shade)
            this.blade(side*.34,.14,-.33, side*1.58,y+.12,-.75, .11)
            this.blade(side*1.48,y+.07,-.75, side*1.16,y-.41,-.55, .09, this.tip)
            this.blade(side*1.15,y-.38,-.55, side*2.08,y+.13,-.98, .114)
          }
          this.blade(x,-.92+lift,.16, x,.86+lift,.4, .12, this.tip)
          this.blade(x,.33+lift,.3, x+side*.16,1.4+lift,.54, .185)
          break
        case 'grove':
          this.blade(side*.31,.09,-.18, side*1.1,.98,-.31, .185, this.shade)
          this.blade(side*.94,.84,-.31, side*1.6,1.04,-.6, .114)
          for (let i=0; i<3; i++) {
            const dx = side*(.85+i*.34), y = .68+i*.16
            this.blade(dx,y,-.34, dx+side*.06,y+.68-i*.12,-.59, .115)
            this.blade(dx,y+.18,-.48, dx+side*.31,y+.63-i*.12,-.52, .135, this.tip)
            this.blade(side*.23,-.36,-.4, side*(1.48-i*.25),i*.32+flap,-.94, .235)
          }
          break
        case 'venom':
          this.blade(side*.33,.06,0, side*1.38,.35+lift,.13, .28, this.shade)
          this.blade(side*1.24,.29+lift,.16, side*1.68,.2+lift,.94, .24)
          this.blade(side*1.61,.2+lift,.85, side*1.09,-.1+lift,1.58, .16, this.tip)
          this.blade(side*.84,.04+lift,.19, side*1.21,.13+lift,1.08, .2)
          this.blade(side*.3,.37,-.42, side*1.11,1.16,-.93, .26, this.shade)
          this.blade(side*1.05,1.04,-.91, side*.62,1.39,-.57, .12)
          break
        case 'sun':
          this.blade(x,-.96+lift,.52, x,.25+lift,.52, .137, this.shade)
          this.blade(x-.4,lift,.52, x+.4,lift,.52, .14)
          this.blade(x,-.15+lift,.52, x,1.65+lift,.52, .23, this.tip)
          this.blade(x,-.05+lift,.76, x,1.56+lift,.54, .095)
          break
        case 'blood':
        case 'void':
          if (aspect === 'blood' || king) {
            // A segmented wing: dark membrane, lit struts and long outer hook.
            for (let i=0; i<7; i++) {
              const dx = side*(.8+i*.205), h = -.54 + .17*i + flap - .18*(i%2)
              this.blade(side*.79,.86,-.62, dx,h,-.69, .25, this.shade)
              if (i%2===0) this.blade(side*.84,.9,-.49, dx,h-.24,-.55, .085)
            }
            this.blade(side*.27,.04,-.32, side*.95,1.08+flap,-.66, .15)
            this.blade(side*.74,1.02+flap,-.64, side*2.16,.48+flap,-.79, .126)
          }
          this.blade(x,-1+lift,.5, x,.93+lift,.55, .12)
          this.blade(x,.74+lift,.55, x+side*.54,.53+lift,.65, .18, this.tip)
          this.blade(x+side*.43,.63+lift,.63, x+side*.75,-.2+lift,.78, .155)
          break
      }
    }
    if (chapter) {
      this.regalia(kind, time, cast)
      // The seal above the last defender of each chapter is a floating diadem.
      const top = (height / unit) * .32
      for (let i=-2; i<=2; i++) {
        const dx = i*.21, y = top - .11*Math.abs(i)
        this.blade(dx,y-.21,.12, dx*1.52,y+(king ? .94 : .56),-.1, .145, i%2 ? this.hue : this.tip)
      }
    }
  }

  /** Each chapter guardian inherits its school's weapon and adds a motif
   * from its own final attack. Keep the central face and aiming point clear. */
  private regalia(kind: string, t: number, phase: number) {
    if (kind === 'ninetail') {
      // A complete fan remains readable from overhead, including the middle tail.
      for (let i=-4; i<=4; i++) {
        const a = i*.33, dx = Math.sin(a), dz = -Math.cos(a)
        const h = .83 + .23*Math.sin(t*2.5+i)
        this.blade(dx*.35,-.66,-.53, dx*1.53,h,dz*1.44-.6, .268, this.shade)
        this.blade(dx*1.21,h-.35,dz*1.25-.6, dx*1.78,h+.22,dz*1.62-.6, .17, this.tip)
      }
      return
    }
    for (const s of sides) {
      const wave = s * Math.sin(t*2.3)
      switch (kind) {
        case 'bridgeTroll':
        case 'glacierColossus':
        case 'magmaTyrant':
          // A stepped mantle of basalt, glacier plates or molten vents.
          for (let i=0; i<3; i++) {
            const x = s*(.91+i*.17), h = .77-i*.19
            this.blade(x,-.21,.11, x+s*.26,h,-.32,.36, this.shade)
            this.blade(x,h-.29,.07, x+s*.29,h+.21,-.31,.21)
          }
          break
        case 'lanternBrood':
          for (let i=0; i<3; i++) {
            const x = s*(1.14+i*.32), z = -.26-i*.25
            this.blade(s*.31,.05,-.25, x,.87,z,.13,this.shade)
            this.blade(x,.94,z, x+s*.34,-.23,z+.11,.12)
          }
          break
        case 'avalancheOgre':
          this.blade(s*.46,.13,.35, s*1.18,.95,.12,.21)
          this.blade(s*.94,.69,.16, s*1.14,1.45,-.2,.13,this.tip)
          break
        case 'redsandPharaoh':
        case 'obeliskWarden': {
          const x = s*(kind === 'redsandPharaoh' ? 1.58 : 1.75)
          this.blade(x,-.83,-.35, x,.81,-.35,.244,this.shade)
          this.blade(x,.55,-.35, x,1.08,-.35,.17,this.tip)
          this.blade(x,-.56,-.14, x,.66,-.14,.065)
          break
        }
        case 'rebelWarlord':
          this.blade(s*.54,.24,-.7, s*.85,1.68,-.98,.079,this.tip)
          this.blade(s*.73,1.26,-.9, s*1.54,1.46,-1.21,.232)
          break
        case 'cragshell':
          for (let i=0;i<3;i++) this.blade(s*.41,.14,-.29, s*(.45+i*.28),1.14-i*.13,-.72,.176,this.tip)
          break
        case 'cannonQueen':
          for (let i=0; i<2; i++) {
            const x = s*(.76+i*.36)
            this.blade(x,.31,-.49, x,.59,.98,.216,this.shade)
            this.blade(x,.5,.64, x,.64,1.16,.136,this.tip)
          }
          break
        case 'abyssMinotaur':
        case 'dragonfireWarlord':
          this.blade(s*.25,.39,.27, s*1.08,.85,.36,.18,this.shade)
          this.blade(s*.95,.74,.33, s*.84,1.62,-.15,.14,this.tip)
          break
        case 'blazePhoenix':
          for (let i=0;i<3;i++) this.blade(s*.13,-.15,-.33, s*(.34+i*.36),.18+wave*.23,-2.29+i*.33,.18,i%2 ? this.tip : this.hue)
          break
        case 'thornshard':
        case 'rotheart':
          for (let i=0;i<4;i++) {
            const x = s*(1.01+i*.23)
            this.blade(s*.38,-.32,-.12, x,.54-i*.17,-.36,.164,this.shade)
            this.blade(x*.86,.48-i*.17,-.29, x+s*.14,.92-i*.2,-.55,.1,this.tip)
          }
          break
        case 'rogueArchmage':
        case 'evernightQueen': {
          const x = Math.cos(t)*1.48*s, z = Math.sin(t)*1.34*s
          this.blade(x,-.33+wave*.41,z, x,.61+wave*.41,z,.263)
          this.blade(x,-.14+wave*.41,z+.1, x,.46+wave*.41,z+.1,.198,this.tip)
          break
        }
        case 'abyssSpawn':
          for (let i=0;i<2;i++) {
            const x = s*(1.25+i*.46), h = wave*.32-.5
            this.blade(s*.57,-.43,-.25,x,h,i-.9,.24)
            this.blade(x*.92,h-.11,i-.89,x+s*.17,.49+i*.24,i-1.24,.16,this.tip)
          }
          break
        case 'demonKing':
          this.blade(s*.46,.64,-.33, s*1.47,1.17,-.74,.19,this.shade)
          this.blade(s*1.31,1.06,-.74, s*1.27,1.88+phase*.3,-1.08,.147,this.tip)
          this.blade(s*.88,-.23,.26,s*1.37,.79,.69,.25)
          this.blade(s*1.16,.52,.51,s*1.55,1.14,.5,.13,this.tip)
          break
      }
    }
  }
}
