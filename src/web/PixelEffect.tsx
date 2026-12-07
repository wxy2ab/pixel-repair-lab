import { useEffect, useState, type CSSProperties } from 'react'
import { pixelEffectFrames, pixelEffectSprites, pixelMotionReduced, type PixelEffectName } from './pixelEffectSprites'
import './pixel-effect.css'

type Props = {
  effect: PixelEffectName
  size?: number | string
  startedAt?: number
  style?: CSSProperties
}

/** An event timestamp lets another view pick up the same burst without replaying it. */
export function PixelEffect(props: Props) {
  return <PlayingEffect key={props.effect + (props.startedAt ?? '')} {...props} />
}

function PlayingEffect({ effect, size = 48, startedAt, style }: Props) {
  const { url, duration } = pixelEffectSprites[effect]
  const [elapsed] = useState(() => startedAt === undefined ? 0 : Math.max(0, performance.now() - startedAt))
  const [visible, setVisible] = useState(() => elapsed < duration && !pixelMotionReduced())
  useEffect(() => {
    if (!visible) return
    const timeout = window.setTimeout(() => setVisible(false), duration - elapsed)
    return () => window.clearTimeout(timeout)
  }, [duration, elapsed, visible])
  if (!visible) return null
  return <span aria-hidden="true" className="pixel-effect" data-pixel-effect={effect} style={{
    ...style, width: size, backgroundImage: `url("${url}")`,
    backgroundSize: `${pixelEffectFrames * 100}% 100%`,
    animationDuration: `${duration}ms`, animationDelay: `${-elapsed}ms`,
    animationTimingFunction: `steps(${pixelEffectFrames}, jump-none)`,
  }} />
}
