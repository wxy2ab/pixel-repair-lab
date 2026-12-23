import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react'
import './map-scroll.css'

// The illumination is independent of selection and pointer capture. A passing cursor
// never changes the current mission, and the picture under each marker stays clickable.
export function MapScroll({ image, alt, sea, children }: {
  image: string; alt: string; sea: boolean; children: ReactNode
}) {
  const colour = useRef<HTMLImageElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const touch = useRef<{x:number; y:number; dragged:boolean} | null>(null)
  function hide() {
    window.clearTimeout(timer.current)
    colour.current?.removeAttribute('data-lit')
  }
  useEffect(() => {
    window.addEventListener('blur', hide)
    return () => { window.removeEventListener('blur', hide); window.clearTimeout(timer.current) }
  }, [])
  function light(x: number, y: number) {
    const img = colour.current
    if (!img) return
    window.clearTimeout(timer.current)
    const bounds = img.getBoundingClientRect()
    img.style.setProperty('--x', (x - bounds.left) + 'px')
    img.style.setProperty('--y', (y - bounds.top) + 'px')
    img.dataset.lit = 'true'
  }
  function reveal(ev: PointerEvent) {
    if (!ev.isPrimary) return
    const finger = touch.current
    if (finger && ev.pointerType === 'touch' && Math.hypot(ev.clientX - finger.x, ev.clientY - finger.y) > 9) {
      finger.dragged = true
    }
    light(ev.clientX, ev.clientY)
  }
  function release(ev: PointerEvent) {
    if (ev.pointerType === 'touch' && ev.isPrimary) {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(hide, 420)
    }
  }
  return <div className="atlas">
    <div className="continent" data-chart={sea ? 'islands' : 'mainland'}
      onPointerEnter={reveal} onPointerMove={reveal} onPointerUp={release}
      onPointerDown={e => {
        if (!e.isPrimary) return
        touch.current = e.pointerType === 'touch' ? {x:e.clientX, y:e.clientY, dragged:false} : null
        reveal(e)
      }}
      onClickCapture={e => {
        // A touch drag can finish over its starting pin and still dispatch a click.
        if (touch.current?.dragged && e.detail) e.stopPropagation()
      }}
      onPointerCancel={hide} onPointerLeave={e => { if (e.pointerType !== 'touch') hide() }}
      onFocus={e => {
        if (!e.target.matches(':focus-visible')) return
        const r = e.target.getBoundingClientRect()
        light(r.left + r.width/2, r.top + r.height/2)
      }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) hide() }}>
      <div className="vellum">
        <img className="map-ink" src={image} draggable={false} alt={alt}/>
        <img className="map-light" ref={colour} src={image} draggable={false} alt="" aria-hidden="true"/>
        <Marginalia sea={sea}/>
      </div>
      <div className="map-roll top" aria-hidden="true"/><div className="map-roll bottom" aria-hidden="true"/>
      {children}
    </div>
  </div>
}

// The chart and the route use one 3:2 coordinate system on every screen size.
function Marginalia({ sea }: { sea: boolean }) {
  return <svg viewBox="0 0 1500 1000" className="map-border" aria-hidden="true" fill="none" stroke="#633915">
    <g opacity=".74">
      <path d="M22 24H1478V976H22Z" strokeWidth="3"/>
      <path d="M30 33H1470V967H30Z" strokeWidth="1.6"/>
      <path d="M26 29H1474V971H26Z" strokeWidth="4" strokeDasharray="1 12"/>
      {['','translate(1500 0) scale(-1 1)','translate(0 1000) scale(1 -1)','translate(1500 1000) scale(-1 -1)'].map(t =>
        <g key={t} transform={t} strokeWidth="2.5">
          <path d="M22 88Q79 76 95 24M33 78Q65 64 84 35L33 33Z" fill="#c19151"/>
          <path d="M28 142Q54 101 42 98T29 115M147 29Q106 58 99 43T117 31"/>
          <path d="m33 33 31 10-22 20Z" fill="#683814"/>
          <path d="m44 43 11 3-8 7Z" fill="#f3d594" stroke="none"/>
        </g>)}
    </g>
    <g transform={sea ? 'translate(1365 130) scale(1.36)' : 'translate(84 901) scale(.92)'} opacity=".87">
      <circle r="54" fill="#e3bf7c" strokeWidth="2"/>
      <circle r="47" strokeWidth="8" strokeDasharray="1.5 4.65"/>
      <circle r="40" strokeWidth="2"/>
      {Array.from({length:8}, (_,i) => <g key={i} transform={'rotate('+ (i*45) +') scale(' + (i%2 ? '.59' : '1') +')'} strokeWidth="2">
        <path d="M0-68 12-11 0 0-12-11Z" fill="#fce4a9"/>
        <path d="M0-68V0L-12-11Z" fill="#603b21"/>
      </g>)}
      <circle r="11" fill="#eec97c" strokeWidth="3"/><circle r="5" fill="#653614"/>
      <path d="M-7-73v-18L7-73v-18" strokeWidth="3"/>
    </g>
  </svg>
}
