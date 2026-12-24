// All dimensions in metres. Bind pose faces +Z. The gait evaluator is shared by
// the close-up skeletons and the one-time bake for the instanced battalions.
import { Bone } from '@babylonjs/core/Bones/bone'
import { Skeleton } from '@babylonjs/core/Bones/skeleton'
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'

export enum J {
  root, saddle, waist, chest, head, cape, mane,
  left, right, elbowL, elbowR, handL, handR, thighL, thighR, shinL, shinR,
  neck, tail, foreL, foreR, hindL, hindR, ankleFL, ankleFR, ankleHL, ankleHR,
  stringTop, stringBottom, pennon, footL, footR, hem, standard, yoke,
  pawFL, pawFR, pawHL, pawHR, arrow,
}
// Joint positions are in bind space, so artists can work on a whole silhouette.
// Wheels share the mounted unit's four leg pivots via the lower ankle joints.
const joints: [parent:J, x:number, y:number, z:number][] = [
  [J.root,0,0,0], [J.root,0,.85,0], [J.saddle,0,.82,0], [J.waist,0,.89,0],
  [J.chest,0,1.39,.02], [J.chest,0,1.33,-.15], [J.head,0,1.94,0],
  [J.chest,-.29,1.29,0], [J.chest,.29,1.29,0], [J.left,-.33,.965,0], [J.right,.33,.965,0],
  [J.elbowL,-.33,.965,.33], [J.elbowR,.33,.965,.33],
  [J.waist,-.145,.81,0], [J.waist,.145,.81,0], [J.thighL,-.145,.46,.015], [J.thighR,.145,.46,.015],
  [J.saddle,0,1,.48], [J.saddle,0,1.02,-.65],
  [J.saddle,-.24,.91,.49], [J.saddle,.24,.91,.49], [J.saddle,-.24,.91,-.49], [J.saddle,.24,.91,-.49],
  [J.foreL,-.24,.39,.49], [J.foreR,.24,.39,.49], [J.hindL,-.24,.39,-.49], [J.hindR,.24,.39,-.49],
  [J.handL,-.33,1.69,.16], [J.handL,-.33,.24,.16], [J.handR,.33,2,.33],
  [J.shinL,-.145,.103,.066], [J.shinR,.145,.103,.066],
  [J.cape,0,.893,-.361],[J.chest,-.21,2.126,-.304],[J.saddle,0,1.53,0],
  [J.ankleFL,-.24,.111,.49],[J.ankleFR,.24,.111,.49],[J.ankleHL,-.24,.111,-.49],[J.ankleHR,.24,.111,-.49],
  [J.chest,-.33,.965,.16],
]
export const turn = Math.PI * 2
export const mounted = (id:string) => id === 'wolf' || id === 'boar'
export const airborne = (id:string) => id === 'falcon' || id === 'bat'
export const sizeOf = (id:string) => id === 'magma' || id === 'colossus' ? 1.74 : id === 'bomber' ? .74 : id === 'bat' ? .84 : 1
const clamp = (t:number) => Math.max(0, Math.min(1,t))
const ramp = (t:number) => { const f = clamp(t); return f*f*(3-2*f) }
const sin = Math.sin, cos = Math.cos
// Offsets in metres from the front and rear sockets over a full bound.
// The trailing pair pushes off first, then the two forefeet catch the
// weight. Offset the two sides in time to avoid a rocking-horse stride.
const foreTravel=[-.178,.111,.487,.683,.58,.359,.082,-.251,-.27,-.224,-.224,-.221]
const foreLift=[.243,.334,.39,.43,.269,.048,0,0,.112,.252,.301,.256]
const hindTravel=[-.264,-.516,-.679,-.691,-.521,-.196,.103,.227,.223,.26,.273,.121]
const hindLift=[0,.16,.327,.304,.256,.234,.211,.217,.194,.142,.042,0]
function track(a:number[],i:number,f:number) {
  const p=a[(i+11)%12],q=a[i],r=a[(i+1)%12],s=a[(i+2)%12]
  return q+.5*f*(r-p+f*(2*p-5*q+4*r-s+f*(3*(q-r)+s-p)))
}
// A gathered stride has a hard anatomical limit where the hind feet would
// otherwise overtake the fronts. Ease into that limit without clipping the
// outward extension of the gallop.
function foldLeg(angle:number,direction:number) {
  const over=Math.max(0,angle*direction-.216)
  return angle-direction*over*over/(.209+over)
}
const forward = new Vector3(0,0,1)
const upperArm = [new Vector3(-.04,-.325,0).normalize(),new Vector3(.04,-.325,0).normalize()]
const thighAxis=new Vector3(0,-.35,.015).normalize(), shinAxis=new Vector3(0,-.357,.051).normalize()
const thighSq=.35*.35+.015*.015, shinSq=.357*.357+.051*.051
const legLength=Math.sqrt(thighSq)+Math.sqrt(shinSq)-.0005

/** The simulation owns the strike. Slow only the first part of the follow-through
 * on a landed blow. Return to the common clock before the next wind-up. */
export function contactPose(phase:number,impact:number) {
  const after=phase%1-.51
  return after>0 && after<.24 && impact>0 ? phase-impact*Math.min(after,.091)*(1-ramp((after-.09)/.15)):phase
}

export class LegionRig {
  readonly skeleton: Skeleton
  private readonly v = new Vector3()
  private readonly q = new Quaternion()
  private readonly upper = new Quaternion()
  private readonly lower = new Quaternion()
  private readonly hip = new Quaternion()
  private readonly socket = new Vector3()
  private suspension=0
  private readonly reach = new Vector3()
  private readonly plane = new Vector3()
  private readonly bind: Vector3[] = []
  constructor(scene:Scene, name:string, textureBones=false) {
    const rig = this.skeleton = new Skeleton(name,name,scene)
    rig.useTextureToStoreBoneMatrices = textureBones
    joints.forEach(([parent,x,y,z],i) => {
      const [,px,py,pz] = joints[parent]
      this.bind.push(new Vector3(x-px,y-py,z-pz))
      new Bone(J[i],rig,i ? rig.bones[parent] : null,Matrix.Translation(x-px,y-py,z-pz))
    })
  }
  private bend(j:J, pitch:number, yaw = 0, roll = 0, x = 0, y = 0, z = 0) {
    const bone = this.skeleton.bones[j]
    const bind = this.bind[j]
    this.v.set(bind.x+x,bind.y+y,bind.z+z)
    Quaternion.RotationYawPitchRollToRef(yaw,pitch,roll,this.q)
    bone.setPosition(this.v)
    bone.setRotationQuaternion(this.q)
  }
  // Two-bone IK in chest space. Rotate the elbow towards the outside, then
  // cancel the forearm orientation at the wrist so the grip stays on the bow.
  private grip(side:number,x:number,y:number,z:number,pitch=0,yaw=0,roll=0) {
    const sign=side ? 1:-1
    const dir=this.reach.set(x-sign*.29,y-1.29,z)
    const d=Math.max(.02,Math.min(.657,dir.length()))
    dir.normalize()
    const elbow=this.plane.set(sign,-.6,-.44)
    dir.scaleToRef(Vector3.Dot(elbow,dir),this.v)
    elbow.subtractInPlace(this.v).normalize()
    const along=(.325*.325+.04*.04-.33*.33+d*d)/(2*d)
    elbow.scaleInPlace(Math.sqrt(Math.max(0,.325*.325+.04*.04-along*along)))
    elbow.addInPlace(dir.scaleToRef(along,this.v))
    dir.scaleInPlace(d).subtractInPlace(elbow).normalize()
    Quaternion.FromUnitVectorsToRef(upperArm[side],elbow.normalize(),this.upper)
    Quaternion.FromUnitVectorsToRef(forward,dir,this.lower)
    const bones=this.skeleton.bones
    bones[J.left+side].setRotationQuaternion(this.upper)
    this.upper.conjugateToRef(this.q)
    this.q.multiplyToRef(this.lower,this.upper)
    bones[J.elbowL+side].setRotationQuaternion(this.upper)
    Quaternion.RotationYawPitchRollToRef(yaw,pitch,roll,this.upper)
    this.lower.conjugateToRef(this.q)
    this.q.multiplyToRef(this.upper,this.lower)
    bones[J.handL+side].setRotationQuaternion(this.lower)
  }
  /** Plant the boot relative to the ground, not the rotating belt. The pelvis
   * can cross a stationary rear leg while the other foot steps into a blow. */
  private plant(side:number,x:number,y:number,z:number,pitch:number,yaw:number) {
    const bones=this.skeleton.bones, socket=this.socket
    this.bind[J.thighL+side].applyRotationQuaternionToRef(this.hip,socket)
    const dir=this.reach.set(x-socket.x,y-socket.y,z-socket.z)
    const d=Math.min(legLength,Math.max(.02,dir.length()))
    dir.normalize()
    const knee=this.plane.set(side ? .23:-.23,0,1)
    dir.scaleToRef(Vector3.Dot(knee,dir),this.v)
    knee.subtractInPlace(this.v).normalize()
    const along=(thighSq-shinSq+d*d)/(2*d)
    knee.scaleInPlace(Math.sqrt(Math.max(0,thighSq-along*along)))
    knee.addInPlace(dir.scaleToRef(along,this.v))
    dir.scaleInPlace(d).subtractInPlace(knee).normalize()
    Quaternion.FromUnitVectorsToRef(thighAxis,knee.normalize(),this.upper)
    Quaternion.FromUnitVectorsToRef(shinAxis,dir,this.lower)
    this.hip.conjugateToRef(this.q)
    this.q.multiplyToRef(this.upper,this.hipLocal)
    bones[J.thighL+side].setRotationQuaternion(this.hipLocal)
    this.upper.conjugateToRef(this.q)
    this.q.multiplyToRef(this.lower,this.upper)
    bones[J.shinL+side].setRotationQuaternion(this.upper)
    Quaternion.RotationYawPitchRollToRef(yaw,pitch,0,this.upper)
    this.lower.conjugateToRef(this.q)
    this.q.multiplyToRef(this.upper,this.lower)
    bones[J.footL+side].setRotationQuaternion(this.lower)
  }
  private readonly hipLocal=new Quaternion()
  // A sword or lance never carries the archer's loose arrow. Use that
  // chest socket for the mouth, rotating its upper edge with the head.
  // Both the mounted jaw and the ram beam use the saddle's yoke socket.
  private cry(amount:number) {
    const lip=this.skeleton.bones[J.arrow]
    this.v.set(0,.103,.249).applyRotationQuaternionToRef(this.q,this.socket)
    this.socket.addInPlace(this.bind[J.head])
    lip.setPosition(this.socket)
    lip.setRotationQuaternion(this.q)
    lip.setScale(this.v.set(.83+.17*amount,.164+.836*amount,1))
  }
  private snarl(amount:number) {
    const jaw=this.skeleton.bones[J.yoke]
    this.v.set(0,.073,.497).applyRotationQuaternionToRef(this.q,this.socket)
    this.socket.addInPlace(this.skeleton.bones[J.neck].position)
    Quaternion.RotationYawPitchRollToRef(0,amount,0,this.upper)
    this.q.multiplyToRef(this.upper,this.lower)
    this.v.set(0,.457,-.977).applyRotationQuaternionToRef(this.lower,this.plane)
    jaw.setPosition(this.socket.addInPlace(this.plane))
    jaw.setRotationQuaternion(this.lower)
    jaw.setScale(this.v.setAll(1))
  }
  /** Height of the supporting sole after all parent rotations. */
  sole(id:string,m:Float32Array) {
    if (airborne(id)||id==='ram') return 0
    const horse=mounted(id)
    let foot=Infinity
    for(let i=0;i<(horse?4:2);i++) {
      const k=((horse ? J.pawFL:J.footL)+i)*16
      const x=(i%2 ? 1:-1)*(horse ? .24:.145)
      const y=horse ? .111:.103
      const z=horse ? (i<2 ? .528:-.452):.066
      foot=Math.min(foot,x*m[k+1]+y*m[k+5]+z*m[k+9]+m[k+13]-y)
    }
    return foot-this.suspension
  }
  // cycle and strike are in turns. The archer releases at strike % 1 === 0,
  // matching Battle.shoot. Heavy swings alternate sides every other cycle.
  pose(id:string, cycle:number, strike:number, stride:number, attack:number, breath:number, hit=0, fallen=0, charge=0,
    regroup=0, bank=0, collision=0, incoming=0, elevation=0) {
    const rider = mounted(id), step = cycle * turn, t = strike % 1
    // Shoulder and lance stay locked during the first few centimetres of
    // travel. The mount brakes on its forelegs, then the rider lifts the tip
    // while gathering the reins. Keep the attack clock running underneath.
    const brace=rider ? ramp(collision*1.65):0
    const compress=rider ? ramp((1-collision)*3.2)*ramp(collision*1.81):0
    const raise=rider ? ramp((.79-collision)*2.63)*ramp(collision*3.2):0
    attack*=1-brace
    stride*=1-brace
    const giant=id==='magma'||id==='colossus', heavy=giant||id==='warden'||id==='boar'||id==='ram'
    // Coiling finishes before the hips launch. Preserve a few frames of
    // stillness at the top, then let the weapon pass the shoulders on recovery.
    const back = ramp((t-.024)/(heavy ? .192:.217)) - ramp((t-.341)/.139)
    const thrust = ramp((t-.348)/.148) - ramp((t-.573)/(heavy ? .268:.226))
    const follow=ramp((t-.554)/.119)-ramp((t-.694)/.204)
    const guard = ramp((t-.618)/.139) - ramp((t-.822)/.169)
    const push=ramp((t-.219)/.191)-ramp((t-.61)/.27)
    const aiming=id==='galer'||id==='gunner'
    const drive=aiming||id==='tide'||id==='bomber' ? 0:attack
    // The elbow stays loaded as the hips begin turning. After the point
    // stops, let the wrist bounce back before the arm folds into guard.
    const duel=rider||id==='talon'||id==='warden'
    const load=duel ? drive*(ramp((t-.17)/.133)-ramp((t-.34)/.094)):0
    const check=duel ? drive*(ramp((t-.548)/.11)-ramp((t-.66)/.132)):0
    const swing = drive*(thrust-.61*back), alternate = Math.floor(strike)%2 ? 1 : -1
    // A shield can intercept during recovery or the wind-up, but never
    // pull a committed sword swing or a couched lance off its contact beat.
    const catchBlow=incoming*(1-drive*thrust)*(1-brace)
    const absorb=duel && !rider ? hit*catchBlow:0
    // The guard takes the impact on the rim, rolls over the wrist, then
    // pushes away. The shield arm leads, while the braced rear boot stays down.
    const rebound=absorb*(1-hit)*4
    const aim=elevation*attack
    const bash=id==='warden' && alternate>0
    const rush=Math.max(brace,charge*(1-attack)*(1-regroup))
    // A bound opens into full extension, lands on the forward pair, then
    // gathers the hindquarters underneath. The boar lands earlier and lower.
    const bound=rider ? rush*stride:0
    const land=bound ? bound*Math.max(0,-cos(step+(id==='boar' ? .37:.08)))**3:0
    const gather=bound ? bound*Math.max(0,-sin(step))**2:0
    const stretch=bound ? bound*Math.max(0,sin(step))**2:0
    // Weight the inside stirrup on a wheel. The mount turns its head first
    // and shortens the inside stride while the rider clears the lance butt.
    const wheel=rider ? bank*regroup:0
    const rein=Math.abs(wheel)
    const wall=(id==='talon'||id==='warden') ? rush:0
    // On the run the rear foot is driving while the opposite heel plants.
    // The shield arm isolates the boss from the bounce at each footfall.
    const tread=wall*Math.max(0,cos(2*step-.81))
    const lean = .092*stride+(giant ? .469:.318)*swing+(rider ? .435:.195)*rush-.43*hit
        +drive*(.079*follow-.107*guard)-.23*regroup+.17*compress-.23*raise+.057*tread+.066*land
        -.086*load-.073*check+.095*stretch
    const bob = (1 - cos(step*2))*.034*stride
    const scan = sin(breath*.69)*.32*(1-stride)*(1-attack)
    const twist = .16*sin(step)*stride*(1-.68*wall) + swing*(bash ? .53:-.54-.2*alternate)+.186*wall
      +drive*follow*(bash ? .11:-.29)+hit*(rider ? .07:.198)+(bash ? -1:1)*(.133*load+.086*check)
    const fall = ramp(fallen*1.3)

    this.bend(J.root,-fall*1.51,0,fall*.16,0,fall*.23-ramp((fallen-.68)*3.2)*.45,-fall*.32)
    const gallop=id==='wolf' ? 1:.817
    const saddlePitch=rider ? -(.085+.028*rush)*sin(step)*stride*gallop-.11*swing-.11*regroup+.116*compress-.093*raise-.14*hit+.072*land:0
    // Project each socket on the same support plane. Drive the shoulders
    // down on impact, transfer weight to the rear and recover without a hop.
    const planted=rider ? ramp(collision*4):0
    const reachGround=rider ? Math.max(planted,bound):0
    const sink=reachGround ? .067+.045*land+.035*gather+.093*compress+.043*raise+.011*brace:0
    const pitchY=reachGround ? cos(saddlePitch):1,pitchZ=reachGround ? sin(saddlePitch):0
    // A gallop has a brief phase with all four paws clear of the ground.
    // The hind legs push off as the front legs extend. End it on impact.
    this.suspension=bound && collision===0 ? (id==='wolf' ? .312:.217)*Math.max(0,sin(step))**2*bound:0
    this.bend(J.saddle,saddlePitch,0,-bank*.093-.076*wheel,0,
      rider ? bob+.035*stride*sin(step) : 0,rider ? .064*compress-.029*raise:0)
    if (airborne(id)) {
      const flap = sin(step)
      this.bend(J.saddle,.1*sin(step-.7)+.45*swing,0,.12*sin(breath)-bank*.28,0,
        .16*sin(step-.6)-.34*swing,.38*swing)
      // The pooled skeleton may previously have carried a seated cavalryman.
      this.bend(J.waist,0)
      this.bend(J.chest,0)
      this.bend(J.head,-.12*sin(step-.7)+.4*swing)
      this.bend(J.tail,-.26*cos(step))
      for (let s=0;s<2;s++) {
        const side = s ? 1 : -1
        // The pinion bends behind the elbow. Compensate the different
        // pivot of the shared biped in bind space.
        const roll=side*(.42*sin(step-1.2)-.11)
        const x=side*(.714-.33),y=1.29-.965
        this.bend(J.left+s,0,side*(.1*flap+.46*swing),side*(.69*flap+.21+.54*fall-.23*swing))
        this.bend(J.elbowL+s,0,0,roll,x*(1-cos(roll))+y*sin(roll),y*(1-cos(roll))-x*sin(roll))
      }
      return
    }
    if (id === 'ram') {
      this.bend(J.saddle,-.052*swing,0,0,0,.031*thrust*attack,-.108*drive*follow)
      const travel=.82*swing-.24*drive*follow, lift=.104*drive*back+.066*travel*travel
      this.bend(J.neck,.05*drive*back,0,0,0,lift,travel)
      this.bend(J.yoke,-Math.atan2(travel,.646-lift))
      this.skeleton.bones[J.yoke].setScale(this.v.set(1,Math.hypot(travel,.646-lift)/.646,1))
      for (let j=0;j<4;j++) {
        this.bend(J.foreL+j,0)
        this.bend(J.ankleFL+j,step)
      }
      return
    }
    const march=stride*(1-.81*drive)
    const crouch=.061*attack+drive*(.057*back+.042*push+.042*follow)+.072*hit+.042*wall+.038*tread+.04*load+.022*check+.078*absorb
    const height=rider ? .651+(.041+.031*rush)*stride*sin(step-.9)-.047*compress+.031*raise-.039*land :
       -crouch-march*(.045+.029*sin(step)**2)+.023*march*cos(step*2)
    const weight=rider ? .126*swing+.114*rush-.101*hit-.096*raise+.044*stretch-.07*check:
      drive*((bash ? .252:.171)*push-.107*back+.052*follow)-.131*hit+.041*tread-.056*load-.069*check
    const shift=rider ? .086*bank+.04*wheel:drive*(.046*push-.044*back)*(bash ? -1:1)+.036*march*sin(step)
    const hipTurn=.37*twist+(bash ? .105:-.095)*drive*push
    this.bend(J.waist,.31*lean,hipTurn,0,shift,height,weight)
    this.hip.copyFrom(this.q)
    this.bend(J.chest,.69*lean+.025*sin(breath),twist-hipTurn+.03*sin(breath)+.31*bank,
      .04*stride*sin(step)+.143*swing*alternate-.22*bank-.124*hit+.156*absorb,0,.013*sin(breath))
    this.bend(J.head,-.64*lean+.055*sin(breath+.6)+.1*hit-.65*aim+.087*catchBlow,
      -.74*twist+scan+.44*bank+.231*wheel,-.055*swing+.157*hit+.183*wheel)
    if(duel)this.cry(clamp(Math.max(.73*rush+.21*stretch,.78*hit,drive*thrust-.53*check)))
    this.bend(J.mane,-.18*stride-.12*sin(step-.35)*stride-.26*rush+.29*compress-.13*raise+.26*check-.138*load,.16*sin(breath)-.26*twist)
    this.bend(J.cape,.1+.235*stride+.115*sin(step-.8)+.29*rush+.204*drive*follow+.201*compress,
      -.4*twist-.42*bank,.07*cos(step)-.11*drive*back)
    this.bend(J.hem,-.145-.12*rush+.24*stride*sin(step-2.07)+.146*sin(breath-.9)-.32*raise+.238*stretch,
      .21*bank-.23*twist+(bash ? -.38:.38)*check)
    this.bend(J.standard,.08*sin(step-.9)+.13*rush*sin(step*2-.68),.19*sin(breath)+.24*bank-.32*twist)
    if (rider) {
      this.bend(J.neck,-.08+.12*sin(step-.3)*stride+.37*swing+.27*rush-.18*regroup-.21*hit+.139*compress-.28*raise+.11*land,
        scan*.55+.46*bank+.17*wheel,.095*wheel,-.031*bank,-.029*land,.058*bound-.054*gather+.065*stretch)
      this.snarl((id==='wolf' ? .285:.139)*Math.max(.62*rush+.38*stretch,compress,attack*thrust))
      this.bend(J.tail,-.21+.23*stride*cos(step-.9)+.48*rush,.23*sin(step)-.56*bank)
    }
    for (let side=0;side<2;side++) {
      const sign = side ? 1 : -1, kick = sin(step)*sign*stride
      if(rider) {
        // Rise in the stirrups over the flying stride. The knee follows
        // the outside of the saddle cloth, then closes against it on landing.
        this.bend(J.thighL+side,-.89+.084*rush+.107*wheel*sign-.112*compress,0,
          (.93-.04*land)*sign-.074*wheel,.096*sign)
        this.bend(J.shinL+side,1.13+.072*regroup-.151*wheel*sign+.119*stretch,0,-.65*sign)
        this.bend(J.footL+side,-.19-.071*rush-.14*stretch,0,-.19*sign)
      } else {
        const plant=ramp((t-.238)/.205)-ramp((t-.764)/.213)
        const lead=bash ? side===0:side===1
        const lift=lead ? drive*(.117*Math.sin(Math.PI*plant)):0
        const over=Math.max(0,cos(step)*sign)*march
        const advance=drive*(lead ? .018+(bash ? .36:.271)*plant:-.108)
        this.plant(side,sign*(.167+.051*attack+.036*wall)-shift,.103+(.164+.047*wall)*over+lift-(.82+height),
          .066+(.314+.074*wall)*kick*(1-.81*drive)+advance-weight,(.29+.17*wall)*over-.12*lift,
          sign*(.062+(lead ? .06:.346)*attack))
      }
      if (rider) for (let k=0;k<2;k++) {
        const phase=step+side*(.76-.28*rush)+k*(3.83-.26*rush), leg=2*k+side
        const bend=k ? -1:1
        let knee=foldLeg(-(.71+.419*rush-.231*regroup-.419*gather-.152*wheel*sign)*stride*sin(phase)*gallop-.14*swing
          + (k ? .32:-.411)*brace+(k ? -.24:-.21)*compress+.104*sign*brace,bend)
        let hock=foldLeg(knee+(k ? -.81:.9)*stride*(1+.24*rush)*Math.max(0,cos(phase))+
          (k ? -.31:.64)*compress+(k ? -.28:.57)*land+(k ? .27:-.37)*gather,bend)-knee
        let toe=.09*(saddlePitch+knee+hock)+stride*.343*Math.max(0,cos(phase))
        if(reachGround) {
          const raw=cycle+sign*(k ? .041:.035)+(id==='boar' ? .034:0)
          const index=(raw-Math.floor(raw))*12, i=Math.floor(index),f=index-i
          const travel=track(k ? hindTravel:foreTravel,i,f)*gallop
          const lift=Math.max(0,track(k ? hindLift:foreLift,i,f))*gallop*(1-planted)
          // A broad stance for the first braking beat. Leave the planted
          // end of the leg in place while the chest travels over the toes.
          const stop=(k ? -.146:.228)*brace+sign*(k ? .057:-.05)*brace
          const advance=travel*(1-planted)+planted*(stop-.064*compress+.029*raise)
          const dz=advance-.06*pitchZ+bend*.49*(1-pitchY)
          const dy=.739+.06*pitchY-bend*.49*pitchZ-sink-lift
          // Two rigid links, .52 and .279 m. The front elbow flexes
          // behind the shoulder, the hind stifle ahead of the hock.
          const cosine=(dz*dz+dy*dy-.52*.52-.279*.279)/(2*.52*.279)
          const lower=-bend*Math.acos(Math.max(-.98,Math.min(1,cosine)))
          const upper=Math.atan2(-dz,dy)-Math.atan2(.279*sin(lower),.52+.279*cos(lower))-saddlePitch
          knee+=(upper-knee)*reachGround
          hock+=(lower-hock)*reachGround
          toe+=((k ? .73:.43-.59*ramp(travel*1.62))*ramp(lift*4.3)-toe)*reachGround
        }
        this.bend(J.foreL+leg,knee,bank*(k ? -.17:.26),.071*bank*sign)
        this.bend(J.ankleFL+leg,hock)
        this.bend(J.pawFL+leg,toe-saddlePitch-knee-hock)
      }
      const lift = side ? attack*(1.53*back+.91*thrust+.26*guard) : attack*(.31+.49*guard-.22*thrust)
      const reach = side ? attack*(.25*back+.72*thrust) : .09
      const pitch = -.08+.29*kick-lift-.3*charge+.52*hit
      this.bend(J.left+side, pitch, -sign*reach, sign*(.14+.15*lift))
      this.bend(J.elbowL+side, -pitch*.7-.06, side ? -.23 : .12)
      this.bend(J.handL+side, side ? .42+1.62*thrust*attack-.3*back*attack : -.05,
        side ? -.16-.55*thrust*alternate*attack : -.43,side ? -.13-.41*alternate*attack*back : 0)
    }
    if (id==='drummer') {
      for (let side=0;side<2;side++) {
        const hitDrum = sin(step*1.7)*(side ? 1 : -1)
        this.bend(J.left+side,-.41+.33*hitDrum)
        this.bend(J.elbowL+side,.2+.2*hitDrum, side ? -.54 : .54)
        this.bend(J.handL+side,.85+.4*hitDrum)
      }
    }
    if(rider) {
      // Set the butt behind the elbow when couching the lance. The wrist
      // counters the saddle pitch so its point stays above the animal's ear.
      const stab=attack*thrust, wind=attack*back
      const lance=.5+.606*rush-.52*wind+1.035*stab-.352*regroup-.139*attack*follow-saddlePitch*.84*rush-.21*compress-.32*raise-.114*land-.51*aim*thrust
        -.064*stretch-.203*check-.129*load
      this.grip(1,.514+.108*rush,.997+.134*rush+.224*wind+.171*stab+.178*regroup+.178*raise,
        .238-.163*wind+.134*rush+.238*stab-.127*regroup-.121*attack*follow+.163*brace-.251*raise+.099*bound-.064*land-.116*check-.1*load,lance,
        .046+.47*stab-.2*rush-.13*stride*sin(step)*rush-.28*wheel,.084-.18*wind-.113*regroup-.291*rein)
      this.bend(J.pennon,-lance-lean-.31+.19*sin(step-.73),.19*sin(step*2)-.64*wheel,.1*cos(step-.4))
      this.grip(0,-.528-.064*rush,1.054+.092*rush+.093*attack+.171*regroup+.136*catchBlow,
        .243+.173*rush+.163*regroup+.221*compress+.207*catchBlow-.13*rein,
        -.165,-.822+.317*rush+.26*compress+.49*catchBlow+.34*wheel)
    } else if(id==='talon'||id==='warden') {
      const wind=back*attack, cut=thrust*attack
      const pass=drive*follow, hook=alternate>0 && !heavy
      const block=Math.max(guard*attack,hit,catchBlow)
      if(bash) {
        // Warden leads with the shield, leaving the blade in reserve.
        this.grip(0,-.353+.152*cut+.17*block,1.021+.235*cut-.101*wind+.18*block+.37*aim*cut,
          .377-.231*wind+.279*cut+.135*block-.069*pass-.138*check-.076*load,-.11-.241*cut+.286*check,
          -.297-.19*cut+.32*wind+.133*check,.21*wind-.17*pass)
        this.grip(1,.39+.15*cut, .999+.19*cut+.197*wind,.33-.311*cut,.4-.664*cut+.24*pass,.01-.25*cut,-.14-.13*cut)
      } else {
        const pump=sin(step)*stride
        // The lighter sword comes around the rim, the guard keeps his high
        // over the right shoulder. Neither hand crosses the shield plane.
        this.grip(1,.39-.14*cut+wind*(hook ? .322:.051)-(hook ? .243:.133)*pass+.084*hit+.115*wall,
          .999+wind*(hook ? .391:.719)+.292*cut-.08*pump-(hook ? .032:.199)*pass-.17*hit+(heavy ? .364:.115)*wall,
          .33-.416*wind+.259*cut-.115*pump+.069*pass-.194*hit-(heavy ? .364:.157)*wall-.112*load-.072*check,
          .4+(hook ? .956:1.04)*cut-.94*wind+(heavy ? -.79:.55)*wall+(hook ? .7:.36)*pass-.26*hit-aim*thrust
            -(hook ? .068:.23)*load-(hook ? .127:.337)*check,
          .01+(.54+.2*alternate)*cut-(hook ? .78:.17)*pass-.17*wall+.294*check,
          -.14-(hook ? 1.23:-.316)*wind+(hook ? .67:.367)*pass-.21*wall)
        this.grip(0,-.353-.12*cut+.203*block+.137*wall-.094*absorb,
          1.021+.196*block+.087*wind+.06*pump*(1-wall)+.256*wall+.048*tread+.141*aim*block-.119*catchBlow+.081*rebound,
          .377+.206*block-.088*cut+.078*pump*(1-wall)-.131*hit+.234*wall+.025*tread+.101*rebound-.078*absorb,
          -.11-.137*block-.194*wall+.207*absorb,-.297+.256*block-.74*twist+.21*wall-.335*absorb,-.077*cut+.235*rebound)
      }
    }
    if(id==='tide') {
      // Raise the staff above the crest during a blessing. Keep the free
      // palm facing the formation, independently of the casting arm.
      const lift=attack*sin(t*turn)*.26
      this.grip(1,.419,1.183+lift,.371,.19+.59*attack-lift)
      this.grip(0,-.451,1.147-lift,.436+.086*attack,-.31,0,-.18)
    }
    if(id==='magma'||id==='colossus') {
      for(let k=0;k<2;k++) {
        const sign=k ? 1:-1, over=back*attack
        this.grip(k,sign*(.43-.146*over),.994+.725*over-.058*attack*thrust,
          .318+.104*over+.211*attack*thrust+.125*stride*sin(step)*sign,.22+.245*swing)
      }
    }
    if (aiming) {
      const cross=id==='gunner'
      const fetch = ramp((t-.028)*5.2)-ramp((t-.22)*4.2)
      const draw = ramp((t-.5)*3.2)+1-ramp(t*16)
      const a = attack*(1-.32*fetch)
      this.bend(J.chest,-.23*hit,.14*sin(step)*stride+.1*fetch*attack)
      this.bend(J.head,-.04+.09*draw,.23*fetch*attack+scan,.12*a)
      const pull = draw*attack*.232
      this.grip(0,-.361+.25*a,.987+.4*a,.309+.289*a,0,0,-.21*(1-a))
      const pickup=fetch*attack
      const nock=attack-pickup
      // The drawing hand recoils independently of the string. The return
      // path goes around the helmet, keeping the shaft in the fingers.
      const arc=4*fetch*(1-fetch)*attack
      const x=.387-.44*nock+.306*arc, y=.981+.421*nock+.731*pickup+.096*arc
      const z=.312+.114*nock-.54*pickup+.251*arc-(t<.22 ? .232*nock : pull)
      this.grip(1,x,y,z)
      const span=cross ? .638:.725,angle=Math.atan2(pull,span)
      if(cross) {
        this.bend(J.stringTop,0,-angle,-Math.PI*.5,span,-.722)
        this.bend(J.stringBottom,0,angle,-Math.PI*.5,-span,.728)
      } else {
        this.bend(J.stringTop,angle)
        this.bend(J.stringBottom,-angle)
      }
      const stretch = Math.hypot(pull,span)/.725
      this.skeleton.bones[J.stringTop].setScale(this.v.set(1,stretch,1))
      this.skeleton.bones[J.stringBottom].setScale(this.v)
      this.bend(J.arrow,1.58*fetch,.078*fetch,0,x+.33-.038*nock,y-.965+(cross ? .042:.004)*nock,z-.16)
      this.skeleton.bones[J.arrow].setScale(this.v.setAll(.001+.999*ramp((t-.19)*23)*ramp((attack-.15)*3)))
    }
  }
}
