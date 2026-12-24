import { useEffect, useRef } from 'react'

// The triple talon also appears on the blue cavalry's standards.
export function Crest() {
  return <svg className="dl-crest" viewBox="0 0 196 100" fill="none" aria-hidden>
    <defs><linearGradient id="bronze" x2="0" y2="1">
      <stop stopColor="#fff1c4"/><stop offset=".44" stopColor="#eeb85a"/><stop offset=".65" stopColor="#b67026"/><stop offset="1" stopColor="#fff0ac"/>
    </linearGradient></defs>
    {[0,1].map(i=><g key={i} transform={i?'translate(196 0) scale(-1 1)':''} fill="url(#bronze)">
      <path d="M77 26Q43 27 2 10L16 26 62 37 21 31 39 44 65 48 43 49 57 58 77 61Z"/>
      <path d="M59 21 42 10 75 20 70 8 91 22Z"/>
    </g>)}
    <path d="M98 7L136 24 131 57Q128 74 98 94 68 74 65 57L60 24Z" fill="#0e2034" stroke="url(#bronze)" strokeWidth="4"/>
    <path d="M98 15 129 28 125 55Q123 72 98 86 73 72 71 55L67 28Z" stroke="#cd9952" fill="#173b61"/>
    <path d="M92 30Q80 48 78 61L79 42ZM108 21Q91 51 90 75L88 53Q90 35 108 21ZM119 30Q115 50 101 69L105 49Z" fill="url(#bronze)"/>
    <path d="M98 0 103 8 98 16 93 8Z" fill="#fff2ba"/>
  </svg>
}

/** Layers drawn in the same coordinates as the 16:9 painting. No image deformation. */
export function Sky() {
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const canvas=ref.current!, c=canvas.getContext('2d')!
    let frame=0,last=0
    const draw=(now:number)=>{
      frame=requestAnimationFrame(draw)
      if (now-last<40 || document.hidden) return
      last=now
      const t=now/1000
      c.clearRect(0,0,1600,900)
      for(let i=0;i<96;i++){
        const k=(i*.237+t*(.09+.04*(i%4)))%1, x=(i*499-k*130+1600)%1600, y=901-(120+i%8*66)*k
        c.fillStyle='rgba(255,185,79,'+(.6*Math.sin(Math.PI*k))+')'
        c.fillRect(x+8*Math.sin(i+t),y,1+i%3,2+i%3)
      }
      for(let i=0;i<4;i++){
        const q=(t*.18+i*.307)%1
        if(q>.48) continue
        const p=q/.48, x=1450+36*i-450*p, y=340+7*i-255*p+459*p*p
        const stroke=c.createLinearGradient(x,y,x+50,y-(2*p-0.55)*50)
        stroke.addColorStop(0,'#fff9cc');stroke.addColorStop(.3,'#ef8026');stroke.addColorStop(1,'#ac300000')
        c.beginPath();c.moveTo(x,y);c.lineTo(x+52,y-(2*p-.55)*50);c.lineWidth=3;c.strokeStyle=stroke;c.stroke()
        if(p<.1||p>.92){
          const g=c.createRadialGradient(x,y,0,x,y,42)
          g.addColorStop(0,'#fff8ab');g.addColorStop(1,'#ef561500');c.fillStyle=g;c.fillRect(x-42,y-42,84,84)
        }
      }
      // Distant pennants over the advancing cavalry and the citadel.
      for (let i=0;i<8;i++){
        const blue=i<5, x=blue?1080+(i*59+t*14)%215:1452+(i-5)*45, y=blue?574-i%3*5+Math.sin(i+t*7):157+i%3*20
        c.fillStyle='#39271c'; c.fillRect(x,y,1.6,blue?26:46)
        c.fillStyle=blue?'#173779':'#aa2815'
        const d=blue?-1:1, a=Math.sin(i+t*4)*4
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+d*11,y+a,x+d*27,y-a);c.lineTo(x+d*20,y+4-a);c.lineTo(x+d*27,y+9-a)
        c.quadraticCurveTo(x+d*11,y+9+a,x,y+9);c.fill()
      }
      for(let i=0;i<3;i++){
        const x=(t*62+i*117)%2070-140, y=112+i*42+Math.sin(t*.8+i)*19
        const w=Math.sin(t*4+i)*23
        c.save();c.translate(x,y);c.scale(.63+i*.12,.63+i*.12)
        c.beginPath();c.moveTo(-45,7);c.quadraticCurveTo(-30,-3,-10,1);c.lineTo(-28,w);c.lineTo(3,w*.73);c.lineTo(8,0)
        c.lineTo(21,-5);c.lineTo(27,-1);c.lineTo(12,2);c.lineTo(7,6);c.lineTo(-12,-w);c.lineTo(-34,-w*1.35);c.lineTo(-10,5)
        c.quadraticCurveTo(-24,2,-45,7);c.fillStyle='#172638ce';c.fill();c.restore()
      }
    }
    frame=requestAnimationFrame(draw)
    return ()=>cancelAnimationFrame(frame)
  },[])
  return <canvas ref={ref} width={1600} height={900} aria-hidden/>
}
