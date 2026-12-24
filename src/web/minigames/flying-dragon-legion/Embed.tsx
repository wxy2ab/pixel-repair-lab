import './embed.css'
import { useEffect, useRef } from 'react'
import type { Locale } from '../../../shared/types'

/** Both entry points load the same self-contained game, so Babylon stays out of the gallery bundle. */
export default function Embed({locale,level,nextHref,onComplete}:{locale:Locale;level?:number;nextHref?:string;onComplete?:()=>void}) {
  const ref=useRef<HTMLIFrameElement>(null)
  useEffect(()=>{
    const receive=(e:MessageEvent)=>{
      if(e.source!==ref.current?.contentWindow || e.data?.game!=='flying-dragon-legion') return
      if(e.data.type==='stage' && Number.isInteger(e.data.scenario) && e.data.scenario>0 && e.data.scenario<=75)location.hash='#minigames/flying-dragon-legion/'+e.data.scenario
      if(e.data.level!==(level??0))return
      if(e.data.type==='won') onComplete?.()
      if(e.data.type==='next' && nextHref) location.hash=nextHref
    }
    window.addEventListener('message',receive)
    return ()=>window.removeEventListener('message',receive)
  },[onComplete,level,nextHref])
  return <iframe className="fdl-embed" ref={ref} title={locale==='zh'?'飞龙军团':'Flying Dragon Legion'} allow="fullscreen" allowFullScreen
    src={import.meta.env.BASE_URL+'games/flying-dragon-legion/index.html?embed=1&lang='+locale+'&level='+(level??0)}
    />
}
