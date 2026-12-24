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
  for (let y=0;y<size-42;y++) for (let x=0;x<size;x++) {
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
        // Alternating turquoise and sapphire pennants along the hem.
        const ray=v+.102*arc+.031*Math.cos(side*19)
        if(ray>.891) {
          red=.44
          green=.59+.18*arc
        }
        if(ray>.959)light*=.78
        const chevron=abs(v+.117*arc-.863)
        if (chevron<.012 || v>.959) light*=.61
        if (chevron>.016 && chevron<.035) light=1
        const mark=abs(side-.5)*.38+abs(v-.695)
        if (mark<.072) light=mark<.034 ? .98 : .56
        const dart=abs(v-.867+.117*arc)-.083
        if (dart>0 && dart<.014) light*=.69
        if(v>.821 && abs(arc-.649)<.046)light*=.81
      } else if (panel===1) {
        // Flame tongues near the trailing edge.
        const flame=sin(side*15+3*sin(v*9))*.11+v+.16*arc
        if (flame>.891) {
          light*=.81
          green=.31
          blue=.42
        } else if (flame>.852) light=1
        const tongue=abs(side-.5+.094*sin(13*v))
        if(v>.325 && v<.71 && tongue<(v-.325)*.32)light*=.68+.42*(v-.325)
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
    } else {
      // Staggered scale rows. Lower rims catch light and the joint beneath
      // each casts a shallow occlusion line. Avoid a seam along the spine.
      const row=(y-256)/9, a=u*12
      for (let k=Math.floor(row); k<=Math.floor(row)+1; k++) {
        const q=abs(a+.5*k-Math.round(a+.5*k))*2
        const seam=row-k+.53*q*q
        light*=1-.34*Math.max(0,1-abs(seam)*5.1)
          +.137*Math.max(0,1-abs(seam-.18)*8)-.124*Math.max(0,1-abs(seam+.17)*6.25)
      }
      light*=.975+.024*sin(36*row+a)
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
