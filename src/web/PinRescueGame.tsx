import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react'
import type { Locale } from '../shared/types'
import { openVault, pinMaterial, pinPosition, pullPin, stepVault, vaultHz, type PinId, type PinRescueLevel, type Vault } from '../shared/pinRescue'
import type { ChallengeRunHandlers, ChallengeScore } from './challengeScore'
import { createPinEffects, drawPinBursts, drawPinTrails, pinColors, vaultLight, type PinEffects } from './pinRescueFx'
import { createPinRescueVfx } from './pinRescueVfx'
import './pin-rescue.css'

const artFiles = import.meta.glob<string>('./pin-rescue-art/*.webp', { eager: true, query: '?url', import: 'default' })
type Art = Map<string, HTMLImageElement>
const names = { water: { zh: '清泉', en: 'Water' }, lava: { zh: '熔岩', en: 'Lava' }, gold: { zh: '金币', en: 'Gold' } }
const tint = { water: '#9befff', lava: '#ffb379', gold: '#ffe89c' }
function drawVault(canvas: HTMLCanvasElement, vault: Vault, art: Art, locale: Locale, effects?: PinEffects) {
  const p = canvas.getContext('2d')
  if (!p) return
  p.setTransform(2, 0, 0, 2, 0, 0)
  const sprite = (name: string, x: number, y: number, w: number, h: number) => {
    const image = art.get(name)
    if (image?.naturalWidth) p.drawImage(image, x, y, w, h)
  }
  p.fillStyle = '#68604e'; p.fillRect(0, 0, 360, 420)
  for (let y = 0; y < 420; y += 90) for (let x = 0; x < 360; x += 90) sprite('wall', x, y, 91, 91)
  const shade = p.createLinearGradient(0, 0, 0, 420)
  shade.addColorStop(0, '#1525249c'); shade.addColorStop(.65, '#182126aa'); shade.addColorStop(1, '#15202bf0')
  p.fillStyle = shade; p.fillRect(0, 0, 360, 420)
  for (const kind of ['water', 'lava', 'gold'] as const) {
    const { x, y } = pinPosition(kind, vault.config.mirrored)
    p.beginPath(); p.moveTo(x, y - 46); p.lineTo(x, 274); p.quadraticCurveTo(x, 314, 180, 344)
    p.lineTo(180, 365); p.lineCap = 'round'; p.lineJoin = 'round'
    p.strokeStyle = '#a1825e'; p.lineWidth = 66; p.stroke()
    p.strokeStyle = '#34393c'; p.lineWidth = 60; p.stroke()
    p.strokeStyle = '#263138'; p.lineWidth = 46; p.stroke()
    sprite('chamber', x - 55, y - 100, 110, 108)
    p.font = '700 13px system-ui, sans-serif'; p.textAlign = 'center'
    p.lineWidth = 3; p.strokeStyle = '#273239'
    p.strokeText(names[kind][locale], x, y - 65)
    p.fillStyle = tint[kind]; p.fillText(names[kind][locale], x, y - 65)
  }
  const cool = vault.cooled === vault.config.lava
  vaultLight(p, 180, 367, 61, cool ? '#38fbb7' : '#ff5414', .36)
  p.fillStyle = cool ? '#73d5b4' : '#fd8a4b'; p.fillRect(139, 364, 82, 6)
  p.fillStyle = '#443e36'; p.fillRect(139, 370, 82, 5)
  for (const kind of ['water', 'lava', 'gold'] as const) {
    let x = 0, y = 0, count = 0
    for (const d of vault.drops) if (d.kind === kind && !d.done) {
      x += d.x; y += d.y; count++
    }
    if (count) vaultLight(p, x / count, y / count, 48, pinColors[kind], .38)
  }
  if (effects) drawPinTrails(p, effects)
  for (const d of vault.drops) if (!d.done) {
    const size = d.kind === 'gold' ? 19 : 16
    sprite(d.kind, d.x - size / 2, d.y - size / 2, size, size)
  }
  sprite(vault.status === 'won' ? 'rescued' : vault.status === 'burned' ? 'worried' : 'miner', 221, 346, 62, 69)
  if (vault.delivered) sprite('gold', 156, 364, 48, 39)
  if (effects) drawPinBursts(p, effects, art.get('pin'))
  p.fillStyle = '#f6edcb'; p.font = '700 12px system-ui, sans-serif'; p.textAlign = 'center'
  p.fillText(cool ? (locale === 'zh' ? '收集口已冷却' : 'Collector ready') : (locale === 'zh' ? '收集口灼热' : 'Collector hot'), 172, 410)
}

type Phase = 'ready' | 'playing' | 'paused' | 'ended'
export default function PinRescueGame({ level, locale, onComplete, onMistake, challenge }: {
  level: PinRescueLevel; locale: Locale; onComplete: () => void; onMistake?: () => void; challenge?: ChallengeRunHandlers
}) {
  const config = level.pinRescue, t = (zh: string, en: string) => locale === 'zh' ? zh : en
  const [vault, setVault] = useState(() => openVault(config))
  const [phase, setPhase] = useState<Phase>('ready')
  const [, refresh] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null), art = useRef<Art>(new Map())
  const overlay = useRef<HTMLCanvasElement>(null)
  const effects = useRef<PinEffects>(undefined)
  const particles = useRef<ReturnType<typeof createPinRescueVfx>>(undefined)
  const paint = useEffectEvent(() => { if (canvas.current) drawVault(canvas.current, vault, art.current, locale, effects.current) })
  useLayoutEffect(() => () => {
    particles.current?.dispose()
    particles.current = undefined
  }, [])
  useLayoutEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    function reset() {
      effects.current = motion.matches ? undefined : createPinEffects(vault)
      if (effects.current && overlay.current && !particles.current) {
        try { particles.current = createPinRescueVfx(overlay.current) } catch { /* Keep the Canvas effects. */ }
      }
      particles.current?.clear()
      paint()
    }
    reset()
    motion.addEventListener('change', reset)
    return () => motion.removeEventListener('change', reset)
  }, [vault])
  useEffect(() => {
    const images = art.current
    for (const [file, url] of Object.entries(artFiles)) {
      const image = new Image()
      images.set(file.split('/').at(-1)!.split('.')[0], image)
      image.onload = () => paint()
      image.src = url
    }
    return () => { for (const image of images.values()) image.onload = null; images.clear() }
  }, [])
  useLayoutEffect(() => { paint() }, [locale, vault, phase, vault.pulled.length])
  function start() {
    setVault(openVault(config)); setPhase('playing'); challenge?.onStart()
  }
  const finish = useEffectEvent(() => {
    setPhase('ended')
    const won = vault.status === 'won'
    const score: ChallengeScore = { kind: 'pin-rescue', seconds: Math.ceil(vault.tick / vaultHz), passed: Number(won), total: 1 }
    if (won) { onComplete(); challenge?.onWin(score, start) }
    else {
      onMistake?.()
      challenge?.onFailure(score, { issue: { location: level.title, gaps: [vault.status === 'burned'
        ? { zh: '金币到达前熔岩尚未冷却。', en: 'Hot lava remained when the gold arrived.' }
        : { zh: '时间用尽时还有金币待送达。', en: 'Gold remained undelivered when time ran out.' }] } })
    }
  })
  useEffect(() => {
    if (phase !== 'playing' && (phase !== 'ended' || !effects.current)) return
    let frame = 0, last = performance.now(), pending = 0
    function advance(now: number) {
      pending += Math.min(250, now - last); last = now
      const oldTime = Math.floor(vault.tick / vaultHz), oldCooled = vault.cooled, oldGold = vault.delivered
      const fx = effects.current, gpu = particles.current
      let changed = false, active = false, render = false
      while (pending >= 1000 / vaultHz) {
        if (phase === 'playing') stepVault(vault, fx?.contact)
        active = fx?.advance(phase === 'playing', gpu?.emit) ?? false
        if (gpu?.advance()) { render = true; active = true }
        changed = true
        pending -= 1000 / vaultHz
        if (phase === 'playing' && vault.status !== 'playing') break
      }
      if (changed) paint()
      if (render) gpu?.paint()
      if (phase === 'ended' && changed && !active) return
      if (phase === 'playing' && vault.status !== 'playing') { finish(); return }
      if (oldTime !== Math.floor(vault.tick / vaultHz) || oldCooled !== vault.cooled || oldGold !== vault.delivered) refresh(n => n + 1)
      frame = requestAnimationFrame(advance)
    }
    function hide() { if (document.hidden && phase === 'playing') setPhase('paused') }
    frame = requestAnimationFrame(advance)
    document.addEventListener('visibilitychange', hide)
    return () => { cancelAnimationFrame(frame); document.removeEventListener('visibilitychange', hide) }
  }, [phase, vault])
  function pull(id: PinId) {
    if (phase !== 'playing' || !pullPin(vault, id)) return
    effects.current?.pull(id)
    refresh(n => n + 1)
  }
  const help = phase === 'ready' ? t('先开清泉和熔岩针。等收集口转绿，再放金币。', 'Release water and lava. Drop the gold when the collector turns green.')
    : phase === 'paused' ? t('已暂停', 'Paused') : vault.status === 'won' ? t('金币全部送达！', 'All gold delivered!')
    : vault.status === 'burned' ? t('金币熔毁了。等熔岩冷却后再放金。', 'The gold melted. Cool the lava before releasing gold.')
    : vault.status === 'timeout' ? t('时间用尽，金币未全部送达。', 'Time ran out before all the gold arrived.')
    : vault.cooled === config.lava ? t('收集口已冷却，可以放金。', 'The collector is cool. Release the gold.') : t('冷却熔岩中，留意每道闸下的液流。', 'Cool the lava. Watch the flow below each pin.')
  return <section className="pin-vault" data-testid="pin-rescue" data-phase={phase} data-status={vault.status}>
    <div className="pin-vault-stats"><span>{t('冷却', 'Cooled')} <b>{vault.cooled}/{config.lava}</b></span>
      <span>{t('金币', 'Gold')} <b>{vault.delivered}/{config.gold}</b></span>
      <span>{t('倒计时', 'Time left')} <b>{Math.max(0, config.seconds - Math.floor(vault.tick / vaultHz))}s</b></span></div>
    <div className="pin-vault-board" role="group" tabIndex={-1} aria-label={t('金库拉针', 'Vault pins')}>
      <canvas ref={canvas} width={720} height={840} aria-hidden="true" />
      <canvas ref={overlay} className="pin-vault-fx" width={720} height={840} aria-hidden="true" />
      {config.pins.map(id => {
        const { x, y } = pinPosition(id, config.mirrored), material = names[pinMaterial(id)][locale]
        const label = locale === 'zh' ? '拔' + material + (id.endsWith('-stop') ? '下闸' : '仓针') : 'Pull ' + material.toLowerCase() + (id.endsWith('-stop') ? ' lower pin' : ' chamber pin')
        return <button key={id} data-pin={id} type="button" aria-label={label} title={label} hidden={vault.pulled.includes(id)}
          disabled={phase !== 'playing'} onClick={() => pull(id)} style={{ left: x / 360 * 100 + '%', top: y / 420 * 100 + '%' }} />
      })}
    </div>
    <p className="pin-vault-status" role="status">{help}</p>
    <div className="pin-vault-controls">
      {phase === 'playing' ? <button className="subtle-button" onClick={() => setPhase('paused')}>{t('暂停', 'Pause')}</button>
        : phase === 'paused' ? <button className="primary-button" onClick={() => setPhase('playing')}>{t('继续', 'Resume')}</button>
        : <button className="primary-button" onClick={start}>{phase === 'ready' ? t('开始挑战', 'Start challenge') : t('再试一次', 'Try again')}</button>}
      {(phase === 'paused' || phase === 'playing') && <button className="subtle-button" onClick={start}>{t('重新开始', 'Restart')}</button>}
    </div>
  </section>
}
