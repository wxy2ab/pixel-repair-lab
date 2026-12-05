import { useState, type CSSProperties } from 'react'
import type { Locale } from '../shared/types'
import { stationVictoryDuration, type StationActivity, type StationCommand } from './station3d/types'
import { describeFlow } from './stationFlowCue'
import { tr } from './text'
import './action-robot.css'

const actions: Record<StationCommand, [symbol: string, zh: string, en: string]> = {
  shoot: ['✦', '发射脉冲', 'Firing a pulse'], guard: ['⬡', '展开防护', 'Guarding'],
  scan: ['◎', '扫描', 'Scanning'],
  read_map: ['▦', '看地图', 'Reading the map'],
  move: ['➜', '移动', 'Moving'],
  pick: ['+', '拾取', 'Picking up'],
  say: ['···', '说话', 'Speaking'],
  submit: ['↑', '交付', 'Handing in'],
  load: ['←', '读取内存', 'Reading memory'],
  store: ['→', '写入内存', 'Writing memory'],
  step: ['▶', '执行指令', 'Executing an instruction'],
  wait: ['◷', '等待', 'Waiting'],
}
const arrows: Record<string, string> = { up: '↑', down: '↓', left: '←', right: '→' }

function VictoryPose({ startedAt }: { startedAt: number }) {
  const [elapsed] = useState(() => Math.max(0, performance.now() - startedAt))
  if (elapsed >= stationVictoryDuration) return <i className="sprout-figure" />
  return <span className="robot-victory" data-robot-action="celebrate" aria-hidden="true"
    style={{ '--victory-duration': stationVictoryDuration + 'ms', '--victory-delay': -elapsed + 'ms' } as CSSProperties}>
    <i className="sprout-figure" />
    <svg className="robot-victory-sparks" viewBox="0 0 48 48" fill="none" shapeRendering="crispEdges">
      <path fill="#ffda86" d="M4 11h2v3h3v2H6v3H4v-3H1v-2h3zM38 1h2v2h2v2h-2v2h-2V5h-2V3h2z" />
      <path fill="#9cf9cf" d="M42 19h2v2h2v2h-2v2h-2v-2h-2v-2h2zM10 1h2v2h-2z" />
    </svg>
  </span>
}

export function ActionRobot({ activity, locale, idle = false, victoryAt }: {
  activity?: StationActivity; locale: Locale; idle?: boolean; victoryAt?: number
}) {
  const token = activity?.token
  const [frame, setFrame] = useState({ token, number: 0 })
  // Remount the moving parts only for a fresh frame. A second pick() has its own
  // gesture even if its arguments and the player's square stay the same.
  if (token !== frame.token) setFrame({ token, number: frame.number + 1 })
  const figure = victoryAt === undefined ? <i className="sprout-figure" data-idle={idle || undefined} />
    : <VictoryPose key={victoryAt} startedAt={victoryAt} />
  const cheer = victoryAt === undefined ? undefined : tr(locale, '通关欢呼', 'Cheering')
  if (!activity) return <span className="pixel-bot pixel-bot--sprout" aria-hidden={!cheer || undefined}
    role={cheer ? 'img' : undefined} aria-label={cheer}>{figure}</span>
  const { action, value, failed } = activity
  const direction = action === 'move' && typeof value === 'string' && Object.hasOwn(arrows, value) ? value : undefined
  let label: string
  let badge: string
  if (activity.flow) {
    const flow = describeFlow(activity.flow, locale)
    label = [flow.label, flow.code, flow.detail].join(' · ')
    badge = flow.symbol
  } else {
    const [symbol, zh, en] = actions[activity.action]
    const speech = action === 'say' && typeof value === 'string' ? ' · ' + value : ''
    label = tr(locale, zh, en) + (failed ? tr(locale, ' · 未完成', ' · Unsuccessful') : speech)
    badge = failed ? '!' : direction ? arrows[direction] : symbol
    if (!failed && activity.pickupKind === 'chest') { label = tr(locale, '打开宝箱', 'Open chest'); badge = '◇' }
    if (!failed && activity.pickupKind === 'key') { label += tr(locale, ' · 拿到钥匙', ' · Collected key'); badge = '⚿' }
  }
  return <span className="pixel-bot action-robot" data-robot-action={action} data-failed={failed || undefined}
    data-pickup={!failed ? activity.pickupKind : undefined}
    data-condition={activity.flow?.condition}
    data-direction={direction} role="img" aria-label={cheer ?? label} title={cheer ?? label}>
    <span key={frame.number} className="action-robot__pose" aria-hidden="true">
      <i className="action-robot__body">{figure}</i>
      <i className="action-robot__effect" />
      <b className="action-robot__badge">{badge}</b>
    </span>
  </span>
}
