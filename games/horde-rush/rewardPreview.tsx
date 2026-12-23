import { useEffect, useRef, useState, type CSSProperties } from 'react'
import * as THREE from 'three'
import { ModelLibrary, kitted, partsOf, type Shapes } from '../../src/web/minigames/horde-rush/models'
import shapes from '../../src/web/minigames/horde-rush/sculpts.generated.json'
import { stillMaterial } from '../../src/web/minigames/horde-rush/style'
import { Fx, SPOT, rgb } from '../../src/web/minigames/horde-rush/fx'
import { aura, dress, flourish } from '../../src/web/minigames/horde-rush/wardrobe'
import type { Reward } from './rewards'

export const paintVars = (item:Reward) => ({'--ink':item.dye,'--edge':item.trim,'--spark':item.light}) as CSSProperties

// Small heraldic badges for the grid. Only the inspected item needs a WebGL context.
export function Insignia({ item }: { item:Reward }) {
  const {slot,dye,trim,light} = item
  const orbit = slot === 'kill' || slot === 'aura'
  return <svg className="gift-icon" viewBox="0 0 88 86" aria-hidden="true" stroke="#10182c" strokeWidth="2.6" strokeLinejoin="round">
    <ellipse cx="44" cy="77" rx="32" ry="5" fill="#020919" opacity=".6" stroke="none"/>
    {slot === 'hero' ? <>
      <path fill={dye} d="M44 13 75 28 68 70 44 62 20 70 13 28Z"/>
      <path fill={trim} d="M44 13 31 32 14 26 7 42 19 54 28 50 31 67 44 73 57 67 60 50 69 54 81 42 74 26 57 32Z"/>
      <path fill={dye} d="M24 32 44 43 64 32 55 60 44 66 33 60Z"/>
      <path fill={trim} d="M26 33V17L44 8 62 17V33L44 43Z"/>
      <path fill={dye} d="M27 20 44 16 61 20 44 25Z"/>
      <path fill="#20324a" d="M30 26 44 31 58 26 54 35 44 39 34 35Z"/>
      <path fill={light} d="M44 40 51 50 44 60 37 50Z"/>
    </> : orbit ? <>
      <circle cx="44" cy="41" r="24" fill={dye} stroke={trim} strokeWidth="3"/>
      <path fill={light} d={slot==='aura' ? 'M44 20 50 36 64 41 50 47 44 62 38 47 24 41 38 36Z' : 'M52 16 26 45 41 45 35 65 63 36 48 36Z'}/>
      {Array.from({length:5+item.motif%5},(_,i)=><path key={i} transform={'rotate('+i*360/(5+item.motif%5)+' 44 41)'} d="M44 1 49 8 44 14 39 8Z" fill={i%2?trim:light}/>)}
    </> : <>
      <path fill={dye} d="M24 39 64 39 70 67 44 78 18 67Z"/>
      <path fill="#071221" opacity=".3" d="M44 44 64 39 70 67 44 78Z"/>
      <path fill={trim} d="M18 57 44 66 70 57 70 65 44 75 18 65Z"/>
      <path fill={trim} d="M12 32 44 25 76 32 76 42 44 51 12 42Z"/>
      <path fill={light} d="M44 42 50 51 44 58 38 51Z"/>
      {slot==='arrow' ? <><path fill={dye} d="M12 32 44 5 76 32 44 42Z"/><path fill={trim} d="M44 5 44 42 32 38Z"/></> :
        slot==='cannon' ? <><path fill={dye} d="M24 40V17L67 12 75 24 26 41Z"/><ellipse cx="71" cy="18" rx="8" ry="12" fill="#182135" stroke={trim} strokeWidth="4"/></> :
        slot==='bomb' ? <><path d="M43 14Q51 1 65 9" fill="none" stroke={light} strokeWidth="4"/><circle cx="44" cy="27" r="17" fill="#222839" stroke={trim} strokeWidth="4"/><path fill={light} d="M38 16 31 25 35 29 43 21Z"/></> :
        slot==='flame' ? <><path fill={dye} d="M44 44Q17 40 23 14L35 23 43 1 53 20 65 9Q72 41 44 44Z"/><path fill={light} d="M34 36 44 17 54 36 44 40Z"/></> :
        <>{slot==='holy' && <circle cx="44" cy="23" r="20" stroke={trim} fill="none" strokeWidth="4"/>}
          <path fill={light} d="M44 2 60 20 44 45 28 20Z"/><path fill={dye} d="M29 20 44 27 59 20 44 44Z"/>
          {slot==='magic' && <path fill={trim} d="M19 13 22 29 36 40 19 34ZM69 13 66 29 52 40 69 34Z"/>}</>}
    </>}
  </svg>
}

export function RewardPreview({ item }: { item: Reward }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [fallback, setFallback] = useState(false)
  useEffect(()=>{
    const screen = canvas.current!
    let renderer:THREE.WebGLRenderer
    try { renderer = new THREE.WebGLRenderer({canvas:screen, alpha:true, antialias:true}) }
    catch { setFallback(true); return }
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || !!screen.closest('.still')
    const scene = new THREE.Scene(), slot = item.slot, fx = new Fx()
    const lib = new ModelLibrary(dress(shapes as unknown as Shapes, {[slot]:item}))
    const material = stillMaterial({ value:new THREE.Color('#8c93ad') })
    const group = new THREE.Group()
    if (slot !== 'kill') {
      const kind = slot === 'aura' ? 'hero' : slot
      const joints = kind === 'hero' ? kitted(lib.joints('hero'),2) : kind === 'core' ? ['base','ring','crystal'] : (() => {
        const {base,head} = partsOf(kind,4,0,lib)
        return [...base, ...(head ?? [])]
      })()
      group.add(new THREE.Mesh(lib.still(kind,joints),material))
    }
    const sun = new THREE.DirectionalLight(0xfff1df,2.4)
    sun.position.set(-3,5,4)
    scene.add(group, sun, new THREE.HemisphereLight(0xe4f7ff,0xb89281,1.7), fx.group)
    const size = new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3())
    const radius = slot === 'kill' ? 1.46 : Math.max(slot === 'aura' ? 1.9 : 0, size.y*.63, Math.hypot(size.x,size.z)*.56)
    const camera = new THREE.OrthographicCamera(-radius,radius,radius,-radius,.1,100)
    const center = slot==='kill' ? 1 : size.y*.48
    camera.position.set(0,center+(slot==='aura'?9:4),10)
    camera.lookAt(0,center,0)
    renderer.setSize(480,480,false)
    let frame = 0, last = 0, next = 0, time = 0
    const draw = (now:number) => {
      if (!calm) frame = requestAnimationFrame(draw)
      if (last && now - last < 30) return
      const dt = last ? Math.min(.06, (now - last)/1000) : .12
      time += dt; last = now
      group.rotation.y = (slot==='hero'||slot==='aura' ? .48 : -.55) + time * .5
      fx.open()
      if (slot==='aura') {
        aura(fx,item,0,0,calm)
        fx.mark(SPOT,0,0,.93,rgb('#84eaff'),.75)
      }
      if (slot==='kill' && time >= next) { flourish(fx,item,0,0,0,false); next = time + .5 }
      fx.close(dt); renderer.render(scene,camera)
    }
    draw(performance.now())
    return () => {
      cancelAnimationFrame(frame)
      fx.dispose(); material.dispose(); lib.dispose(); renderer.dispose(); renderer.forceContextLoss()
    }
  }, [item])
  return <div className="gift-stage">{fallback ? <Insignia item={item}/> : <canvas ref={canvas} aria-hidden="true"/>}</div>
}
