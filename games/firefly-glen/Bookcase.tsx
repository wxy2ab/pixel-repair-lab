import { useState } from 'react'
import { CHAPTERS } from '../../src/web/minigames/firefly-glen/chapters'
import { tellEntry } from '../../src/web/minigames/firefly-glen/glen'
import { LAND_NAMES } from '../../src/web/minigames/firefly-glen/world'
import { STAGES } from '../../src/web/minigames/firefly-glen/works'
import { SEASONS, type Locale } from '../../src/web/minigames/firefly-glen/words'
import type { Finish } from '../../src/web/minigames/firefly-glen/save'
import { readKept, type Slot } from './archive'
import { memories } from './story'
import { Dusk } from './Dusk'
import { Sheet, year, yearTitle, ends } from './Shell'

export function Bookcase({ locale:l, story, recall, open, start, close, calm, finish }: {
  locale:Locale; story?:Slot; recall(y:number):void; open(slot:Slot):void; start(n:number,classic:boolean):void; close():void; calm:boolean; finish: Finish
}) {
  const zh = l==='zh', [y, flip] = useState(year(story?.g.chapter || 1))
  const [chosen, choose] = useState(story?.g.chapter || 1)
  const page = CHAPTERS[chosen-1], records = readKept().levels
  const notes = story ? memories(story.g).filter(m=>m.chapter && year(m.chapter)===y) : []
  const photo = story?.saves.readAlbum().find(p=>p.chapter===ends[y] && p.words?.key.startsWith('life:wind'))
  const last = notes.findLast(m=>m.chapter && (m.key.startsWith('life:wind')||m.key.startsWith('story:')))
  function turn(i:number) { flip(i);choose((ends[i-1]||0)+1) }
  const title = (i:number) => yearTitle(i,l)+' · '+(i ? LAND_NAMES[STAGES[i].land][l] : zh?'萤谷':'Firefly Glen')
  return <Sheet locale={l} title={zh?'故事绘本':'Storybook'} close={close} wide>
    <nav className="wind-tabs">{ends.map((n,i)=><button key={n} aria-pressed={i===y} onClick={()=>turn(i)}>{title(i)}</button>)}</nav>
    <div className="wind-book">
      <section key={y}>
        <div className="wind-land"><Dusk key={y} page={y} calm={calm} finish={finish} still={false} locale={l}/><small>{zh?'绘本插页':'Illustration'} · {title(y)}</small></div>
        <h3>{chosen}　{page.title[l]} · {SEASONS[page.season][l]}</h3>
        <p>{page.open[0][l]}</p>
        {last && <aside>{tellEntry(last,l)}</aside>}
        {!!notes.length && <button className="wind-recall" onClick={()=>recall(y)}>
          {photo && <img src={photo.src} width={88} alt={zh?'年末实拍':'Year-end photo'}/>}
          {zh?'翻看这一年的往事':'Read this year’s memories'} ›
        </button>}
      </section>
      <section>
        <div className="wind-chapters">{CHAPTERS.filter(c=>year(c.n)===y).map(c=><button key={c.n} aria-pressed={chosen===c.n}
          onClick={()=>choose(c.n)}><small>{String(c.n).padStart(2,'0')}</small>{c.title[l]}<em>{'★'.repeat(records[c.n]?.stars||0)}</em></button>)}</div>
        <p>{zh?'经典单章可自由重玩。新故事从所选章节开始，之前的往事留白。':'Replay any classic chapter. A new story leaves earlier pages blank.'}</p>
        {story && <button className="wind-main" onClick={()=>open(story)}>{zh?'续写第 '+story.g.chapter+' 章':'Resume chapter '+story.g.chapter}</button>}
        <div className="wind-actions"><button onClick={()=>start(chosen,false)}>{zh?'从本章另开故事':'New story here'}</button><button onClick={()=>start(chosen,true)}>{zh?'经典单章':'Classic chapter'}</button></div>
      </section>
    </div>
  </Sheet>
}
