import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Locale } from '../../shared/types'
import sprout from '../station3d/sprout-portrait.webp'
import { playGameSound } from '../challengeSound'
import { firstJumpPad, jumpRoute, maxDistance, maxHoldMs, nextJumpPad, planJump, type JumpPoint } from './jumpRules'
import './jump.css'

type Phase = 'ready' | 'charging' | 'airborne' | 'won' | 'lost'
const bestKey = 'pixel-repair-lab:minigames:jump-best'
function initialRun(level?: number) {
  const route = level ? jumpRoute(level) : undefined
  return { route, landed: 0, pads: [firstJumpPad, route?.[1] ?? nextJumpPad(firstJumpPad)], position: { x: 0, y: 0 }, score: 0, phase: 'ready' as Phase,
    started: 0, jump: undefined as ReturnType<typeof planJump> | undefined, last: undefined as 'center' | 'edge' | 'same' | undefined }
}
type Run = ReturnType<typeof initialRun>
const screenX = (point: JumpPoint) => (point.x - point.y) * .95
const screenY = (point: JumpPoint) => -(point.x + point.y) * .46
const padColors = [
  ['#a6edd9','#367b79','#28565b'], ['#ffd48b','#b27c4e','#6e594d'], ['#a4cef9','#587fba','#42557e'], ['#ccb7ed','#8675b6','#5c5178'],
]
function paintScene(p: CanvasRenderingContext2D, run: Run, now: number, camera: JumpPoint, robot: HTMLImageElement) {
  const width = 480, height = 280
  p.setTransform(p.canvas.width / width, 0, 0, p.canvas.height / height, 0, 0)
  p.clearRect(0, 0, width, height)
  const sky = p.createLinearGradient(0,0,0,height)
  sky.addColorStop(0,'#182b48'); sky.addColorStop(1,'#37666a')
  p.fillStyle = sky; p.fillRect(0,0,width,height)
  for (let i = 0; i < 28; i++) {
    const x = (i * 113 + 490 - camera.x * .06) % 490, y = (i * 53 - camera.y * .035) % 150
    p.fillStyle = i % 4 === 0 ? '#ffe5a3aa' : '#99c4d67a'; p.fillRect((x+490)%490,y,2,2)
  }
  for (let i = -1; i <= 10; i++) {
    const x = i*62 - ((camera.x*.13)%62), h = 19+Math.abs(Math.sin(i*6.8+3))*34
    p.fillStyle = '#294856'; p.fillRect(x, height-h, 42, h)
    p.fillStyle = '#447079'; p.fillRect(x+5, height-h+6, 4, 4)
  }
  const project = (point: JumpPoint) => ({ x: width/2+screenX(point)-camera.x, y: height*.58+screenY(point)-camera.y })
  function polygon(color: string, coords: number[][]) {
    p.fillStyle=color; p.beginPath(); p.moveTo(coords[0][0],coords[0][1])
    for (const [x,y] of coords.slice(1)) p.lineTo(x,y)
    p.closePath(); p.fill()
  }
  for (const pad of [...run.pads].reverse()) {
    const { x,y } = project(pad), w=pad.radius*1.9, h=pad.radius*.92
    const finish = pad === run.route?.at(-1)
    const [top, left, right] = finish ? ['#ffe36b', '#b67939', '#886045'] : padColors[pad.index%padColors.length]
    polygon(left, [[x-w,y],[x,y+h],[x,y+h+20],[x-w,y+20]])
    polygon(right, [[x,y+h],[x+w,y],[x+w,y+20],[x,y+h+20]])
    polygon(top, [[x-w,y],[x,y-h],[x+w,y],[x,y+h]])
    polygon('#ffffff45', [[x-w*.72,y],[x,y-h*.72],[x+w*.72,y],[x,y+h*.72]])
    polygon(top, [[x-w*.62,y],[x,y-h*.62],[x+w*.62,y],[x,y+h*.62]])
    if (pad === run.pads.at(-1)) polygon('#fff1c6', [[x-8,y],[x,y-4],[x+8,y],[x,y+4]])
    if (finish) {
      p.fillStyle = '#f8f2d1'; p.fillRect(x + w * .45, y - 32, 2, 26)
      polygon('#ff895c', [[x+w*.45,y-32],[x+w*.45+13,y-28],[x+w*.45,y-23]])
    }
  }
  const jump = run.jump
  const progress = run.phase === 'airborne' && jump ? Math.min(1,(now-run.started)/jump.duration) : 0
  const position = run.phase === 'airborne' && jump ? {
    x: jump.start.x+(jump.end.x-jump.start.x)*progress, y: jump.start.y+(jump.end.y-jump.start.y)*progress,
  } : run.position
  const at = project(position)
  const arc = jump ? Math.sin(progress*Math.PI) * (35+jump.distance*.34) : 0
  const compression = run.phase === 'charging' ? Math.min(1,(now-run.started)/maxHoldMs)*.25 : 0
  p.fillStyle = '#0e283c65'; p.beginPath(); p.ellipse(at.x,at.y+1,13-arc*.053,4,0,0,Math.PI*2); p.fill()
  if (run.phase !== 'lost') {
    const w=44*(1+compression*.4), h=47*(1-compression)
    if (robot.complete && robot.naturalWidth) p.drawImage(robot,at.x-w/2,at.y-h-arc,w,h)
    else { p.fillStyle='#c6f9d0'; p.fillRect(at.x-9,at.y-22-arc,18,22) }
  } else {
    p.strokeStyle='#f6c179'; p.lineWidth=2; p.beginPath(); p.ellipse(at.x,at.y+12,15,5,0,0,Math.PI*2); p.stroke()
  }
}

export default function JumpGame({ locale, level, onComplete }: { locale: Locale; level?: number; onComplete?: () => void }) {
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const canvas=useRef<HTMLCanvasElement>(null), meter=useRef<HTMLProgressElement>(null)
  const [initial]=useState(() => initialRun(level)), live=useRef(initial)
  const [phase,setPhase]=useState<Phase>('ready'), [round,setRound]=useState(0)
  const recordKey = level ? bestKey + ':' + level : bestKey
  const [best,setBest]=useState(() => { try { return Math.max(0, Number(localStorage.getItem(recordKey)) || 0) } catch { return 0 } })
  const bestRef=useRef(best), held=useRef<number | 'keyboard' | null>(null)
  const camera=useRef({x:screenX(initial.pads[1])/2, y:screenY(initial.pads[1])/2})
  const [robot]=useState(() => { const image = new Image(); image.src=sprout; return image })
  const run=live.current
  function changePhase(value: Phase) { live.current.phase=value; setPhase(value) }
  function restart() {
    held.current=null; live.current=initialRun(level)
    camera.current={x:screenX(live.current.pads[1])/2, y:screenY(live.current.pads[1])/2}
    changePhase('ready'); setRound(n=>n+1)
  }
  function cancel() {
    held.current=null
    if (live.current.phase === 'charging') changePhase('ready')
  }
  useEffect(() => {
    const hide = () => { if (document.hidden) cancel() }
    window.addEventListener('blur', cancel); document.addEventListener('visibilitychange', hide)
    return () => { window.removeEventListener('blur', cancel); document.removeEventListener('visibilitychange', hide) }
  }, [])
  useEffect(() => {
    let frame=0
    const p=canvas.current?.getContext('2d')
    if (!p) return
    const paint=(now:number) => {
      const r=live.current, active=r.pads.at(-2)!, next=r.pads.at(-1)!
      const x=(screenX(active)+screenX(next))/2, y=(screenY(active)+screenY(next))/2
      const c=camera.current; c.x+=(x-c.x)*.14; c.y+=(y-c.y)*.14
      if (meter.current) meter.current.value = r.phase==='charging' ? Math.min(1,(now-r.started)/maxHoldMs) : 0
      const jump=r.jump
      if (r.phase==='airborne' && jump && now >= r.started+jump.duration) {
        r.position=jump.end
        if (jump.landed==='miss') { changePhase('lost'); playGameSound('lose') }
        else {
          if (jump.landed==='next') {
            r.score+=jump.points
            r.landed = next.index
            r.last=jump.points===2?'center':'edge'
            const following = r.route ? r.route[next.index + 1] : nextJumpPad(next)
            if (following) r.pads=[...r.pads.slice(-2), following]
            if (r.score>bestRef.current) {
              bestRef.current=r.score; setBest(r.score)
              try { localStorage.setItem(recordKey, String(r.score)) } catch { /* Best score is available for this session. */ }
            }
            playGameSound(following ? 'pick' : 'win')
          } else r.last='same'
          if (r.route && r.landed === r.route.length - 1) {
            changePhase('won')
            onComplete?.()
          } else changePhase('ready')
        }
        r.jump=undefined
      }
      paintScene(p,r,now,c,robot)
      if (r.phase==='charging' || r.phase==='airborne' || Math.abs(x-c.x)+Math.abs(y-c.y)>.3)
        frame=requestAnimationFrame(paint)
    }
    const redraw = () => { cancelAnimationFrame(frame); frame=requestAnimationFrame(paint) }
    redraw(); robot.addEventListener('load',redraw)
    return () => { cancelAnimationFrame(frame); robot.removeEventListener('load',redraw) }
  }, [robot,phase,round,recordKey,onComplete])
  function begin(id: number | 'keyboard') {
    if(live.current.phase!=='ready') return
    held.current=id; live.current.started=performance.now(); changePhase('charging')
  }
  function release(id: number | 'keyboard') {
    const r=live.current
    if(held.current!==id || r.phase!=='charging') return
    held.current=null
    const now=performance.now()
    r.jump=planJump(r.position,r.pads.at(-2)!,r.pads.at(-1)!,now-r.started)
    r.started=now; changePhase('airborne')
  }
  const controls = {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if(!e.isPrimary || e.button!==0 || live.current.phase!=='ready') return
      e.currentTarget.setPointerCapture(e.pointerId); begin(e.pointerId)
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) { release(e.pointerId) },
    onPointerCancel(e: PointerEvent<HTMLButtonElement>) { if(held.current===e.pointerId) cancel() },
    onLostPointerCapture(e: PointerEvent<HTMLButtonElement>) { if(held.current===e.pointerId) cancel() },
    onBlur() { if(held.current==='keyboard') cancel() },
    onKeyDown(e: KeyboardEvent<HTMLButtonElement>) { if(e.key===' ' || e.key==='Enter') { e.preventDefault(); if(!e.repeat) begin('keyboard') } },
    onKeyUp(e: KeyboardEvent<HTMLButtonElement>) { if(e.key===' ' || e.key==='Enter') { e.preventDefault(); release('keyboard') } },
  }
  const target=run.pads.at(-1)!
  const gap=Math.hypot(target.x-run.position.x,target.y-run.position.y)
  const help=t('按住场地或下方按钮蓄力，松开起跳。也可以聚焦按钮后按住空格。落在平台中心得 2 分。', 'Hold the field or the button to charge and release to jump. You can also hold Space on the focused button. Land in the center for two points.')
  return <div className="mini-jump" data-phase={phase}>
    <div className="jump-readout"><span>{t('得分','Score')} <b>{run.score}</b></span><span>{t('最高分','Best')} <b>{best}</b></span>
      {run.route && <span>{t('平台','Pads')} <b>{run.landed} / {run.route.length - 1}</b></span>}
      <button type="button" className="subtle-button" onClick={restart}>{t('重新开始','Restart')}</button></div>
    <button type="button" className="jump-field" {...controls} onContextMenu={e=>e.preventDefault()} aria-label={t('跳跃场地，按住蓄力','Jump field, hold to charge')}>
      <canvas width={960} height={560} ref={canvas}/></button>
    <div className="jump-dashboard"><button type="button" className="primary-button jump-charge" {...controls} aria-disabled={phase==='airborne'||phase==='lost'||phase==='won'}>
      {phase==='charging'?t('松手起跳','Release to jump'):t('按住蓄力','Hold to charge')}</button>
      <div className="jump-gauge"><progress max={1} defaultValue={0} ref={meter} aria-label={t('蓄力','Charge')}/>
        <i style={{left:Math.min(100, gap/maxDistance*100)+'%'}} title={t('中心落点','Center landing')}/></div></div>
    <p role="status" className="jump-status">{phase==='won'?t('抵达终点！','Finish reached!'):phase==='lost'?t('没踩稳，重新开始再试一次。','Missed the platform. Restart to try again.')
      :run.last==='center'?t('正中平台，得 2 分！','Center landing, two points!'):run.last==='edge'?t('成功落地，得 1 分。','Landed, one point.'):run.last==='same'?t('还在原地，再多蓄一点力。','Still on the same pad. Hold a little longer.'):''}</p>
    <p className="jump-help">{run.route && t(`跳过 ${run.route.length - 1} 座平台，抵达金色终点。 `, `Cross ${run.route.length - 1} pads to reach the gold finish. `)}{help}</p></div>
}
