import './embed.css'
import { useEffect, useRef } from 'react'
import type { Locale } from '../../../shared/types'

/** The gallery shows the game's own page in a frame, so that Babylon never gets into the bundle of the gallery. */
export default function Embed({ locale, level, nextHref, onComplete }: { locale: Locale; level?: number; nextHref?: string; onComplete?: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    const receive = ({ source, data }: MessageEvent) => {
      if (source !== frame.current?.contentWindow || data?.game !== 'kingdom-guardian' || data.level !== (level ?? 0)) return
      if (data.type === 'won') onComplete?.()
      if (data.type === 'next') location.hash = nextHref ?? '#minigames'
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [onComplete, level, nextHref])
  return <iframe ref={frame} className="kg-embed" title={locale === 'zh' ? '王国守护' : 'Kingdom Guardian'} allow="fullscreen; autoplay" allowFullScreen
    src={`${import.meta.env.BASE_URL}games/kingdom-guardian/index.html?embed=1&lang=${locale}&level=${level ?? 0}${nextHref ? '&next=1' : ''}`} />
}
