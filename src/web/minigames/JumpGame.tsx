import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import type { Locale } from '../../shared/types'
import sprout from '../station3d/sprout-portrait.webp'
import { playGameSound } from '../challengeSound'
import { firstJumpPad, jumpRoute, jumpWindow, maxDistance, maxHoldMs, nextJumpPad, planJump, type JumpPoint } from './jumpRules'
import './jump.css'

type Phase = 'ready' | 'charging' | 'airborne' | 'won' | 'lost'
const bestKey = 'pixel-repair-lab:minigames:jump-best'
function initialRun(level?: number) {
  const route = level ? jumpRoute(level) : undefined
  return { route, landed: 0, pads: [firstJumpPad, route?.[1] ?? nextJumpPad(firstJumpPad)], position: { x: 0, y: 0 }, score: 0, phase: 'ready' as Phase,
    centers: 0, streak: 0, longest: 0, offsetMs: 0,
    started: 0, jump: undefined as ReturnType<typeof planJump> | undefined, last: undefined as 'center' | 'edge' | 'same' | 'cancel' | undefined }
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
  p.fillStyle = '#ffe6ae'
  p.beginPath(); p.arc(428, 41, 17, 0, Math.PI * 2); p.fill()
  for (let i = -1; i <= 12; i++) {
    const x = i * 47 - (camera.x * .24) % 47
    const roof = height - 14 - Math.abs(Math.sin(i * 11)) * 20
    p.fillStyle = '#1c3543'; p.fillRect(x, roof, 38, height - roof)
    p.fillStyle = '#ffd6839c'
    for (let j = 0; j < 4; j++) if ((i + j) % 3) p.fillRect(x + 5 + 8 * j, roof + 6, 4, 6)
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
  if (run.phase === 'charging') {
    const aim = planJump(run.position, run.pads.at(-2)!, run.pads.at(-1)!, now - run.started)
    const from = project(aim.start), to = project(aim.end)
    const color = aim.points === 2 ? '#ffd465' : aim.points ? '#87ffcd' : '#fff6e3'
    p.fillStyle = color
    for (let i = 1; i < 14; i++) {
      const f = i / 14
      const y = from.y + (to.y - from.y) * f - Math.sin(f * Math.PI) * (35 + aim.distance * .34)
      p.fillRect(from.x + (to.x - from.x) * f - 1.5, y - 1.5, 3, 3)
    }
    p.lineWidth = 3; p.strokeStyle = color
    p.beginPath(); p.ellipse(to.x, to.y, 14, 7, 0, 0, Math.PI * 2); p.stroke()
    p.fillStyle = '#142f42'; p.fillRect(to.x - 9, to.y - 4, 18, 8)
    p.fillStyle = color; p.fillRect(to.x - 7, to.y - 2, 14, 4)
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

export default function JumpGame({ locale, level, onComplete, nextHref }: { locale: Locale; level?: number; onComplete?: () => void; nextHref?: string }) {
  const t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const canvas=useRef<HTMLCanvasElement>(null), meter=useRef<HTMLProgressElement>(null)
  const [initial]=useState(() => initialRun(level)), live=useRef(initial)
  const [phase,setPhase]=useState<Phase>('ready'), [round,setRound]=useState(0)
  const recordKey = level ? bestKey + ':' + level : bestKey
  const [best,setBest]=useState(() => { try { return Math.max(0, Number(localStorage.getItem(recordKey)) || 0) } catch { return 0 } })
  const bestRef=useRef(best), held=useRef<number | 'keyboard' | null>(null)
  const touchStart = useRef(0)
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
    if (live.current.phase === 'charging') {
      live.current.last = 'cancel'
      changePhase('ready')
    }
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
        if (jump.landed==='miss') {
          changePhase('lost'); playGameSound('lose')
        }
        else {
          if (jump.landed==='next') {
            r.score+=jump.points
            r.landed = next.index
            r.last=jump.points===2?'center':'edge'
            if (jump.points === 2) { r.centers++; r.streak++; r.longest = Math.max(r.longest, r.streak) }
            else r.streak = 0
            const following = r.route ? r.route[next.index + 1] : nextJumpPad(next)
            if (following) r.pads=[...r.pads.slice(-2), following]
            if (r.score>bestRef.current) {
              bestRef.current=r.score; setBest(r.score)
              try { localStorage.setItem(recordKey, String(r.score)) } catch { /* Best score is available for this session. */ }
            }
            playGameSound(following ? jump.points === 2 ? 'park' : 'pick' : 'win')
          } else { r.last='same'; r.streak=0 }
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
    const target = r.pads.at(-1)!
    const gap = Math.hypot(target.x - r.position.x, target.y - r.position.y)
    r.offsetMs = Math.round(now - r.started - gap * maxHoldMs / maxDistance)
    r.jump=planJump(r.position,r.pads.at(-2)!,target,now-r.started)
    r.started=now; changePhase('airborne'); playGameSound('jump')
  }
  const controls = {
    onPointerDown(e: PointerEvent<HTMLButtonElement>) {
      if(!e.isPrimary || e.button!==0 || live.current.phase!=='ready') return
      touchStart.current = e.clientY
      e.currentTarget.setPointerCapture(e.pointerId); begin(e.pointerId)
    },
    onPointerMove(e: PointerEvent<HTMLButtonElement>) {
      if (held.current === e.pointerId && touchStart.current - e.clientY > 44) cancel()
    },
    onPointerUp(e: PointerEvent<HTMLButtonElement>) {
      if (held.current === e.pointerId && touchStart.current - e.clientY > 44) cancel()
      else release(e.pointerId)
    },
    onPointerCancel(e: PointerEvent<HTMLButtonElement>) { if(held.current===e.pointerId) cancel() },
    onLostPointerCapture(e: PointerEvent<HTMLButtonElement>) { if(held.current===e.pointerId) cancel() },
    onBlur() { if(held.current==='keyboard') cancel() },
    onKeyDown(e: KeyboardEvent<HTMLButtonElement>) {
      if (e.key === 'ArrowUp' && held.current === 'keyboard') { e.preventDefault(); cancel() }
      if(e.key===' ' || e.key==='Enter') { e.preventDefault(); if(!e.repeat) begin('keyboard') }
    },
    onKeyUp(e: KeyboardEvent<HTMLButtonElement>) { if(e.key===' ' || e.key==='Enter') { e.preventDefault(); release('keyboard') } },
  }
  const ended = phase === 'lost' || phase === 'won'
  const zone = !ended && jumpWindow(run.position, run.pads.at(-1)!)
  function band(start: number, end: number) {
    const percent = (distance: number) => Math.max(0, Math.min(100, distance / maxDistance * 100))
    return { left: percent(start) + '%', width: percent(end) - percent(start) + '%' }
  }
  const help=t('按住场地、按钮或空格蓄力。绿区松手可落地，金区正中得 2 分。上滑或按 ↑ 取消蓄力。', 'Hold the field, button or Space. Release in green to land or in gold for two points. Swipe up or press ↑ to cancel.')
  const offset = (Math.abs(run.offsetMs) / 1000).toFixed(2)
  return <div className="mini-jump" data-phase={phase}>
    <div className="jump-readout"><span>{t('得分','Score')} <b>{run.score}</b></span><span>{t('最高分','Best')} <b>{best}</b></span>
      {run.route && <span>{t('平台','Pads')} <b>{run.landed} / {run.route.length - 1}</b></span>}
      <span className="jump-streak" data-active={run.streak > 0 || undefined}>{t('连续正中','Center streak')} ×{run.streak}</span>
      {!ended && <button type="button" className="subtle-button" onClick={restart}>{t('重新开始','Restart')}</button>}</div>
    <button type="button" className="jump-field" disabled={ended} {...controls} onContextMenu={e=>e.preventDefault()} aria-label={t('跳跃场地，按住蓄力','Jump field, hold to charge')}>
      <canvas width={960} height={560} ref={canvas}/></button>
    {zone ? <div className="jump-dashboard"><button type="button" className="primary-button jump-charge" {...controls} aria-disabled={phase==='airborne'}>
      {phase==='charging'?t('松手起跳','Release to jump'):t('按住蓄力','Hold to charge')}</button>
      <div className="jump-gauge"><progress max={1} defaultValue={0} ref={meter} aria-label={t('蓄力','Charge')}/>
        <i style={band(zone.near, zone.far)} title={t('落地区','Landing zone')}/>
        <i style={band(zone.centerNear, zone.centerFar)} title={t('中心落点','Center landing')}/></div></div>
      : <div className="jump-result">
        <div><strong>{phase === 'won' ? run.centers === run.landed ? t('全程正中！', 'Perfect run!') : t('抵达终点！', 'Finish reached!')
          : t(`跨过 ${run.landed} 座平台`, `${run.landed} pads crossed`)}</strong>
          <span>{t(`正中 ${run.centers} 次 · 最长连中 ${run.longest} 次`, `Center hits ${run.centers} · Best streak ${run.longest}`)}</span></div>
        <button type="button" className="subtle-button" onClick={restart}>{t('重新开始','Restart')}</button>
        {phase === 'won' && <a className="primary-button" href={nextHref ?? '#minigames'}>{nextHref ? t('下一关','Next level') : t('返回小游戏','All mini games')}</a>}
      </div>}
    <p role="status" className="jump-status">{phase==='won'?t(`本关得分 ${run.score} / ${run.landed * 2}`,`Level score ${run.score} / ${run.landed * 2}`):phase==='lost'?
      run.offsetMs < 0 ? t(`没够到平台。这一跳再蓄 ${offset} 秒就能正中。`,`Short of the pad. Another ${offset} s would have hit the center.`)
        : t(`跳过头了。这一跳提前 ${offset} 秒松手就能正中。`,`Past the pad. Releasing ${offset} s earlier would have hit the center.`)
      :phase==='charging'?t('上滑或按 ↑ 可取消','Swipe up or press ↑ to cancel')
      :phase==='airborne'?''
      :run.last==='cancel'?t('已取消蓄力，仍在原平台。','Charge canceled. You stayed on the pad.')
      :run.last==='center'?t('正中平台，得 2 分！','Center landing, two points!'):run.last==='edge'?t('成功落地，得 1 分。','Landed, one point.'):run.last==='same'?t('还在原地，再多蓄一点力。','Still on the same pad. Hold a little longer.'):''}</p>
    {!ended && <p className="jump-help">{run.route && t(`跳过 ${run.route.length - 1} 座平台，抵达金色终点。 `, `Cross ${run.route.length - 1} pads to reach the gold finish. `)}{help}</p>}</div>
}
