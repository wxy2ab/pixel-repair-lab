// Settings: what is heard, what is seen, what is told, and starting over.
import { useReducer, useState, useSyncExternalStore } from 'react'
import { gameSoundEnabled, subscribeChallengeSound, toggleChallengeSound } from '../../../challengeSound'
import { say } from '../desk'
import { Glyph } from '../glyphs'
import { QUALITIES } from '../quality'
import { readSave, writeSave } from '../save'
import { options, startOver } from '../store'
import { volumes } from '../tunes'
import type { Desk } from './App'
import { Full } from './Home'
import { Choice, Head, Switch } from './parts'

/** The published pages and the single file carry the licences of what they are built with. A page straight from the sources has none. */
const licences = () => document.getElementById('third-party-licenses')?.textContent?.trim()

export function Options({ desk }: { desk: Desk }) {
  const { locale, onLocale, go } = desk, s = say(locale), [, again] = useReducer((n: number) => n + 1, 0), all = options.read(), sound = useSyncExternalStore(subscribeChallengeSound, gameSoundEnabled, gameSoundEnabled), { quality } = readSave(), [sure, setSure] = useState(false), [word, setWord] = useState(''), [texts] = useState(licences)
  const set = (change: Partial<typeof all>) => { options.write(change); volumes(); again() }
  const slider = (label: string, value: number, turn: (value: number) => void) => <label className="fl-slide"><b>{label}</b><input type="range" min="0" max="100" value={Math.round(value * 100)} disabled={!sound} onChange={event => turn(Number(event.target.value) / 100)} /><output>{Math.round(value * 100)}</output></label>
  return <main className="interstellar fl-page fl-options" data-testid="interstellar-options"><Head title={s('设置', 'Settings')} back={{ label: s('首页', 'Title page'), go: () => go({ at: 'home' }) }} />
    <div className="fl-columns">
      <section><h2><Glyph name="pulsar" size={20} />{s('声音', 'Sound')}</h2>
        <Switch label={s('全部声音', 'All sound')} on={sound} onTurn={toggleChallengeSound} />
        {slider(s('音乐', 'Music'), all.music, music => set({ music }))}{slider(s('音效', 'Effects'), all.effects, effects => set({ effects }))}</section>
      <section><h2><Glyph name="eye" size={20} />{s('画面', 'Picture')}</h2>
        <Choice label={s('画质', 'Quality')} value={quality === undefined ? 'auto' : String(quality)} options={[{ id: 'auto', name: s('自动', 'Automatic') }, ...QUALITIES.map(({ name }, k) => ({ id: String(k), name: name[locale] }))]} tip={(quality === undefined ? '' : QUALITIES[quality].tip[locale] + s('。', '. ')) + s('太卡时会先降清晰度和光效，场上的兵一个也不会少', 'When it gets too slow, sharpness and light effects go first. Not one soldier is ever left out')} onChoose={id => { writeSave({ quality: id === 'auto' ? undefined : Number(id) }); again() }} />
        <Switch label={s('减少动态效果', 'Less motion')} tip={s('首页改成静止画面，镜头不晃', 'A still picture on the title page, and a camera that never shakes')} on={all.still} onTurn={still => set({ still })} />
        <div className="fl-row"><Full word label={s('全屏', 'Full screen')} /></div></section>
      <section><h2><Glyph name="book" size={20} />{s('剧情与文字', 'Story and words')}</h2>
        <Switch label={s('自动播放剧情', 'Play the story automatically')} tip={s('关掉以后，随时能到军团档案里看', 'When off, everything can still be seen in the archive')} on={all.scenes} onTurn={scenes => set({ scenes })} />
        <Switch label={s('战斗中的通讯', 'Radio during battles')} on={all.calls} onTurn={calls => set({ calls })} />
        <Choice label={s('语言', 'Language')} value={locale} options={[{ id: 'zh' as const, name: '中文' }, { id: 'en' as const, name: 'English' }]} onChoose={onLocale} /></section>
      <section><h2><Glyph name="wrecks" size={20} />{s('从头再来', 'Starting over')}</h2>
        <p className="df-note">{s('清掉星级、成就、战报和存着的战局，其他小游戏不受影响。清之前会自动留一份备份，能在「存档」里找回', 'Clears stars, honours, reports and stored battles. No other mini game is touched. A backup is kept first, and can be brought back under “Saves”')}</p>
        <div className="df-ways">{sure ? <><button type="button" className="df-plain fl-danger" onClick={() => { void startOver().then(done => { setSure(false); setWord(done ? s('已经清空。备份在「存档」页', 'Everything has been cleared. The backup is on the page “Saves”') : s('没能存下备份，所以什么都没清', 'The backup could not be stored, so nothing has been cleared')) }) }}>{s('确定清空', 'Yes, clear it all')}</button><button type="button" className="df-plain" onClick={() => setSure(false)}>{s('算了', 'Never mind')}</button></>
          : <button type="button" className="df-plain" onClick={() => setSure(true)}>{s('清空本游戏的进度', 'Clear the progress of this game')}</button>}</div>{word && <p className="fl-word" role="status">{word}</p>}</section>
      <section><h2><Glyph name="star" size={20} />{s('制作与授权', 'Credits and licences')}</h2>
        <p className="df-note">{s('兵种、建筑、战场、人物头像、音乐和音效都由这个游戏自己的代码做出来，没有用外来的图片和录音。画面由 Babylon.js 绘制，界面用 React。', 'Troops, buildings, battlefields, portraits, music and sounds are all made by the game’s own code, without pictures or recordings from elsewhere. Babylon.js draws the battles, React the pages.')}</p>
        {texts && <details className="fl-licences"><summary>{s('开源软件的授权全文', 'Licences of the open-source software')}</summary><pre tabIndex={0} lang="en">{texts}</pre></details>}</section>
    </div>
  </main>
}
