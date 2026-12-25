import './embed.css'
import { useEffect, useRef } from 'react'
import type { Locale } from '../../../shared/types'

/** The gallery shows the game's own page in a frame, so that Babylon never gets into the bundle of the gallery. */
export default function Embed({ locale, level, nextHref, onComplete }: { locale: Locale; level?: number; nextHref?: string; onComplete?: () => void }) {
  const frame = useRef<HTMLIFrameElement>(null)
  useEffect(() => {
    const receive = ({ source, data }: MessageEvent) => {
      if (source !== frame.current?.contentWindow || data?.game !== 'interstellar-defense' || data.level !== (level ?? 0)) return
      if (data.type === 'won') onComplete?.()
      if (data.type === 'next') location.hash = nextHref ?? '#minigames'
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [onComplete, level, nextHref])
  return <iframe ref={frame} className="df-embed" title={locale === 'zh' ? '星际保卫战' : 'Interstellar Defense'} allow="fullscreen; autoplay" allowFullScreen
    src={`${import.meta.env.BASE_URL}games/interstellar-defense/index.html?embed=1&lang=${locale}&level=${level ?? 0}${nextHref ? '&next=1' : ''}`} />
}
