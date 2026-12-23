// Unit-size VFX, designed for the overhead camera. Three moving layers share a palette:
// ink, dye, metal, light, white core and the gold of legendary weapon echoes.
export type MotifKind = 'cast' | 'hit' | 'slash' | 'shot'
const TAU = Math.PI * 2
type Point = [x: number, y: number, z: number]
const radial = (a: number, r: number, h = 0): Point => [Math.sin(a)*r,h,Math.cos(a)*r]

/** A triangle list of local XYZ, palette index and opacity. Only used when baking a template. */
class Pen {
  data: number[] = []
  private s = 0
  private c = 1
  turn(a: number) { this.s = Math.sin(a); this.c = Math.cos(a) }

  private vertex([x,y,z]: Point, color: number, alpha: number) {
    this.data.push(x*this.c + z*this.s, y, z*this.c - x*this.s, color, alpha)
  }
  triangle(a: Point, b: Point, c: Point, ca: number, cb = ca, cc = ca, opacity = 1) {
    this.vertex(a, ca, opacity); this.vertex(b, cb, opacity); this.vertex(c, cc, opacity)
  }
  /** Left and right edges of a calligraphic stroke sampled along a changing radius and height. */
  stroke(start: number, span: number, r0: number, r1: number, width: number, lift: number, taper = true) {
    const n = Math.ceil(Math.abs(span)*7)
    let left = radial(start,r0), ridge = left, right = left
    for (let i = 0; i <= n; i++) {
      const f = i/n, a = start + f*span, r = r0 + f*(r1-r0)
      const w = width*(taper ? Math.sin(f*Math.PI) : 1)
      const l = radial(a,r-w,lift*f)
      const m = radial(a,r+.22*w,lift*f+.36*w)
      const b = radial(a,r+w,lift*f)
      if (i) {
        this.triangle(left,ridge,l,0,1,0,.89)
        this.triangle(ridge,l,m,1,0,1,.89)
        this.triangle(ridge,right,m,2,4,2)
        this.triangle(right,m,b,4,2,4)
      }
      left=l; ridge=m; right=b
    }
  }
  /** A folded blade or leaf with a bright spine above the two edges. */
  blade(x: number, z: number, dx: number, dz: number, w: number, height: number, bend = 0, edge = 2) {
    const len = Math.hypot(dx,dz)
    const px = dz/len, pz = -dx/len
    const start:Point = [x,0,z], tip:Point = [x+dx,height,z+dz]
    const center:Point = [x+dx*.48+px*bend,.45*height+w*.56,z+dz*.48+pz*bend]
    for (const sign of [-1,1]) {
      const side:Point = [center[0]+sign*px*w,.35*height,center[2]+sign*pz*w]
      this.triangle(start,side,center,0,sign<0 ? 0 : 1,edge)
      this.triangle(tip,side,center,3,sign<0 ? 1 : 2,edge)
    }
  }
  sword(inward: boolean) {
    // The guards of a spell face inwards. The swords of a strike point out from the weapon.
    const dir = inward ? 1 : -1, root = inward ? .76 : .54
    const base:Point=[0,.06,root], tip:Point=[0,.14,root-dir*.45]
    for (const side of [-1,1]) {
      const guard:Point=[side*.065,.02,root], cut:Point=[side*.054,.08,root-dir*.29]
      this.triangle(base,guard,cut,4,side > 0 ? 0 : 5,5)
      this.triangle(base,cut,tip,4,5,4)
      this.triangle([0,0,root+dir*.03],[side*.158,.065,root-dir*.04],[0,.09,root-dir*.025],0,4,5)
    }
    this.blade(0,root-dir*.02,0,dir*.23,.032,.035,0,5)
    this.blade(0,root+dir*.15,0,dir*.11,.044,.055,0,5)
  }
  /** Motifs share the firing direction, but each has a distinct profile in plan and side views. */
  ornament(theme:number, z:number, scale:number) {
    const facet = (x:number, y:number, dx:number, dz:number, w:number, height:number, bend = 0) =>
      this.blade(scale*x,z+scale*y,scale*dx,scale*dz,scale*w,scale*height,scale*bend)
    switch (theme) {
      case 0: // A solar flare curling over its two shorter tongues
        facet(-.14,0,-.38,.52,.13,.25,.14)
        facet(.2,0,.24,.55,.13,.2,-.07)
        facet(0,0,.15,1,.215,.5,-.18)
        facet(.02,.08,-.12,.45,.08,.42)
        break
      case 1: // Outward-facing quartz cluster
        for (const dir of [-1,1]) {
          facet(dir*.12,.02,dir*.39,.39,.115,.48)
          facet(dir*.34,.49,-dir*.25,.2,.07,.35)
        }
        facet(0,0,0,.95,.19,.88)
        break
      case 2: // A floating four-point star over a crescent guard
        for (const dir of [-1,1]) {
          facet(0,0,dir*.57,.4,.14,.24,-dir*.13)
          facet(0,.48,dir*.27,.05,.067,.16)
        }
        facet(0,.2,0,.83,.13,.56)
        break
      case 3: // A curved shoot with paired thorny leaves
        facet(0,0,-.18,.94,.106,.4,.2)
        facet(.02,.08,.53,.32,.16,.2,-.1)
        facet(-.04,.26,-.48,.34,.18,.32,.05)
        facet(.07,.48,.28,.19,.088,.18)
        break
      case 4: { // Notched cherry petal, raised rim and gold stamen
        const base: Point = [0,0,z], notch:Point = [0,.35*scale,z+.72*scale]
        for (const side of [-1,1]) {
          const x = scale*side
          const end:Point = [.21*x,.5*scale,z+.98*scale]
          const lip:Point = [.39*x,.32*scale,z+.76*scale]
          const lobe:Point = [.34*x,.1*scale,z+.4*scale]
          this.triangle(base,lobe,notch,0,1,2)
          this.triangle(notch,lobe,lip,2,1,3)
          this.triangle(notch,lip,end,2,3,4)
        }
        facet(0,.08,.02,.38,.04,.33)
        break
      }
      case 5: // Swept horns, ridged nose and two fangs
        for (const side of [-1,1]) {
          facet(side*.11,.43,side*.54,-.4,.129,.62,side*.09)
          facet(side*.15,.46,side*.19,.4,.11,.28)
        }
        facet(0,.13,0,.92,.22,.32)
        break
    }
  }
}

function seal(floor: Pen, crest: Pen, theme:number) {
  const sectors = [8,6,3,3,5,2][theme]
  const arc = TAU/sectors
  for (let i=0;i<sectors;i++) {
    const a = i*arc
    floor.turn(a)
    crest.turn(a)
    switch (theme) {
      case 0:
        floor.stroke(-.51,arc*1.1,.38,.65,.067,0)
        crest.ornament(0,.54,i%2 ? .31 : .46)
        break
      case 1: {
        // Joined hexagon edges below the rising crystals
        const p=radial(0,.59), q=radial(arc,.59), p2=radial(0,.53), q2=radial(arc,.53)
        floor.triangle(p,p2,q2,2,1,0)
        floor.triangle(p,q,q2,4,2,1)
        floor.blade(0,.32,0,.42,.057,0)
        crest.ornament(1,.51,.51)
        break
      }
      case 2:
        floor.stroke(-.55,arc*.88,.41,.55,.045,0)
        crest.stroke(-.46,arc,.48,.92,.125,.23)
        crest.ornament(2,.58,.39)
        break
      case 3:
        floor.stroke(-.9,arc*1.35,.28,.78,.066,0)
        for (let j=0;j<4;j++) {
          crest.turn(a+j*.43)
          crest.ornament(3,.44+j*.09,.29+.075*(j%2))
        }
        break
      case 4:
        floor.stroke(-arc*.7,arc*1.4,.36,.36,.06,0)
        crest.ornament(4,.34,.63)
        crest.turn(a+arc*.5)
        crest.ornament(4,.57,.27)
        break
      case 5:
        floor.stroke(.2,2.9,.73,.43,.09,0)
        for (const side of [-1,1]) {
          for (let j=0;j<3;j++) {
            const x=side*(.89-j*.105)
            crest.blade(side*.16,.48,x-side*.16,-.11+j*.2,.095,.46-j*.13,-side*.065)
          }
        }
        crest.ornament(5,.23,.69)
        break
    }
  }
}

function cut(floor:Pen,crest:Pen,theme:number,kind:MotifKind) {
  if (kind === 'slash') {
    floor.stroke(-1.3,2.6,.56,.84,.115,.1)
    if (theme===5) {
      // Three claw tracks, reading as a single raking strike.
      crest.stroke(-1.12,2.04,.4,.68,.065,.09)
      crest.stroke(-.93,1.67,.28,.46,.035,.07)
    } else if (theme===2) {
      crest.stroke(1.65,-2.3,.98,.32,.07,.23)
      crest.ornament(theme,.58,.58)
    } else {
      const count = [3,6,0,4,3][theme]
      for (let i=0;i<count;i++) {
        const t=i/(count-1)
        crest.turn(-.84+1.68*t)
        crest.ornament(theme,.54+t*.19,(i%2 ? .43 : .315))
      }
    }
  } else if (kind === 'shot') {
    for (const side of [-1,1]) {
      const bend = theme===2 || theme===3 ? .13 : -.05
      floor.blade(.09*side,-.18,side*.49,.87,.075,.05,side*bend)
    }
    crest.ornament(theme,.03,.94)
  } else {
    const rays = [5,4,3,4,3,2][theme]
    for (let i=0;i<rays;i++) {
      crest.turn(i*TAU/rays)
      crest.ornament(theme,.2,.66)
      floor.turn((i+.5)*TAU/rays)
      floor.blade(0,.06,.06,.52,.065,.08)
    }
  }
}

function echoes(pen:Pen,kind:MotifKind) {
  // Legendary casts summon a second, counter-rotating tier of gold guard swords.
  if (kind==='cast') {
    for (let i=0;i<6;i++) {
      pen.turn(i*TAU/6)
      pen.stroke(.08,.89,.81,.81,.023,.035)
      pen.sword(true)
    }
  } else {
    for (const side of [-1,1]) {
      pen.turn(side*(kind==='shot' ? .71 : 1.35))
      pen.sword(false)
    }
  }
}

export function makeMotif(theme:number,kind:MotifKind) {
  const floor = new Pen(), crest = new Pen(), gold = new Pen()
  if (kind==='cast') seal(floor,crest,theme)
  else cut(floor,crest,theme,kind)
  echoes(gold,kind)
  return {floor:Float32Array.from(floor.data),crest:Float32Array.from(crest.data),gold:Float32Array.from(gold.data)}
}
