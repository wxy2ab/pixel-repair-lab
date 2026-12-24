import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { StageContext } from './stage'
import { STEP, type Strike, type Struct } from './engine'
import { W } from './maps'
import { DragonSkins, skins, STEP_LENGTH, VERTEBRAE, wingSocket, type DragonKind } from './dragonsSkin'
import { BattlefieldFx } from './vfx'
import type { Award } from './wardrobe'

const tau = Math.PI * 2
const sides = [-1,1] as const
const sin = Math.sin, cos = Math.cos
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const ease = (x: number) => { const t = clamp(x); return t*t*(3-2*t) }
// Join a hover to constant-speed travel with a continuous first derivative.
const accelerate = (time: number, ramp: number) => time < ramp ? time*time/ramp*(2-time/ramp) : time
const wrap = (x: number) => x - tau * Math.round(x / tau)
const upperLip = new Vector3(0,-.19,1.49)
const lowerLip = new Vector3(0,-.07,1.209)
const local = new Vector3()
// A heavy dragon takes fewer, deeper strokes. Set the phase on launch so
// the first downstroke arrives as the feet leave the stone.
const cadence = {wyvern:10.56, drake:8.26, black:7.45, frost:9.31, bone:11.53, loong:0, emperor:0}

function arc(to: Vector3, a: Vector3, b: Vector3, c: Vector3, d: Vector3, t: number) {
  const u = 1-t, f = u*u*u, g = 3*t*u*u, h = 3*t*t*u, k = t*t*t
  to.set(a.x*f+b.x*g+c.x*h+d.x*k, a.y*f+b.y*g+c.y*h+d.y*k, a.z*f+b.z*g+c.z*h+d.z*k)
}

class Flight {
  readonly at = new Vector3()
  private readonly from = new Vector3()
  private readonly rise = new Vector3()
  private readonly dive = new Vector3()
  private readonly aim = new Vector3()
  private readonly fire = new Vector3()
  private readonly climb = new Vector3()
  private readonly turn = new Vector3()
  private readonly home = new Vector3()
  private readonly last = new Vector3()
  private readonly mouth = new Vector3()
  private readonly lower = new Vector3()
  private readonly wingTips: {local:Vector3; world:Vector3; side:number}[]
  private readonly trail: Vector3[] = []
  private readonly history: Vector3[] = []
  private cursor = 0
  private readonly long: boolean
  private royal: boolean
  private readonly rig: ReturnType<DragonSkins['make']>
  private readonly phase: number
  private size = 1
  private yaw: number
  private bank = 0
  private pitch = 0
  private started = -100
  private flight = 1
  private returning = 2.85
  private departing = false
  private firstStroke = 0
  private fall = -1
  private impact = 0
  private roost = 0
  private arriving = false
  private tracking?: Strike
  private lastTrackingTick = -1
  private readonly lead = new Vector3()
  private readonly shift = new Vector3()

  constructor(private readonly ctx: StageContext, skins: DragonSkins, readonly id: number, readonly kind: DragonKind,
    readonly nest: Struct | null, private readonly fx: BattlefieldFx, private readonly crown?: Award, private readonly passes?: Strike[]) {
    const sweep = passes?.[0]
    this.long = kind === 'emperor' || kind === 'loong'
    this.wingTips=this.long ? [] : sides.map(side=>({local:wingSocket(kind,side),world:new Vector3(),side}))
    this.royal = (nest?.level ?? 5) >= 4
    this.rig = skins.make(kind,this.royal,id,crown)
    this.phase = id*1.374
    this.yaw = this.face()
    ctx.cast(this.rig.mesh)
    if (sweep) {
      this.size = 1.53
      this.roost = ctx.ground(sweep.x, sweep.y)
      this.started = sweep.launched
      this.home.set(sweep.x*ctx.scale,this.roost+10,sweep.y*ctx.scale)
      this.at.copyFrom(this.home)
      this.at.z -= 66
      this.yaw = 0
    } else if (nest) {
      this.roost = ctx.ground(nest.x, nest.y)
      this.station(ctx.battle.time)
      this.at.copyFrom(this.home)
    }
    if (this.long) {
      for (let i = 0; i <= VERTEBRAE; i++) this.trail.push(new Vector3())
      // Fill the ring from oldest to newest. On a loaded map the serpent
      // should already be wrapped around its palace, not laid out straight.
      for (let i = 191; i >= 0; i--) {
        if (sweep) this.history.push(new Vector3(this.at.x,this.at.y,this.at.z-.23*i))
        else {
          this.station(ctx.battle.time-i*.036)
          this.history.push(this.home.clone())
        }
      }
      this.cursor = this.history.length-1
      const prev = this.history[this.cursor-1]
      this.yaw = Math.atan2(this.at.x-prev.x,this.at.z-prev.z)
    }
    this.last.copyFrom(this.at)
  }
  private face() { return this.nest?.side ? -1.28 : 1.28 }
  private station(t: number) {
    const {x,y,level} = this.nest!, scale = this.ctx.scale
    this.size = (this.long ? 1.27 : this.kind === 'black' ? 1.18 : 1.09) + .067*(level-1)
    const top = this.roost + (4+.5*(level-1))*scale*.5
    this.home.set(x*scale, top + 1.627*this.size,y*scale)
    if (this.long) {
      const a = t*.923 + this.phase
      this.home.x += cos(a)*7.41
      this.home.y += 4.7 + sin(a*1.89)*1.3
      this.home.z += sin(a)*6.83
    }
  }
  get attackTime() { return this.started }
  promote(skins: DragonSkins) {
    if (this.royal) return
    this.royal = true
    skins.promote(this.rig.mesh,this.kind,this.crown)
  }
  launch(shot: Strike) {
    const { x, y, launched, lands } = shot
    const scale = this.ctx.scale
    this.started = launched
    // Battle advances by repeated STEP additions and resolves impacts on
    // the first tick at or beyond lands. Interpolated frames can otherwise
    // show a full beam on the ground a fraction of a tick before damage.
    let impactTime = launched
    while (impactTime < lands) impactTime += STEP
    this.flight = impactTime - launched
    this.returning = this.long ? 4.18 : clamp((shot.weapon?.cooldown ?? 5) * .565,2.22,3.44)
    this.departing = !this.arriving && !this.long
    if (this.departing) this.firstStroke=launched
    this.from.copyFrom(this.at)
    this.fire.set(x*scale,this.ctx.ground(x,y)+(shot.target ? 1.68 : .48),y*scale)
    this.tracking = shot.target ? undefined : shot
    this.lead.copyFrom(this.fire)
    const dx = this.fire.x-this.at.x, dz = this.fire.z-this.at.z
    const d = Math.hypot(dx,dz) || 1, u = dx/d, v = dz/d
    // Fire drakes bank into a broad crosswind pass. Blue wyverns stay
    // on a straighter run. Their bodies and wings can cross at different
    // heights and bearings without displacing the common impact point.
    const hook = this.kind==='drake' ? .581 : this.kind==='black' ? -.312 : 0
    const ux = u*cos(hook)+v*sin(hook), uz = v*cos(hook)-u*sin(hook)
    const lift = Math.max(this.at.y,this.fire.y)+(this.long ? 9 : 12.2)+d*.034
    this.aim.set(this.fire.x-ux*6.82,this.fire.y+(this.long ? 6.3 : 5.31),this.fire.z-uz*6.82)
    this.rise.set(this.at.x+dx*.13-v*6,lift,this.at.z+dz*.13+u*6)
    this.dive.set(this.fire.x-ux*17,lift+.5,this.fire.z-uz*17)
    this.climb.set(this.fire.x+ux*23-uz*6,lift+1,this.fire.z+uz*23+ux*6)
    this.station(impactTime+this.returning)
    this.turn.set(this.home.x-u*5-v*21,lift+4,this.home.z-v*5+u*21)
    if (this.departing) this.fx.wind(this.from)
    this.arriving = true
  }
  // Battle.land reacquires the densest enemy cell within six grid squares.
  // Ease the last two control points with it, then pin the breath to the
  // recorded impact. Reading the spatial index never consumes battle RNG.
  private track(hit: number,dt: number) {
    if (!this.tracking) return
    const {battle,scale,ground} = this.ctx, s=this.tracking
    const actual = battle.fx.find(e=>e.k==='impact' && e.n===s.from)
    if (actual && hit<.1) {
      this.fire.set(actual.x*scale,ground(actual.x,actual.y)+.48,actual.y*scale)
      this.tracking=undefined
      return
    }
    if (hit<0) return
    if (this.lastTrackingTick!==battle.ticks) {
      const spot=battle.densest(s.side,0,W,s.x,s.y,6)
      if (spot) this.lead.set(spot[0]*scale,ground(spot[0],spot[1])+.48,spot[1]*scale)
      this.lastTrackingTick=battle.ticks
    }
    this.lead.subtractToRef(this.fire,this.shift)
    this.shift.scaleInPlace(1-Math.exp(-dt*7.8))
    this.fire.addInPlace(this.shift)
    this.aim.addInPlace(this.shift)
    this.dive.addInPlace(this.shift)
    this.climb.addInPlace(this.shift)
  }
  update(t: number, dt: number) {
    const age = t-this.started, hit = this.flight-age, left = hit+this.returning
    const {at,kind,rig,nest,passes,long} = this
    const {mesh,joint} = rig
    const dropping = nest && !nest.alive
    if (!dropping && this.tracking && hit<1.12) this.track(hit,dt)
    let flap = ease(age*6)*ease((left+.04)*3.2), strike = ease((.46-hit)*6.75)*ease((hit+.23)*6)
    let recovery = ease(-hit*6)*ease((hit+.71)*2.5)
    if (dropping) {
      if (this.fall < 0) {
        this.fall = t
        this.from.copyFrom(at)
        this.impact = this.ctx.ground(at.x/this.ctx.scale,at.z/this.ctx.scale)
      }
      const f = t-this.fall
      at.y = Math.max(this.impact+.83,this.from.y+f*(1.4-13.4*f))
      at.x = this.from.x+sin(this.yaw)*f*2.5
      at.z = this.from.z+cos(this.yaw)*f*2.5
      this.bank = ease(f)*1.79
      this.pitch = sin(Math.min(Math.PI,f*3.1))*.62
      flap = 1-ease(f)
      strike = recovery = 0
      if (f > 1.2) return false
    } else {
      if (passes) {
        if (age > 3.4) return false
        // The simulation clamps each individual impact at the river's ends.
        // Follow those exact points, including repeated hits along the edge.
        let a = passes[0], b = passes[passes.length-1]
        for (const pass of passes) {
          if (pass.lands <= t) a = pass
          if (pass.lands >= t) { b = pass; break }
        }
        const y = a === b ? a.y : a.y+(b.y-a.y)*(t-a.lands)/(b.lands-a.lands)
        const travel = Math.min(0,t-a.lands)+Math.max(0,t-b.lands)
        const z = (y+travel*(4.4/.17))*this.ctx.scale
        at.set(this.home.x+sin(age*5)*1.9,this.home.y+cos(age*4.3),z-6.3)
        this.fire.set(this.home.x,this.ctx.ground(a.x,y)+.4,y*this.ctx.scale)
        strike = ease((age-.58)*3)*ease((2.22-age)*4)
      } else if (hit >= 0) {
        const delay = this.departing ? .092*ease((.66-age)/.34) : 0
        const phase = hit < .19 ? 1-accelerate(hit,.19)/this.flight :
          this.departing ? accelerate(Math.max(0,age-delay),.21)/this.flight : age/this.flight
        arc(at,this.from,this.rise,this.dive,this.aim,phase)
        // Hold at the top of the run, then fold into the dive. Vary
        // altitude alone so the strike and its moving target still match.
        const crest=ease((age-.17)*2.54)*ease((hit-.123)*2.77)
        at.y+=crest*(long ? 1.46 : kind==='drake' ? 3.62 : 3.25)
        // Arrest the last part of the descent in a shallow flare above
        // the ranks. The extra displacement vanishes before contact.
        if(!long)at.y-=.827*ease((.404-hit)*5.57)*ease((hit-.019)*7.1)
      } else if (left > 0) {
        const phase = left < .33 && !long ? 1-accelerate(left,.33)/this.returning : accelerate(-hit,.21)/this.returning
        arc(at,this.aim,this.climb,this.turn,this.home,phase)
      } else {
        if (this.arriving && !long) this.fx.wind(this.home)
        this.arriving = false
        this.station(t)
        at.copyFrom(this.home)
      }
      const dx = at.x-this.last.x, dy = at.y-this.last.y, dz = at.z-this.last.z
      const distance = Math.hypot(dx,dz)
      const airborne = long || left > 0
      let face = !airborne ? this.face() : distance > .001 ? Math.atan2(dx,dz) : this.yaw
      // On a short attack, the densest cell can switch lanes faster than
      // the body turns. Keep the chest aimed during the braking stroke.
      if (strike>0) face+=wrap(Math.atan2(this.fire.x-at.x,this.fire.z-at.z)-face)*strike*.84
      const delta = wrap(face-this.yaw)
      const tilt = clamp(-dy*.49/(distance+.05),-.48,.48)
      this.yaw += delta*(1-Math.exp(-dt*(airborne ? 11 : 4.8)))
      this.bank += ((airborne ? clamp(-1.23*delta,-.83,.83) : 0)-this.bank)*(1-Math.exp(-6*dt))
      this.pitch += (tilt-this.pitch)*(1-Math.exp(-9*dt))
    }
    this.last.copyFrom(at)
    const hurt = nest ? ease(1-(t-nest.hurtAt)*3.2) : 0
    const breathe = sin(t*2.25+this.phase), observation = sin(t*1.36+this.phase)
    const timeToFire = passes ? 1.1-age : hit
    const charge = dropping ? 0 : ease((.94-timeToFire)*2.89)*ease((timeToFire-.302)*6.71)
    const blink = ease(1-Math.abs((t+this.phase*.259)%4.3-2.16)*10.1)*(1-strike)
    const glide = !passes ? clamp(strike*.79 + ease((age-.32)*4)*ease(hit*3.7)*.58) : 0
    const crouch = dropping || long ? 0 : (this.departing ? ease(age*11)*ease((.21-age)*9) : 0)
      + ease((.119-left)*8)*ease((left+.24)*4.1)
    const thrust=this.departing && !dropping ? ease(age*8)*ease((.493-age)*5) : 0
    // The neck and forelimbs brace before impact. The sternum absorbs
    // the reaction first and the wrists take the load a beat later.
    const recoil = !passes && !dropping ? ease((.012-hit)*10.64)*ease((hit+.414)*4.26) : 0
    const brake = !passes && !dropping ? ease((.178-hit)*6)*ease((hit+.39)*3.6) : 0
    const dive = dropping ? 0 : ease((.578-timeToFire)*5.42)*ease((timeToFire+.017)*4.74)
    // Fold the elbows before the rush. Stop the outer primaries later
    // than the shoulders and follow through into a powered exit stroke.
    const stoop = dropping || long ? 0 : ease((.596-hit)*6.91)*ease((hit-.064)*4.07)
    const drive = dropping || long ? 0 : ease((-hit-.061)*5.09)*ease((hit+.523)*4.5)
    const release = dropping || passes ? 0 : ease((.446-hit)*9.5)*ease((hit-.164)*6.52)
    const catchWing = dropping || long ? 0 : ease((.264-hit)*6.8)*ease((hit+.06)*8.2)
    // The outside paw of a banking drake reaches first. A wyvern takes
    // the load on the opposite side, then snaps out of a narrower stoop.
    const leadSide = kind==='drake' ? 1 : kind==='wyvern' ? -1 : 0
    const sweep = leadSide && !dropping ? ease((.415-hit)*5.83)*ease((hit+.244)*5.16) : 0
    const trim = leadSide*(.124*stoop-.172*brake+.132*drive)
    // Keep these poses relative to the actual landing tick. The shoulder
    // leads the folding wing and the wrist only catches up on the way out.
    const load=leadSide ? charge*ease((.818-hit)*5.7) : 0
    const punch=leadSide ? release*(kind==='drake' ? 1.13 : .94) : 0
    const spread=leadSide ? catchWing+.728*brake : 0
    const kick=leadSide ? drive*(kind==='drake' ? 1.08 : .85) : 0
    // Quench the free-running wing beat during the braking stroke. Otherwise
    // its phase can fold the wings just as they need to catch the air. The
    // wrist and tip load in sequence and lag the powered stroke on the exit.
    const brace=leadSide && !dropping ? ease((.319-hit)*5.3)*ease((hit+.654)*3.96) : 0
    const catchAir=brace*ease((.205-hit)*6.3)*ease((hit+.187)*7.8)
    const wrist=brace*ease((-hit-.107)*5.32)*ease((hit+.481)*7.1)
    const finger=brace*ease((-hit-.163)*5.61)*ease((hit+.577)*5.11)
    const climb=brace*ease((-hit-.165)*5.14)*ease((hit+.649)*3.88)
    const vent = charge*(.5+.5*cos(timeToFire*31))
    const stroke=(t-this.firstStroke)*cadence[kind]+.24
    const wingbeat=stroke-.212*cos(stroke)
    const force=(1-glide)*flap*(kind==='black' || kind==='drake' ? 1.16 : 1)*(1-brace)
    const beat=sin(wingbeat)
    const lock=ease((.425-timeToFire)*6)*strike
    const aimYaw=lock>0 ? wrap(Math.atan2(this.fire.x-at.x,this.fire.z-at.z)-this.yaw) : 0
    const slope=lock>0 ? Math.atan2(at.y-this.fire.y+.48*this.size,
      Math.max(.65,Math.hypot(this.fire.x-at.x,this.fire.z-at.z)-(long ? 0 : 1.46*this.size))) : 0
    mesh.position.copyFrom(at)
    mesh.scaling.setAll(this.size*(dropping ? 1-ease((t-this.fall-.76)*2.25) : 1))
    if (long) {
      this.follow(t,strike,charge,lock,aimYaw,slope,recoil)
    } else {
      const lean=this.pitch-.218*recovery-.097*hurt+.238*dive-.141*thrust-.148*charge-.129*recoil+.12*stoop+.084*release-.086*catchWing
        -.059*load+.093*punch-.137*kick+.071*catchAir-.075*climb
      const bank=this.bank*(1-.73*lock)+trim
      mesh.rotation.set(lean,this.yaw,bank)
      // Sweep back, then present the primaries as the downstroke takes the load.
      const tuck = 1-flap
      mesh.position.y += -.332*force*beat-.062*hurt-.213*crouch*this.size+.602*recoil+.471*drive-.217*stoop
        +.392*load-.415*punch+.44*kick-.248*catchAir*(1-recoil)+.816*climb
      const pull=this.size*(.472*charge+(kind==='drake' ? 1.023 : .842)*recoil-.421*strike*(1-recoil)-.318*release
        +.234*load-.322*punch)
      mesh.position.x-=sin(this.yaw)*pull
      mesh.position.z-=cos(this.yaw)*pull
      joint.chest.setScale(local.set(1+.025*breathe+.097*charge,1+.028*breathe+.115*charge-.053*recoil,1-.037*charge+.074*release))
      joint.throat.setScale(local.setAll(.64+.683*charge+.143*vent+.5*strike+.198*load))
      // Share the aiming correction across the cervical chain. Account for
      // the open lower jaw so the breath leaves between the upper fangs.
      const yaw=clamp(aimYaw,-1.36,1.36)*lock
      const nod=clamp(slope-lean-.25,-.54,.963)*lock
      const free=1-lock
      joint.neck.setYawPitchRoll(.112*observation*tuck+yaw*.18,
        (.06*breathe+.031*beat*force+.12*strike-.15*recovery-.22*charge)*free+.22*nod-.08*recoil-.119*load+.117*punch,0)
      joint.nape.setYawPitchRoll(.12*observation*tuck+yaw*.33,
        (.071*sin(t*2.25+this.phase-.45)+strike*.205-.12*recovery-.131*charge)*free+.33*nod,.052*observation-.26*bank)
      joint.head.setYawPitchRoll(.104*sin(t*1.12)*tuck+yaw*.49,
        (.06+.24*strike-.147*recovery-.055*beat*force-.129*charge)*free+.45*nod+.073*recoil+.142*load-.117*punch,.11*hurt-.23*bank)
      for (let i=0; i<10; i++) {
        const curve = sin(t*2.66+this.phase-i*.56)
        const lash=.119*sin((hit+i*.052)*8.51)*ease((hit+.72)*3)*ease((.39-hit)*4)
        // Propagate counter-steering aft as the wings open. Spread roll
        // across the last three joints to feather the fan without kinking it.
        const rudder = leadSide*(lash+.097*stoop-.093*drive)
        joint['tail'+i].setYawPitchRoll(.133*curve+.132*this.bank+.132*tuck+lash*.42+rudder*.52,
          sin(t*3.2-i*.54)*.073+sin(wingbeat-i*.64)*force*.038-.08*lean-.036*tuck+lash,
          i<7 ? 0 : .9*rudder-.84*trim-.091*leadSide*finger)
      }
      const flare=kind==='wyvern' ? .34*brake+.128*recoil : .086*brake
      for (const s of sides) {
        // The cheek web unfolds towards the camera before the jaw snaps
        // open and streams aft under the first surge of breath.
        const frill=joint['frill'+s]
        if(leadSide)frill.setScale(local.set(1+.126*load,.857+.505*load+.311*strike,1-.129*load+.147*punch))
        frill.setYawPitchRoll(s*(-.491*charge-.36*strike-.081*recoil-.072*vent-.166*load+.172*punch),-.177*strike,
          s*(.039*breathe+.177*charge-.116*recoil))
        joint['shoulder'+s].setYawPitchRoll(s*(tuck*.32+.126*beat*force-.168*strike+.405*dive+.164*stoop+.079*punch-.078*spread-.14*catchAir+.086*climb),
          -.17*charge+.156*recoil+.163*catchAir-.112*wrist,
          s*(.79*tuck+.145+.607*beat*force+.035*breathe+.455*charge-.195*dive+.122*brake+.256*recoil-.297*drive+.147*catchWing
            +.155*load+.136*spread-.269*kick-.284*wrist)-.214*bank+trim*.71)
        joint['elbow'+s].setYawPitchRoll(s*(.4*tuck+.286*dive-.162*recoil+.121*stoop+.157*catchAir),-.091*catchAir+.116*wrist,
          s*(-.63*tuck+.281*sin(wingbeat-.71)*force+.112*strike+.116*brake-.162*punch+.093*spread-.21*catchAir-.189*wrist))
        joint['fan'+s].setYawPitchRoll(s*(tuck*.36+.133*sin(wingbeat-.98)*force+.225*dive+.18*flare),
          -.126*tuck-.356*dive-.139*strike+flare-.109*punch+.115*kick+.162*catchAir-.289*wrist,
          s*(-.593*tuck-.103+.313*sin(wingbeat-1.34)*force-.161*recoil-.071*spread+.211*kick-.19*finger))
        joint['tip'+s].setYawPitchRoll(s*(.136*tuck+.057*sin(wingbeat-1.7)*force+.189*finger),
          .11*flap+.105*stoop-.143*finger,s*(-.113*tuck-.089*charge+.216*sin(wingbeat-1.97)*force+.116*drive-.19*catchWing-.264*finger))
      }
    }
    for (const s of sides) {
      joint['iris'+s].setScale(local.set(1,(1-.956*blink)*(1-.21*charge+.119*strike),1))
      // Draw the eyes towards the muzzle as the target comes into focus.
      const focus=.039*lock+.022*charge
      joint['iris'+s].setPosition(local.set(s*(.536-.557*focus),.159-.28*focus,.548+.83*focus))
      // Tuck the hind feet behind the haunches, then unfurl the forefeet
      // at ignition. Bend the wrists back into the airstream on recoil.
      const reach=sweep*(s===leadSide ? 1 : .617)
      const foldBack=leadSide ? .237*charge+.188*drive : 0
      for (const back of [true,false]) {
        const fold = long ? .59+.24*sin(t*3+s+(back ? 2 : 0)) : flap
        const extension=back ? -.26*sweep : reach
        joint['thigh'+s+back].setYawPitchRoll(s*(.128*fold+.143*extension),
          (back ? 1.12 : .89)*fold-(back ? .113 : .591)*strike+.36*crouch+.14*dive+foldBack-.612*extension,
          s*(fold*.126+(back ? .168*sweep : .311*reach)))
        joint['hock'+s+back].setYawPitchRoll(0,(back ? -.21 : -.556)*fold-.24*strike-.85*crouch-.143*extension,0)
        const grasp=back ? 0 : .422*catchAir-.512*wrist
        if (!long) joint['claw'+s+back].setYawPitchRoll(s*(.11*strike-.188*extension+.314*grasp),
          .43*flap-.63*strike+.108*force*sin(wingbeat-.8+(back ? 1 : 0))+.691*extension+foldBack-grasp,
          s*(.18*flap-.364*extension))
      }
    }
    joint.jaw.setYawPitchRoll(0,.047+breathe*.024+.73*strike+.094*hurt+.336*charge+.086*recoil+.046*vent+.086*release,0)
    const wake = long ? 0 : Math.max(stoop,strike)
    if ((strike > .01 || charge > .01 || long || wake>.3) && dt > 0 && !dropping) {
      mesh.computeWorldMatrix(true)
      rig.skeleton.computeAbsoluteMatrices(true)
      // Sample both lips in the final pose so charge and jet share the
      // same moving origin even when the jaw opens during the dive.
      joint.head.getAbsolutePositionFromLocalToRef(upperLip,mesh,this.mouth)
      joint.jaw.getAbsolutePositionFromLocalToRef(lowerLip,mesh,this.lower)
      Vector3.LerpToRef(this.mouth,this.lower,.414,this.mouth)
      if (charge > .01) this.fx.charge(this.mouth,kind,charge,dt)
      if (strike > .01) this.fx.breath(this.mouth,this.fire,kind,strike,dt,timeToFire)
      if (wake>.01) for(const tip of this.wingTips) {
        joint['tip'+tip.side].getAbsolutePositionFromLocalToRef(tip.local,mesh,tip.world)
        this.fx.wing(tip.world,kind,wake,dt)
      }
      if (long) this.fx.wisp(this.trail,kind,dt)
    }
    return true
  }
  // Walk the flight path backwards by arc length. Basing joint spacing on
  // distance rather than frames keeps the body supple in dives at any speed.
  private follow(t: number, strike: number, charge: number, lock:number, yaw:number, slope:number, recoil:number) {
    const {trail,at,size,history} = this, j = this.rig.joint
    j.head.setYawPitchRoll(this.yaw+lock*clamp(yaw,-1.48,1.48),
      (this.pitch+.55*strike-.25*charge)*(1-lock)+(slope-.18)*lock-.23*recoil,this.bank*(1-.65*lock))
    for (const s of sides) {
      j['wisp'+s].setYawPitchRoll(.061*sin(t*3),s*.107*cos(t*3.61),0)
      j['curl'+s].setYawPitchRoll(.142*sin(t*3-1.26),.244*cos(t*3.61-.81*s),s*.134*strike)
      j['tuft'+s].setYawPitchRoll(.22*sin(t*3-1.78),.399*cos(t*3.61-1.42-.81*s),0)
    }
    if (Vector3.DistanceSquared(history[this.cursor],at)>.026) {
      this.cursor = (this.cursor+1)%history.length
      history[this.cursor].copyFrom(at)
    }
    let count=0, cursor=this.cursor
    trail[0].copyFrom(at)
    for (let i = 1; i <= VERTEBRAE; i++) {
      const p = trail[i].copyFrom(trail[i-1])
      let gap = STEP_LENGTH*size
      while(count<history.length) {
        const next=history[cursor], d=Vector3.Distance(next,p)
        if (d>gap) { Vector3.LerpToRef(p,next,gap/d,p); break }
        gap-=d
        p.copyFrom(next)
        count++
        cursor = (cursor+history.length-1)%history.length
      }
    }
    for (let i = 1; i <= VERTEBRAE; i++) {
      const p=trail[i], prev=trail[i-1],next=trail[Math.min(i+1,VERTEBRAE)]
      const dx=prev.x-next.x,dy=prev.y-next.y,dz=prev.z-next.z
      const link = j['link'+i]
      link.setPosition(local.set((p.x-at.x)/size,(p.y-at.y)/size,(p.z-at.z)/size))
      link.setYawPitchRoll(Math.atan2(dx,dz),-Math.atan2(dy,Math.hypot(dx,dz)),.235*sin(i*.43-t*2.8))
    }
  }
  dispose() {
    this.ctx.shadow?.removeShadowCaster(this.rig.mesh)
    this.rig.mesh.dispose()
    this.rig.skeleton.dispose()
  }
}

/** Only the simulation decides when dragons launch, what gets hit and when
 * damage lands. A resumed match can reconstruct an in-progress sortie directly
 * from its Strike, independently of the frame's ephemeral event buffer. */
export class Dragons {
  readonly positions = new Map<number,Vector3>()
  private readonly flights = new Map<number,Flight>()
  private readonly commanded = new WeakSet<Strike>()
  private readonly skins: DragonSkins
  private readonly fx: BattlefieldFx
  private serial = 0
  constructor(private readonly ctx: StageContext, private readonly player=ctx.player) {
    this.skins = new DragonSkins(ctx.scene,ctx.quality >= 1)
    this.fx = new BattlefieldFx(ctx)
  }
  update(now: number, dt: number) {
    const { battle } = this.ctx
    this.fx.begin(now,dt)
    for (const s of battle.structs) {
      const kind = s.def?.weapon?.look
      if (!s.alive || !kind || !(kind in skins)) continue
      const previous = this.flights.get(s.id)
      if (previous) {
        if (s.level >= 4) previous.promote(this.skins)
        continue
      }
      const crown=s.side===this.player ? this.ctx.regalia?.dragon : undefined
      this.flights.set(s.id,new Flight(this.ctx,this.skins,s.id,kind as DragonKind,s,this.fx,crown))
    }
    for (const shot of battle.strikes) {
      if (this.commanded.has(shot) || shot.launched > now || !(shot.look in skins)) continue
      this.commanded.add(shot)
      const kind = shot.look as DragonKind
      if (shot.sweep) {
        const id = --this.serial
        const crown=shot.side===this.player ? this.ctx.regalia?.dragon : undefined
        const passes = battle.strikes.filter(s=>s.sweep && s.launched===shot.launched && s.from===shot.from)
        this.flights.set(id,new Flight(this.ctx,this.skins,id,kind,null,this.fx,crown,passes))
        for (const pass of passes) this.commanded.add(pass)
      } else {
        const dragon = this.flights.get(shot.from)
        if (dragon && shot.launched - dragon.attackTime > .41) dragon.launch(shot)
        else this.fx.echo(shot)
      }
    }
    for (const [id,dragon] of this.flights) {
      if (!dragon.update(now,dt)) {
        dragon.dispose()
        this.flights.delete(id)
        this.positions.delete(id)
      } else if (id > 0) this.positions.set(id,dragon.at)
    }
    this.fx.finish()
  }
}
