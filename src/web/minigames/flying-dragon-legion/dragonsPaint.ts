import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Scene } from '@babylonjs/core/scene'

// A single neutral atlas shared by every species. The albedo tint lives in
// the vertex colours so a palette or a crown never needs its own image.
const size = 512
let relief: Uint8Array | undefined
function paint() {
  const data = new Uint8Array(size*size*4).fill(255)
  const abs=Math.abs, sin=Math.sin
  for (let y=0;y<size-20;y++) for (let x=0;x<size;x++) {
    const at=(x+y*size)*4, u=(x+.5)/size
    let light=1,red=1,green=1,blue=1
    if (y<256) {
      // Each UV island extends from one wing finger to the next. Fine
      // offshoots run out from the tendons and fork towards the scallop.
      const panel=Math.floor(u*5), side=u*5-panel
      const v=(y+.5)/256, edge=Math.min(side,1-side), arc=sin(side*Math.PI)
      const vein=v-.372*edge-.06*sin(edge*11+v*3)
      const rib=abs(vein*6.6-Math.round(vein*6.6))
      const fork=abs((vein+.3*edge)*13.2-Math.round((vein+.3*edge)*13.2))
      light=.84+.143*arc+.04*sin(27*side+3*v)
      light-=Math.max(0,1-rib*19)*.34*(1-edge*1.65)
      light-=Math.max(0,1-fork*14)*.23*edge
      // Graduated shadows beside each supporting rib make the leading
      // tendons stand proud of the thin stretched membrane.
      light-=Math.max(0,1-edge*17)*(.08+.18*v)
      light+=Math.max(0,1-abs(edge-.087)*27)*.082
      // Secondary tendons sweep from the wrist towards the scalloped
      // edge. A pale thread runs beside each shadow, like a raised seam.
      const thread=edge-.119-.175*v*v-.019*sin(18*v)
      const split=edge-.134-.121*v-.181*abs(v-.563)
      light-=Math.max(0,1-abs(thread)*42)*(.166+.164*v)
      light+=Math.max(0,1-abs(thread-.027)*56)*.17
      light-=Math.max(0,1-abs(split)*52)*.137*v
      if (panel===0) {
        // Lightning splits at the wrist into silver-blue kites. The
        // broken return stroke is wider than a texel at the narrowest.
        const flash=edge<.246 ? .35*edge : .233+.989*(edge-.5)
        const band=v+flash
        if(band>.934) {
          red=.26
          green=.473+.168*arc
          light*=v>.967 ? .692 : .923
        } else if(band>.851) {
          light*=band>.884 && band<.917 ? .923 : .537
          red=.448
        }
        const kite=abs(side-.5)*.58+abs(v-.66)
        if (kite<.103) {
          light*=kite<.032 ? 1.36 : kite<.049 ? .845 : kite<.082 ? .374 : .692
          red=kite<.032 ? 1 : .287
        }
        const spine=abs(side-.5-.076*sin(13*v))
        if(v<.552 && spine<(v-.186)*.362) {
          light*=spine<.021 ? 1.154 : .699
          green=.878
        }
        if(v>.686 && v<.961 && abs(edge-.183-.541*(1-v))<.023) light*=.61
        // Narrow, branching highlights link the central kite to the two
        // trailing ribs, with a cool shadow immediately under each edge.
        const bolt=abs(edge-.165-.54*(v-.249)-.066*sin(v*23))
        if(v>.245 && v<.673 && edge<.43) {
          if(bolt<.017) { light=1.14;red=.91;green=1 }
          else if(bolt<.044) light*=.61
        }
        const arclet=abs(edge-.176)*.69+abs(v-.751)
        if(arclet<.041) {light*=arclet<.018 ? 1.3 : .51; red=.47}
      } else if (panel===1) {
        // Deep garnet scallops with forked, swept tongues of fire.
        const tongue=abs(side-.51+.113*sin(13*v)+.039*sin(v*22))
        const flame=v+.136*sin(15*side+2.9*sin(9*v))+.109*arc
        if (flame>.988 || v>.964) {
          light*=.566
          green=.199
          blue=.398
        } else if (flame>.859) {
          light*=.881
          green=.304
          blue=.316
        } else if (flame>.821) light=1.163
        const core=tongue-.247*(v-.234)
        if(core<0 && flame<.958) {
          const intensity=Math.min(1,-core*29)*Math.min(1,(.958-flame)*7)
          green*=1-intensity*.468
          blue*=1-intensity*.19
          light+=intensity*.074
        }
        const sparks=abs(edge-.263+.06*sin(21*v))+.54*abs(v-.552)
        if(sparks<.05)light*=sparks<.031 ? .52 : .77
        const flare=abs(core-.021-.015*sin(42*v))
        if(v>.278 && flame<.926 && flare<.043) {
          const heat=(1-flare/.043)*Math.min(1,(v-.278)*7)
          green+=heat*(1-green)
          blue*=1-.53*heat
          light+=.27*heat
        }
      } else if (panel===2) {
        // Crystalline lattice under the frost dragon's pinions.
        const facet=abs((side*2.5+v*4)%1-.5)+abs(v*4%1-.5)
        light*=facet>.57 ? .78 : facet<.42 ? .95 : 1.14
      } else if (panel===3) {
        const ripple=abs(v-.86+.22*arc)
        if (ripple>.04 && ripple<.12) light*=.49
        else if (ripple<.021) light=1
      } else {
        light*=.89+.11*sin(21*side-2*sin(v*16))
      }
      light+=(sin(x*7.31+y*4.81)+sin(82*side+v*7))*.019
    } else if(y<466) {
      // Staggered scale rows. Lower rims catch light and the joint beneath
      // each casts a shallow occlusion line. Avoid a seam along the spine.
      const row=(y-256)/9, a=u*12
      for (let k=Math.floor(row); k<=Math.floor(row)+1; k++) {
        const q=abs(a+.5*k-Math.round(a+.5*k))*2
        const seam=row-k+.462*q*q
        const raise=Math.max(0,1-abs(seam-.227)*3.28)
        light*=1-.313*Math.max(0,1-abs(seam)*5.1)
          +.164*raise*(1-q*q)-.132*Math.max(0,1-abs(seam+.17)*6.25)
      }
      light*=.975+.024*sin(36*row+a)
    } else if(y>=468) {
      // Softer facial scales, fading before the end of the snout.
      const row=(y-468)/6, a=u*15, fade=Math.min(1,(492-y)/9)
      for(let k=Math.floor(row);k<=Math.floor(row)+1;k++) {
        const x=abs(a+.5*k-Math.round(a+.5*k))*2
        const seam=row-k+.37*x*x
        light-=.231*Math.max(0,1-abs(seam)*4.46)*fade
        light+=.094*Math.max(0,1-abs(seam-.243)*4.9)*fade
      }
    }
    const channel=Math.min(255,Math.round(255*light))
    data[at]=channel*red
    data[at+1]=channel*green
    data[at+2]=channel*blue
  }
  return data
}

export function dragonAtlas(scene: Scene) {
  const mip=!scene.getEngine().isWebGPU
  const map=RawTexture.CreateRGBATexture(relief ??= paint(),size,size,scene,mip,false,
    mip ? Texture.TRILINEAR_SAMPLINGMODE : Texture.BILINEAR_SAMPLINGMODE)
  map.wrapU=map.wrapV=Texture.CLAMP_ADDRESSMODE
  map.name='Legion • dragon scales and membranes'
  return map
}

// A second UV set samples two bilinear ramps. The horizontal coordinate
// polishes metal inlays, the vertical coordinate lights the elemental
// veins. These tiny textures are shared by all seven single-pass skins.
export function enamel(scene:Scene) {
  const ramp=(name:string,data:number[])=>{
    const tex=RawTexture.CreateRGBATexture(Uint8Array.from(data),2,2,scene,false,false,Texture.BILINEAR_SAMPLINGMODE)
    tex.name=name
    tex.wrapU=tex.wrapV=Texture.CLAMP_ADDRESSMODE
    tex.gammaSpace=false
    tex.coordinatesIndex=1
    return tex
  }
  return {
    metal:ramp('Legion • alloy',[255,255,0,255, 255,125,205,255, 255,255,0,255, 255,125,205,255]),
    glow:ramp('Legion • veins',[0,0,0,255, 0,0,0,255, 255,255,255,255, 255,255,255,255]),
  }
}
