import * as THREE from 'three'
import type { BossArt, BossDuel, BossEvent, BossZone } from './bossDuels'
import { BOSS_GLYPHS, BOSS_HUES } from './bossGlyphs'
import { BossMantle } from './bossMantle'
import type { BossBody } from './bosslook'
import { ENEMY_GLYPHS } from './enemyGlyphs'
import { glyphAtlas, Marks } from './enemyVfx'
import type { Effects } from './fx'

const TAU = Math.PI * 2
const arts = Object.keys(BOSS_GLYPHS) as BossArt[]
const tones = arts.map(art => new THREE.Color(BOSS_GLYPHS[art].color))
const broken = new THREE.Color('#86ffff')
const pearl = new THREE.Color('#fff8cf')
const linkGlyph = 'M8 4H6a6 6 0 0 0 0 12h2v-3H6a3 3 0 0 1 0-6h2ZM12 4h2a6 6 0 0 1 0 12h-2v-3h2a3 3 0 0 0 0-6h-2ZM5 8.5h10v3H5Z'
type Anchor = { x: number; y: number; z: number; body: BossBody | null }
type Member = { x: number; y: number; z: number; offset: number; duel: BossDuel }

// The outside edge marks the actual area. A clock fills the fixed outer band
// while the inner ring converges. Both remain readable without motion.
const warning = `
  varying vec2 p;
  varying vec4 data;
  varying vec3 ink;
  uniform sampler2D atlas;
  void main(){
    float r = length(p);
    float aa = clamp(fwidth(r)*.72, .006, .052);
    if (r > 1.) discard;
    float t = fract(1. + atan(p.x,p.y) / 6.2831853);
    float index = floor(data.z+.5);
    vec2 cell = vec2(mod(index,5.),floor(index/5.));
    vec2 uv = vec2(p.x,-p.y)*1.6+.5;
    float glyph = texture2D(atlas,(cell+clamp(uv,0.,1.))/5.).a * (1.-step(.34,r));
    float rim = smoothstep(.925-aa,.925+aa,r);
    float hand = step(t, data.x);
    float halo = 1.-smoothstep(.017,.017+aa,abs(r-(.84-.47*data.x)));
    float mark = abs(fract((t+data.y)*12.)-.5);
    float tooth = 1.-smoothstep(.11,.11+aa,mark*.68+abs(r-.78));
    float core = 1.-smoothstep(.365-aa,.365+aa,r);
    float tick = 1.-smoothstep(.012,.012+aa,abs(r-.368));
    float pattern = max(max(halo, tooth),tick);
    float hatch = step(.5,fract(12.*(p.x-p.y)));
    vec3 color = mix(ink*.53,ink,pattern);
    color = mix(color,vec3(.04,.012,.08),core);
    color = mix(color,ink*.69+vec3(.43),glyph);
    color = mix(color,mix(ink,vec3(1.,.97,.8),hand),rim);
    float alpha = max(.18+.1*hatch+.1*data.x,max(core*.88,max(rim,pattern*.91)));
    gl_FragColor = vec4(color,alpha*(1.-smoothstep(.994-aa,1.,r)));
    #include <colorspace_fragment>
  }
`

// A tower can hide a small impact disc completely. Trace only the hidden arc
// over the occluder, without painting the whole rune across the tower's roof.
const obscured = `
  varying vec2 p;
  varying vec4 data;
  varying vec3 ink;
  void main(){
    float r = length(p);
    if (r > 1. || r < .9) discard;
    float t = fract(1. + atan(p.x,p.y) / 6.2831853);
    gl_FragColor = vec4(mix(ink, vec3(1.,.97,.8), step(t,data.x)),.67);
    #include <colorspace_fragment>
  }
`

/** Boss spell effects share GameFactory's pools with the rest of the army.
 * The geometry, crests, target zones and occluded edges each take one draw. */
export class BossVfx {
  readonly group = new THREE.Group()
  private readonly mantle = new BossMantle()
  private readonly atlas = glyphAtlas([...arts.map(id => BOSS_GLYPHS[id].path), ENEMY_GLYPHS.interrupt.path, linkGlyph])
  private readonly zones = new Marks(128, true, this.atlas, warning)
  private readonly edges = new Marks(128, true, null, obscured)
  private readonly crests = new Marks(64, false, this.atlas)
  private readonly links = new Marks(256, false, this.atlas)
  private readonly members = new Map<number, Member>()
  private readonly start = new THREE.Vector3()
  private readonly finish = new THREE.Vector3()
  private readonly interrupted = new Map<number, number>()
  private time = 0
  private step = 0

  constructor(private fx: Pick<Effects,'vfx'|'reduced'|'ring'|'rune'>) {
    this.zones.mesh.name = 'Boss impact zones'
    this.zones.mesh.renderOrder = 6
    this.edges.mesh.name = 'Occluded boss zone edges'
    this.edges.mesh.renderOrder = 7
    this.edges.mesh.material.depthFunc = THREE.GreaterDepth
    this.crests.mesh.name = 'Boss cast progress'
    this.crests.mesh.renderOrder = 23
    this.links.mesh.name = 'Boss cooperation links'
    this.links.mesh.renderOrder = 21
    this.group.add(this.mantle.mesh, this.zones.mesh, this.crests.mesh, this.edges.mesh, this.links.mesh)
  }
  begin(dt: number, width: number, height: number) {
    this.mantle.begin()
    this.zones.begin()
    this.edges.begin()
    this.crests.begin()
    this.crests.pixel.set(2/width, 2/height)
    this.links.begin()
    this.links.pixel.copy(this.crests.pixel)
    this.members.clear()
    this.step = Math.max(0, dt)
    this.time += this.step
    for (const [id, expiry] of this.interrupted) if (expiry <= this.time) this.interrupted.delete(id)
  }
  end(camera?: THREE.Camera, crowded = false) {
    // All markers now have their final pose, including status rows and flying mounts.
    if (camera && this.members.size > 1) this.linkCasts(camera, crowded)
    this.links.end()
    this.mantle.end()
    this.crests.end()
    this.zones.end()
    this.edges.end()
  }
  clear() {
    this.interrupted.clear()
    this.time = 0
    this.begin(0, 1, 1)
    this.end()
  }
  dispose() {
    this.clear()
    this.group.removeFromParent()
    this.mantle.dispose()
    this.zones.dispose()
    this.edges.dispose()
    this.crests.dispose()
    this.links.dispose()
    this.atlas?.dispose()
  }

  body(kind: string, duel: BossDuel, body: BossBody, pose: THREE.Matrix4, articulated = false) {
    const { reduced, vfx } = this.fx
    if (!articulated) this.mantle.draw(kind, duel, body, pose, this.time, reduced)
    if (reduced || (!duel.cast && !duel.rush && duel.phase === 1)) return
    const pace = duel.rush ? 27 : duel.cast || duel.ascendT > 0 ? 14 : 5
    if (Math.floor(this.time*pace) === Math.floor((this.time-this.step)*pace)) return
    const { aspect } = duel.profile
    const color = BOSS_HUES[aspect], r = Math.max(body.w, body.l)*.53
    const x = pose.elements[12], y = pose.elements[13], z = pose.elements[14]
    if (duel.rush) {
      const dx = pose.elements[8]/body.scale, dz = pose.elements[10]/body.scale
      for (const side of [-1,1]) vfx.play('ray', {
        position: [x + side*dz*r*.62, y + body.h*.37, z - side*dx*r*.62],
        direction: [-dx,.06,-dz], count: 3, speed:[6,11], spread:.09, scale:1.25,
        colorStart: ['#fff6ac', color], colorEnd: color,
      })
      if (!body.lift) vfx.skirt(x,z,r*.68,3)
      return
    }
    const t = this.time*(duel.cast ? 5 : 2)
    for (const side of [-1,1]) {
      const dx = side*Math.cos(t), dz = side*Math.sin(t)
      if (duel.cast) {
        vfx.play('ray', { position: [x + dx*r, y + body.h*.62, z + dz*r], count: 2, spread: .13,
          direction: [-dx, .45, -dz], speed: [4,7], colorStart: color, colorEnd:'#fffcdf' })
      } else {
        vfx.play(aspect === 'flame' || aspect === 'blood' ? 'flame' : 'mote',
          { position: [x + dx*r, y + body.h*.34, z + dz*r], count: 1, direction: [0,1,0], speed: [1,2],
            scale: .8+body.tier*.24, colorStart: ['#fffbd1',color], colorEnd: color })
      }
    }
  }

  marker(id: number, duel: BossDuel, x: number, y: number, z: number, offset: number) {
    const cast = duel.cast
    const radius = duel.profile.chapter ? 19 : 15
    if (duel.bond) this.members.set(id, { x,y,z,offset,duel })
    if (!cast && !duel.rush) {
      if (this.interrupted.has(id)) this.crests.put(broken, x,y,z,radius, 0,offset+radius,arts.length,1)
      return
    }
    const index = arts.indexOf(cast?.skill.art ?? 'charge')
    const progress = cast ? THREE.MathUtils.clamp(1 - cast.remaining/cast.duration, 0, 1) : 1
    if (cast) this.crests.put(tones[index], x,y,z,radius, 0,offset+radius,index,progress)
    for (const target of (cast ?? duel.rush!).zones) {
      this.zones.put(tones[index], target.x,.14,target.z,target.r, progress, this.fx.reduced ? 0 : this.time*.071, index, 0)
      this.edges.put(tones[index], target.x,.14,target.z,target.r, progress, 0, index, 0)
    }
  }

  /** A dotted arc above the troops. Both ends use the same live cast clock,
   * including after restoring a save. Don't draw across a whole battlefield. */
  private linkCasts(camera: THREE.Camera, crowded: boolean) {
    const { pixel } = this.links
    const quiet = this.fx.reduced
    for (const [id, a] of this.members) {
      const cast = a.duel.cast
      if (!cast?.partners?.length) continue
      const color = tones[arts.indexOf(cast.skill.art)]
      const progress = THREE.MathUtils.clamp(1 - cast.remaining/cast.duration, 0, 1)
      const top = a.offset + (a.duel.profile.chapter ? 19 : 15)
      this.start.set(a.x,a.y,a.z).project(camera)
      for (const partner of cast.partners) {
        const b = this.members.get(partner)
        if (!b || partner === id) continue
        this.finish.set(b.x,b.y,b.z).project(camera)
        const dx = (this.finish.x-this.start.x)/pixel.x
        const dy = (this.finish.y-this.start.y)/pixel.y + b.offset + 11 - top
        // Separate a companion's small chain badge from an independent cast
        // or a caster occupying the same patch of road.
        const side = dx < 0 || (!dx && partner < id) ? -1 : 1
        const shift = b.duel.cast || this.interrupted.has(partner) || Math.hypot(dx,dy) < 33 ? side*33 : 0
        this.crests.put(color,b.x,b.y,b.z,11,shift,b.offset+11,arts.length+1,progress)
        const span = Math.hypot(dx+shift,dy)
        const split = span > Math.min(300,.9/pixel.x)
        const stride = crowded || quiet ? 12 : 8
        const count = Math.min(40,Math.floor(span/stride))
        const rise = Math.min(31,span*.19)
        for (let i=0; i<count; i++) {
          const along = split ? 16 + Math.floor(i/2)*stride : (i+.5)*stride
          if (split && along > 62) break
          const t = split && i%2 ? 1-along/span : along/span
          if (t*span < 16 || (1-t)*span < 12) continue
          const x = (dx+shift)*t, y = top + dy*t + 4*rise*t*(1-t)
          const pulse = !quiet && Math.abs(t-progress) < .06
          const size = pulse ? 4.4 : 2.9
          // Empty atlas cell for the dark rim, then a soft coloured core.
          this.links.put(color,a.x,a.y,a.z,size,x,y,24,-1)
          this.links.put(pulse ? pearl : color,a.x,a.y,a.z,size*.82,x,y,0,-2)
        }
      }
    }
  }

  event(ev: BossEvent, actor?: Anchor, actors?: ReadonlyMap<number, Anchor>) {
    const { vfx, reduced } = this.fx
    const { tier, aspect, stage } = ev
    const color = BOSS_HUES[aspect], rim = BOSS_GLYPHS[ev.art].color
    const x = actor?.x ?? ev.x, z = actor?.z ?? ev.z, body = actor?.body
    const wide = body ? Math.max(body.w, body.l) * .52 : 1 + tier*.54
    const high = body ? body.h : 1.3 + tier*1.1
    const y = (actor?.y ?? ev.y) + high*.62
    if (stage === 'interrupt') this.interrupted.set(ev.by, this.time+.84)
    else if (stage !== 'transform') this.interrupted.delete(ev.by)
    if (ev.cooperation && ev.partners && (stage === 'interrupt' || stage === 'release')) {
      const cut = stage === 'interrupt'
      const ink = cut ? '#86ffff' : rim
      for (const id of ev.partners) {
        const ally = actors?.get(id)
        if (!ally?.body || id === ev.by) continue
        const r = Math.max(ally.body.w,ally.body.l)*.56
        const h = ally.y + ally.body.h*.7
        this.fx.ring(ally.x,ally.z,reduced || cut ? r : .1,reduced || !cut ? r : .1,ink,.4,.85)
        if (reduced) continue
        if (cut) {
          vfx.play('shard',{position:[ally.x,h,ally.z],count:8,speed:[3,6],colorStart:['#ffffff',rim],colorEnd:ink})
        } else {
          vfx.glow(ally.x,h,ally.z,r*1.2,ink,.26)
          vfx.rise(ally.x,ally.z,r,ink,8,r*.65,1.3)
        }
      }
    }
    if (reduced) {
      if (stage === 'release' || stage === 'impact') {
        for (const zone of ev.zones) this.fx.ring(zone.x, zone.z, zone.r, zone.r, rim, .4, .64)
      } else if (stage !== 'windup') {
        this.fx.rune(x, z, wide, stage === 'interrupt' ? '#87ffea' : color, .6, {spin:0,alpha:.6})
      }
      return
    }
    switch (stage) {
      case 'enter': {
        // The gateway stays on the road as the giant steps out.
        this.fx.rune(x,z,wide*1.12,color,1.25,{spin:-.7})
        this.fx.ring(x,z,.1,wide*1.4,color,.75)
        vfx.rise(x,z,wide*1.17,color,12+tier*4,wide*.64,1+tier*.21)
        vfx.skirt(x,z,wide,8+tier*3)
        if (tier > 1) vfx.coil(x,z,wide,high*.92,'#fff2bf',color,.9,1,.22)
        if (ev.chapter) this.pillars(x,z,wide,high,color,6)
        break
      }
      case 'transform': {
        // Pull the outer light inward first. The burst follows as the mantle opens.
        this.fx.ring(x,z,wide*1.42,.24,color,.45,.95)
        this.fx.rune(x,z,wide*1.14,color,1.2,{spin:1.5})
        vfx.glow(x,y,z,wide*1.55,color,.36)
        vfx.coil(x,z,wide*1.08,y+high*.5,color,'#fffdd1',.75,1.35,.21+tier*.046)
        vfx.after(.34, () => {
          this.fx.ring(x,z,.42,wide*1.6,color,.7,.96)
          this.fx.ring(x,z,.42,wide*1.24,'#ffffd6',.52,.63,.3)
          vfx.play('shard',{position:[x,y,z],count:12+tier*5,speed:[4,8],colorStart:['#fff8bc',color],colorEnd:color})
          vfx.play('ray',{position:[x,y,z],count:18+tier*6,scale:1.4,colorStart:['#ffffff',color],colorEnd:color})
          vfx.rise(x,z,wide*1.26,color,10+tier*5,wide*.76,1.45)
          this.pillars(x,z,wide,high,color,ev.chapter ? 9 : tier+2)
        })
        break
      }
      case 'windup':
        // The hold and the sweep are drawn from the live timer, never delayed jobs.
        vfx.glow(x,y,z,wide*.99,rim,.26)
        vfx.rise(x,z,wide,color,10,wide*.7,1.26)
        break
      case 'interrupt':
        for (const target of ev.zones) {
          this.fx.ring(target.x,target.z,target.r,.06,'#86ffff',.28,.8)
          vfx.play('shard',{position:[target.x,.43,target.z],count:9,colorStart:['#ffffff',rim],colorEnd:'#6cf4f0'})
        }
        vfx.play('spark',{position:[x,y,z],count:24,scale:1.35,colorStart:['#ffffff','#61ffea'],colorEnd:'#57d7ff'})
        for (const side of [-1,1]) vfx.streak('#ffffff','#56ffea',.33,.19,(t,out) =>
          out.set(x + side*(2*t-1)*wide,y+wide*(1-2*t),z+wide*.78))
        break
      case 'release':
      case 'impact':
        vfx.glow(x,y,z,wide*1.16,color,.23)
        for (let i=0; i<ev.zones.length; i++) this.impact(ev, ev.zones[i], i, x,y,z)
        break
      case 'death':
        // The conjured shards break free before the existing model-specific fall.
        vfx.play('shard',{position:[x,y,z],count:16+5*tier,scale:1.2,speed:[3,8],colorStart:[color,'#fff6d9'],colorEnd:color})
        this.fx.rune(x,z,wide*1.26,color,1.13,{spin:-1.18})
        vfx.slash(x,y,z,wide,.1,TAU,'#fff1b8',color,.5)
        if (ev.chapter) {
          vfx.coil(x,z,wide,high*1.34,color,'#fff4c6',1.1,1.65,.33)
          vfx.after(.32, () => this.pillars(x,z,wide,high,color,7))
        }
        break
    }
  }

  private pillars(x: number, z: number, width: number, h: number, color: string, count: number) {
    for (let i=0; i<count; i++) {
      const a = i * TAU/count
      const px = x+Math.cos(a)*width, pz = z+Math.sin(a)*width
      this.fx.vfx.play('ray',{position:[px,.22,pz],count:5,direction:[0,1,0],spread:.065,scale:1.35,
        speed:[8,14+h],lifetime:[.23,.48],colorStart:['#fff8ca',color],colorEnd:color})
    }
  }

  private impact(ev: BossEvent, zone: BossZone, index: number, x: number, y: number, z: number) {
    const {vfx} = this.fx
    const {x:tx,z:tz,r} = zone
    const color = BOSS_HUES[ev.aspect], rim = BOSS_GLYPHS[ev.art].color
    if (ev.art === 'charge' && ev.stage === 'release') {
      if (!index) vfx.skirt(x,z,1.7,12)
      return
    }
    this.fx.ring(tx,tz,.15,r,rim,.43,.9)
    vfx.glow(tx,.36,tz,r*1.18,color,.18)
    switch (ev.art) {
      case 'crush':
        vfx.quake(tx,tz,r)
        this.pillars(tx,tz,r*.78,2,color,5)
        break
      case 'volley':
        // Show the last metres of the shafts just as the hit registers.
        for (let i=0;i<7;i++) {
          const a = i * 2.4, reach = r * Math.sqrt(i/7)
          vfx.play('ray',{position:[tx+Math.cos(a)*reach,.95,tz+Math.sin(a)*reach],count:2,
            direction:[-.18,-1,.12],speed:[8,12],spread:.03,scale:1.6,colorStart:['#fffcea',color],colorEnd:color})
        }
        vfx.skirt(tx,tz,r,8)
        if (ev.aspect === 'frost') vfx.frost(tx,.15,tz,r*.7)
        break
      case 'nova':
        this.fx.ring(tx,tz,.12,r,color,.5,.85,.42)
        if (ev.aspect === 'frost') vfx.frost(tx,.2,tz,r)
        else vfx.play('ray',{position:[tx,.5,tz],count:25,scale:1.32,speed:[5,10],colorStart:['#fff9e1',color],colorEnd:rim})
        break
      case 'bind':
        vfx.coil(tx,tz,r*.78,2.1,color,'#fff4bb',.56,1.65,.18)
        this.fx.rune(tx,tz,r,color,.68,{spin:.36})
        break
      case 'silence':
        for (let i=0;i<3;i++) this.fx.ring(tx,tz,r,.12,color,.46+i*.12,.82,.34+i*.56)
        vfx.play('mote',{position:[tx,1,tz],count:9,colorStart:color,colorEnd:'#462150'})
        break
      case 'charge':
        vfx.quake(tx,tz,r,.78)
        break
      case 'blink':
        for (const s of [-1,1]) vfx.streak('#fff4cc',color,.29,.17,(t,out) =>
          out.set(x+(tx-x)*t+s*.43,.42+y*(1-t),z+(tz-z)*t))
        vfx.coil(tx,tz,r*.65,3.28,color,'#fdf8ff',.42,1.2)
        break
      case 'summon':
        this.fx.rune(tx,tz,r,color,.82,{spin:1.5})
        this.pillars(tx,tz,r*.8,3,color,5)
        break
      case 'ward':
        for (let i=0;i<3;i++) this.fx.ring(tx,tz,.12,r*(1-i*.18),color,.54+i*.1,.72,.3+i*.72)
        vfx.rise(tx,tz,r,color,14,r*.54)
        break
      case 'drain':
        vfx.play('mote',{position:[tx,1,tz],count:10,colorStart:'#ff4775',colorEnd:color})
        if (index<3) vfx.streak('#ff5070',color,.22,.34,(t,out) =>
          out.set(tx+(x-tx)*t, .38+(y-.38)*t+5*t*(1-t),tz+(z-tz)*t),true)
        break
      case 'haste':
        vfx.rise(tx,tz,r,color,18,r*.52,1.5)
        vfx.slash(tx,.6,tz,r*.94,0,TAU,'#fffbdf',color,.24)
        break
      case 'storm':
        if (ev.aspect === 'stone') {
          vfx.quake(tx,tz,r,.73)
          vfx.play('rock',{position:[tx,2.55,tz],count:6,scale:1.45,direction:[0,-1,0],speed:[4,7],spread:.2})
          break
        }
        if (ev.aspect === 'flame' || ev.kind === 'cannonQueen') {
          vfx.blast(tx,.14,tz,r*.69,{tint:color})
          break
        }
        if (ev.aspect === 'sun' || ev.kind === 'demonKing') {
          this.pillars(tx,tz,r*.62,5,color,5)
          this.fx.rune(tx,tz,r,color,.75,{spin:-1.18})
          if (ev.kind === 'demonKing') vfx.slash(tx,.38,tz,r*.86,.18,TAU,'#ffecd7',color,.31)
        }
        // Jagged, nearly vertical arc and the sparks radiating from its foot.
        if (index<4) vfx.streak('#ffffff',color,.35,.16,(t,out) =>
          out.set(tx+Math.sin(t*19)*(1-t)*.8,7*(1-t),tz+Math.sin(t*28)*(1-t)*.36))
        vfx.play('spark',{position:[tx,.51,tz],count:16,scale:1.36,colorStart:['#fffceb',color],colorEnd:color})
        break
    }
  }
}
