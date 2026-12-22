import { useEffect, useRef } from 'react'
import type { Locale } from '../../shared/types'
import './p0nic-game.css'

type P0nicWindow = Window & { stationSetLocale?: (locale: Locale) => void }

export default function P0nicGame({ locale }: { locale: Locale }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const syncLocale = () => (frame.current?.contentWindow as P0nicWindow | null)?.stationSetLocale?.(locale)
  useEffect(() => { syncLocale() }, [locale])
  const zh = locale === 'zh'
  return <div className="p0nic-game">
    <div className="p0nic-screen">
      <iframe ref={frame} onLoad={syncLocale} title={zh ? '公司修罗场生存' : 'P0NIC'}
        src={import.meta.env.BASE_URL + 'open-games/p0nic/index.html'} allow="fullscreen; gamepad" />
    </div>
    <p>{zh
      ? '使用 WASD 或摇杆移动，Shift 闪避，V 切换视角，Esc 暂停。触屏可使用游戏内按钮。游戏语言跟随维修站设置。'
      : 'Move with WASD or the stick, dodge with Shift, switch view with V and pause with Esc. Use the touch controls on a touchscreen. The game follows the station language.'}</p>
    <p>P0NIC · W-Mai · <a href="https://github.com/W-Mai/P0NIC" target="_blank" rel="noopener noreferrer">
      {zh ? '原作' : 'Original game'}</a> · <a href={import.meta.env.BASE_URL + 'licenses/p0nic/PROVENANCE.txt'} target="_blank" rel="noopener noreferrer">
      {zh ? '许可与来源' : 'Licenses and provenance'}</a></p>
  </div>
}
