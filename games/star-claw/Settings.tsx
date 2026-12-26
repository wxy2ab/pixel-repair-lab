import { useRef, useState } from 'react'
import type { Locale } from '../../src/shared/types'
import { toggleChallengeSound } from '../../src/web/challengeSound'
import { GESTURES } from '../../src/web/minigames/star-claw/text'
import { tellHall } from './afterwards'
import { toggleFullscreen, useFull, useSound } from './Home'
import { reloadOptions, setOptions, useOptions, type Grade } from './options'
import { words, type PageProps } from './route'
import { exportAll, importAll, openParcel } from './store'
import { Ask, Button, Choice, Page, Panel, Slider, Switch } from './ui'

export function SettingsForm({ locale, inBattle }: { locale: Locale; inBattle?: boolean }) {
  const s = words(locale), o = useOptions(), sound = useSound(), full = useFull(), own = (change: Parameters<typeof setOptions>[0]) => setOptions({ ...change, grade: 'own' })
  return <div className="sl-form">
    <Panel title={s('画面', 'Picture')}>
      {document.fullscreenEnabled && <Switch label={s('全屏', 'Full screen')} on={full} onChange={toggleFullscreen} />}
      <Choice label={s('画质', 'Quality')} value={o.grade} onChange={(grade: Grade) => setOptions({ grade })} options={[['auto', s('自动', 'Auto')], ['low', s('低', 'Low')], ['medium', s('中', 'Medium')], ['high', s('高', 'High')], ['ultra', s('超高', 'Ultra')], ...o.grade === 'own' ? [['own', s('自定义', 'Custom')] as const] : []]}
        tip={o.grade === 'auto' ? s('帧率不够时自动降低画面精细度。兵力和战果不受影响。', 'Lowers the detail when frames run short. Troops and results stay the same.') : s('只影响画面，兵力和战果不变。', 'Only the picture changes, never troops or results.')} />
      <Slider label={s('分辨率', 'Resolution')} value={o.sharp} min={.4} onChange={sharp => own({ sharp })} />
      <Choice label={s('阴影', 'Shadows')} value={o.shadows} onChange={shadows => own({ shadows })} options={[[0, s('关', 'Off')], [1024, s('低', 'Low')], [2048, s('中', 'Medium')], [3072, s('高', 'High')]]} />
      <Slider label={s('光晕', 'Glow')} value={o.glow} max={1.5} onChange={glow => own({ glow })} />
      <Slider label={s('粒子数量', 'Particles')} value={o.dust} min={.1} max={1.5} onChange={dust => own({ dust })} />
      <Slider label={s('镜头震动', 'Camera shake')} value={o.shake} onChange={shake => own({ shake })} />
    </Panel>
    <Panel title={s('动态', 'Motion')}>
      <Switch label={s('减弱动态效果', 'Reduce motion')} tip={s('镜头平移更少，首页改用静止画面', 'Fewer camera moves, a still picture on the title')} on={o.calm} onChange={calm => setOptions({ calm })} />
      {!inBattle && <Switch label={s('首页背景战斗', 'Battle behind the title')} on={!o.still} onChange={on => setOptions({ still: !on })} />}
    </Panel>
    <Panel title={s('声音', 'Sound')}>
      <Switch label={s('开启声音', 'Sound on')} on={sound} onChange={toggleChallengeSound} />
      <Slider label={s('音量', 'Volume')} value={o.volume} onChange={volume => setOptions({ volume })} />
      {!inBattle && <Switch label={s('首页战斗声', 'Battle sounds on the title')} on={o.overture} onChange={overture => setOptions({ overture })} />}
    </Panel>
  </div>
}
const GO_BACK = [{ zh: '系统返回手势', en: 'Back, as your phone does it' }, { zh: '战斗中先暂停，其他页面退一步', en: 'pauses a battle, elsewhere goes one step back' }] as const
export default function Settings({ locale, back }: PageProps) {
  const s = words(locale)
  return <Page title={s('设置', 'Settings')} locale={locale} onBack={back}><SettingsForm locale={locale} />
    <div className="sl-form"><Panel title={s('语言', 'Language')}><Choice label={s('界面语言', 'Language')} value={locale} onChange={(locale: Locale) => setOptions({ locale })} options={[['zh', '中文'], ['en', 'English']]} /></Panel><Moving locale={locale} />
      <Panel title={s('手势', 'Gestures')} className="sl-fingers"><dl className="sl-gestures">{[...GESTURES, GO_BACK].map(([what, does]) => <div key={what.en}><dt>{what[locale]}</dt><dd>{does[locale]}</dd></div>)}</dl></Panel>
      <Panel title={s('按键', 'Keys')} className="sl-typing"><dl className="sl-keys">{[['Space', s('暂停', 'Pause')], ['B', s('建造', 'Build')], ['1–4', s('战术', 'Tactics')], ['Z', s('绝境反击', 'Last resort')], ['G', s('全部托管', 'Hand everything over')], ['F', s('倍速', 'Speed')], ['V', s('切换视角', 'Next view')], ['O', s('无人机', 'Drone')], ['Q / E', s('转动镜头', 'Turn the camera')], ['C', s('兵种图鉴', 'Guide')]].map(([key, what]) => <div key={key}><dt><kbd>{key}</kbd></dt><dd>{what}</dd></div>)}</dl></Panel></div></Page>
}
/** Progress on its way between the website and the offline edition. */
export function Moving({ locale, onDone }: { locale: Locale; onDone?: () => void }) {
  const s = words(locale), file = useRef<HTMLInputElement>(null), [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null), [parcel, setParcel] = useState<Awaited<ReturnType<typeof openParcel>> | null>(null)
  const give = async () => {
    try {
      const url = URL.createObjectURL(new Blob([await exportAll()], { type: 'text/plain' })), link = document.createElement('a'), day = new Date()
      link.href = url; link.download = `star-claw-${day.getFullYear()}${String(day.getMonth() + 1).padStart(2, '0')}${String(day.getDate()).padStart(2, '0')}.scl`; link.click()
      setTimeout(() => URL.revokeObjectURL(url), 4000); setNote({ text: s('存档文件已生成。', 'The save file is ready.') })
    } catch { setNote({ text: s('导出失败，请再试一次。', 'That did not work. Try again.'), bad: true }) }
  }
  const take = async (chosen?: File) => { if (!chosen) return; try { setParcel(await openParcel(await chosen.text())); setNote(null) } catch { setNote({ text: s('这份文件已损坏，或不是星爪军团的存档。现有进度没有改动。', 'This file is damaged or not a save of Star Claw Legion. Nothing was changed.'), bad: true }) } if (file.current) file.current.value = '' }
  const stars = parcel ? Object.values(parcel.shared.levels).reduce((sum, o) => sum + (o?.stars ?? 0), 0) : 0
  return <Panel title={s('搬运存档', 'Move your progress')}><p>{s('把进度带到离线版，或从离线版带回网站。导入时两边的成绩取较好的一份。', 'Takes your progress to the offline edition and back. When both have a result, the better one stays.')}</p>
    <p className="sl-ways"><Button onClick={() => { void give() }}>{s('导出全部进度', 'Export everything')}</Button><Button onClick={() => file.current?.click()}>{s('导入存档文件', 'Import a file')}</Button><input ref={file} type="file" accept=".scl,text/plain" hidden aria-label={s('选择存档文件', 'Choose a save file')} onChange={event => { void take(event.target.files?.[0]) }} /></p>
    {note && <p role="status" data-bad={note.bad || undefined}>{note.text}</p>}
    {parcel && <Ask title={s('导入这份存档？', 'Import this file?')} onClose={() => setParcel(null)}><p>{new Date(parcel.at).toLocaleString(locale === 'zh' ? 'zh-CN' : 'en-GB')} · {s(`${stars} 颗星，${parcel.battles?.length ?? 0} 个战局存档`, `${stars} stars, ${parcel.battles?.length ?? 0} saved battles`)}</p><p>{s('关卡成绩合并取优；同一格的战局存档、远征进度、观战联赛和设置会换成文件里的。', 'Results are merged, the better one wins. Saved battles in the same slot, the expedition, the league you are watching and the settings are replaced.')}</p>
      <p className="sl-ways"><Button kind="gold" onClick={() => { void importAll(parcel).then(() => { tellHall(); setParcel(null); reloadOptions(); setNote({ text: s('导入完成。', 'Imported.') }); onDone?.() }, () => { setParcel(null); setNote({ text: s('没有全部导入：设备空间不足。', 'Not everything fitted on this device.'), bad: true }) }) }}>{s('导入', 'Import')}</Button><Button onClick={() => setParcel(null)}>{s('取消', 'Cancel')}</Button></p></Ask>}
  </Panel>
}
