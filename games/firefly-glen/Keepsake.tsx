import { useEffect, useState } from 'react'
import { DAY, seasonOf, tellEntry } from '../../src/web/minigames/firefly-glen/glen'
import { LAND_NAMES, TREE, TOWER, LANDMARKS, SQUARE } from '../../src/web/minigames/firefly-glen/world'
import { CHART, cornerById } from '../../src/web/minigames/firefly-glen/cornerStories'
import { SEASONS, type Locale } from '../../src/web/minigames/firefly-glen/words'
import { Icon } from '../../src/web/minigames/firefly-glen/icons'
import type { WindowTools } from '../../src/web/minigames/firefly-glen/notebook'
import type { Photo } from '../../src/web/minigames/firefly-glen/save'
import { dateOf, captionOf, postcard, download } from '../../src/web/minigames/firefly-glen/postcard'
import { Annals } from '../../src/web/minigames/firefly-glen/AnnalsView'
import type { Slot } from './archive'
import { memories, personId, personName, resident } from './story'
import { groups, notebook, stamps, stampColours } from './stamps'
import { Sheet, label, year, yearTitle, ends } from './Shell'

type W = {tools:WindowTools; menu():void}
export function Watch({tools:w,menu}:W) {
  const {desk,stage}=w, {g,locale:l}=desk, zh=l==='zh'
  const [clear,hide] = useState(false), [tour,travel] = useState(false)
  const spots = notebook(g).views
  useEffect(()=>{
    if(!stage || !tour) return
    const start = stage.viewpoint(), places = [TREE,LANDMARKS.bench,SQUARE,...(g.tower.length?[TOWER]:[])].filter(p=>p!==LANDMARKS.bench || g.marks.includes('bench'))
    let index=0
    const visit=()=>{
      const p=places[index++]
      if(!p) { travel(false);return }
      if(p===TREE) stage.admire()
      else stage.look(p,{d:22,tilt:26})
    }
    visit()
    const tick=window.setInterval(visit,6700)
    return ()=>{clearInterval(tick);if (document.querySelector('.wind-watch') && !document.querySelector('.fg-visit')) stage.returnTo(start)}
  },[tour,stage])
  useEffect(()=>{
    if(!clear) return
    function restore(e:Event){e.stopPropagation();e.preventDefault();hide(false)}
    document.addEventListener('keydown',restore,true);document.addEventListener('pointerdown',restore,true)
    return ()=>{document.removeEventListener('keydown',restore,true);document.removeEventListener('pointerdown',restore,true)}
  },[clear])
  if(!stage) return null
  return <div className="wind-watch" data-clear={clear}>
    <button onClick={menu}>{zh?'回忆与机位':'Views'}</button>
    <button onClick={()=>{w.hold();spots.push({eye:stage.viewpoint(),land:stage.land,season:seasonOf(g),name:LAND_NAMES[stage.land][l]+' '+(spots.length+1)}); w.save();w.handleEvents()}}>{zh?'收藏机位':'Pin view'} · {spots.length}</button>
    <button onClick={()=>{w.hold();travel(!tour)}}>{tour?zh?'结束导览':'End tour':zh?'短途导览':'Short tour'}</button>
    <button disabled={tour} onClick={()=>{w.hold();w.pause(false);stage.watchTide()}}>{zh?'潮汐之心':'Heart of the Tide'}</button>
    {stage.lands.includes('wish') && <button disabled={tour} onClick={()=>{w.hold();w.pause(false);stage.watchPond()}}>{zh?'夏日荷塘':'Summer pond'}</button>}
    <button onClick={()=>hide(true)}>{zh?'隐藏界面':'Hide UI'}</button>
  </div>
}

type Props = {locale:Locale;slot?:Slot;tools:WindowTools|null;period:number;close():void;enter(s:Slot,visit?:(w:WindowTools)=>void):void}
export function Keepsake(props:Props) {
  const {locale:l,slot,close}=props
  return <Sheet locale={l} title={l==='zh'?'回忆册':'Memories'} close={close} wide>
    {slot ? <Pages {...props} slot={slot}/> : <p>{l==='zh'?'等风筝飞起来，就有第一件值得记下的小事了。':'Your first kite will give you something to remember.'}</p>}
  </Sheet>
}
function Pages({locale:l,slot,tools:w,close,enter,period:initialYear}:Props & {slot:Slot}) {
  const g=slot.g,b=notebook(g),zh=l==='zh', t=(a:string,c:string)=>zh?a:c
  const [tab,go]=useState(w?.watch?3:0), [who,pick]=useState(''), [filter,land]=useState(''), [group,choose]=useState(0), [note,write]=useState(''), [remove,confirm]=useState(-1)
  const photos=slot.saves.readAlbum().filter(p=>(!filter || p.land===filter)&&(!who || p.person===who)).slice().reverse()
  const [focus,select]=useState(0), current=photos[focus]??photos[0]
  const [other,compare]=useState<number>()
  const [rev,render]=useState(0)
  const people=[...new Set([...b.favourites,...memories(g).flatMap(m=>m.people),...g.folk.map(f=>personId(g,f)),...g.gone.map(f=>personId(g,f))])]
  const names = new Map(people.map(id=>[id,personName(g,id,l)]))
  const nameOf = (id:string) => {
    const name = names.get(id)
    if(!name) return t('未署名','Unsigned')
    const first = +id.split(':')[0]
    return people.some(s=>s!==id && names.get(s)===name) ? name+' · '+(first?label(first,l):t('无尽','Endless')) : name
  }
  const title=slot.name||t('萤谷小镇','Firefly Glen')
  function save(){slot.saves.keepValley(g);render(rev+1)}
  function leave(fn:(w: WindowTools)=>void){if(w){close();fn(w)}else enter(slot,fn)}
  const pen=stampColours.includes(b.stamp||'')?b.stamp! : stampColours[0]
  const take=(p:Photo)=>{if(w) w.recall(p,title,note,pen); else void postcard(p,p.src,l,title,note,pen).then(data=>download(data,'firefly-glen-'+p.id+'.jpg'))}
  const [period, periodOf] = useState(initialYear)
  const all = memories(g,who||undefined).slice().reverse()
  const lines = period === -1 ? all : all.filter(m=>m.chapter ? year(m.chapter) === period : period === 6)
  const when = (m:{day:number;chapter:number;season:number}) => [m.chapter?label(m.chapter,l):t('无尽','Endless'),SEASONS[m.season]?.[l],t('第 '+m.day+' 天','Day '+m.day)].join(' · ')
  const clear = () => {select(0); compare(undefined)}
  const trip=(eye:NonNullable<Photo['eye']>)=>leave(q=>{if(q.watch)q.hold(); q.desk.open(null);q.stage?.returnTo(eye)})
  const openBook=(id:'album'|'story')=>leave(q=>{if(q.watch) q.startWatch(false); q.desk.book(id)})
  function viewDate(chapter:number,day:number) {
    const index=slot.saves.readAlbum().slice().reverse().findIndex(p=>p.chapter===chapter&&p.day===day)
    return index<0 ? null : <button onClick={()=>{land('');pick('');select(index);compare(undefined);go(2)}}>{t('当日照片','That day')} ›</button>
  }
  function findPerson(id:string) {pick(id);go(1)}
  const rings = lines.filter(m=>m.key.startsWith('life:ring'))
  return <>
    <small>{title}　·　{t('回看时，小镇的钟停着。','The town clock is paused while you look back.')}</small>
    <nav className="wind-tabs">{(zh?['往事','人物','照片','机位','纪念']:['Stories','People','Photos','Views','Stamps']).map((s,i)=><button key={s} aria-pressed={tab===i} onClick={()=>go(i)}>{s}{i===4?' · '+Object.keys(b.stamps).length+'/'+stamps.length:''}</button>)}</nav>
    <div className="wind-pages">
      {!w && <button className="wind-main" onClick={()=>enter(slot)}>{t('回到今天的小镇','Return to town')}</button>}
      {tab<=2 && <div className="wind-actions">
        <select aria-label={t('按人查看','Person')} value={who} onChange={e=>{pick(e.target.value);clear()}}><option value="">{t('所有人','Everybody')}</option>
          {people.map(id=><option key={id} value={id}>{b.favourites.includes(id)?'★ ':''}{nameOf(id)}</option>)}</select>
        {tab===0 && <select value={period} aria-label={t('按年份查看','Year')} onChange={e=>periodOf(Number(e.target.value))}>
          <option value={-1}>{t('全部年份','All years')}</option>
          {ends.map((end,i)=>all.some(m=>m.chapter&&year(m.chapter)===i) && <option key={end} value={i}>{yearTitle(i,l)}</option>)}
          {all.some(m=>!m.chapter) && <option value={6}>{t('无尽小镇','Endless town')}</option>}
        </select>}
        {tab===0 && <button onClick={()=>openBook('story')}>{t('今日镇志','Chronicle')}</button>}
        {tab===2 && <select aria-label={t('按地点查看','Place')} value={filter} onChange={e=>{land(e.target.value);clear()}}><option value="">{t('所有地点','Everywhere')}</option>
          {Object.entries(LAND_NAMES).map(([id,v])=><option key={id} value={id}>{v[l]}</option>)}</select>}
        {tab===2 && <button onClick={()=>openBook('album')}>{t('神明回放与相册','Spirit replays & album')}</button>}
      </div>}
      {tab===0 && <>
        {!!rings.length && <details open={w?.card?.kind==='tree'}><summary>{t('树上的年轮','Tree rings')} · {g.rings}</summary>{rings.map((m,i)=><article key={i}>
          <small>{when(m)}</small><p>{tellEntry(m,l)}</p>
          {viewDate(m.chapter,m.day)}
          <button onClick={()=>leave(q=>{q.desk.open(null);q.stage?.admire()})}>{t('回到大树','Visit the tree')}</button>
        </article>)}</details>}
        {!!g.tower.length && !who && <details open={w?.card?.id==='tower'}><summary>{t('岁月塔的刻字','Carvings')} · {g.tower.length}</summary>{g.tower.map((c,i)=>{
          const day=Math.floor(c.note.t / DAY)-Math.floor(g.t0 / DAY)+1
          const same=lines.find(m=>m.key===c.note.key && m.day===day && m.chapter===g.chapter && m.who.join()===c.note.who.join())
          return <article key={i}><b>{i+1}　{SEASONS[c.s][l]}</b> {tellEntry(c.note,l)}
            {same?.people.map(id=><button key={id} onClick={()=>findPerson(id)}>{nameOf(id)} ›</button>)}
            {viewDate(g.chapter,day)}
            <button onClick={()=>leave(q=>{q.desk.open(null);q.stage?.behold('tower')})}>{t('回到塔下','Visit the tower')}</button>
          </article>
        })}</details>}
        {lines.length===0 && <p>{t('这里还没有留下往事。','No memories here yet.')}</p>}
        {lines.map((m,i)=><article key={i}>
          <small>{when(m)}</small><p>{tellEntry(m,l)}</p>
          {m.people.map(id=><button key={id} onClick={()=>{pick(id);go(1)}}>{nameOf(id)} ›</button>)}
          {m.key.startsWith('wish:kite') && m.chapter===1 && <button onClick={()=>leave(q=>{if(q.watch)q.hold(); q.desk.open(null);q.stage?.look({x:-20.6,z:-2.2},{d:19,tilt:28})})}>{t('回到西坡草地','Return to the meadow')} ›</button>}
          {m.key.startsWith('story:') && g.marks.some(id=>m.key.split(':')[1]===id) && <button onClick={()=>leave(q=>{if(q.watch)q.startWatch(false);q.desk.open({kind:'mark',id:m.key.split(':')[1]});q.desk.focusCorner?.(LANDMARKS[m.key.split(':')[1] as keyof typeof LANDMARKS])})}>{t('去旧址','Return to the spot')} ›</button>}
          {((m.key.startsWith('corner:') && cornerById.has(m.key.split(':')[1])) || (m.key.startsWith('dream:starmap:') && g.corners?.chart)) &&
            <button onClick={()=>leave(q=>{
              const id=m.key.startsWith('corner:')?m.key.split(':')[1]:'chart'
              if(q.watch)q.startWatch(false)
              q.desk.open({kind:'corner',id})
              q.desk.focusCorner?.(id==='chart'?CHART:cornerById.get(id)!)
            })}>{t('去街角','Visit corner')} ›</button>}
          {viewDate(m.chapter,m.day)}
        </article>)}
      </>}
      {tab===1 && (who?[who]:people).map(id=>{
        const f=resident(g,id), star=b.favourites.includes(id)
        return <article key={id}><b>{nameOf(id)}</b>
          <button aria-pressed={star} onClick={()=>{b.favourites=star?b.favourites.filter(v=>v!==id):[id,...b.favourites];save()}}>{star?'★':'☆'} {t('关注','Favourite')}</button>
          {f?<><button onClick={()=>leave(q=>{if(q.watch)q.startWatch(false); q.desk.read(f.id)})}>{t('人物志','Life story')}</button>
          <button onClick={()=>leave(q=>{if(q.watch)q.hold();q.desk.follow(f.id)})}>{t('跟随','Follow')}</button></>:<small>{t('此刻不在镇上','Away from town')}</small>}
          <button onClick={()=>{pick(id);periodOf(-1);go(0)}}>{t('往事','Memories')} ›</button></article>
      })}
      {tab===2 && <>
        {current ? <><div className="wind-photos">{[current,...(other!==undefined&&photos[other]?[photos[other]]:[])].map((p,i)=><figure key={i}>
          <img src={p.src} alt={captionOf(p,l)}/><figcaption>{p.chapter?label(p.chapter,l)+' · ':''}{dateOf(p,l)}</figcaption>
          {p.eye && <button onClick={()=>trip(p.eye!)}>{t('回到同一地点','Visit this spot')}</button>}</figure>)}</div>
          <p>{captionOf(current,l)}</p>
          <div className="wind-actions"><input type="text" maxLength={64} placeholder={t('写一句题记','Short inscription')} value={note} onChange={e=>write(e.target.value)}/>
          <button className="wind-main" onClick={()=>take(current)}>{t('导出明信片','Save postcard')}</button></div>
          <div className="wind-strip">{photos.map((p,i)=><span key={p.id}><button aria-pressed={p===current} onClick={()=>{select(i);compare(undefined)}}><img src={p.src} alt={dateOf(p,l)}/></button>
            {current!==p && <button onClick={()=>compare(other===i?undefined:i)}>{t('对照','Compare')}</button>}</span>)}</div></>:<p>{t('按 P 或进入静静看，拍下喜欢的瞬间。','Press P or use Watch to take a picture.')}</p>}
        {!g.chapter && <Annals g={g} locale={l}/>}
      </>}
      {tab===3 && <>
        <p>{t('静静看时，镇上的时间照常流逝。收藏机位后，换个季节也能回到同一个角度。','Time passes in Watch. Pin a view and revisit it in another season.')}</p>
        {w && <button className="wind-main" onClick={()=>leave(q=>q.startWatch(!q.watch))}>{w.watch?t('结束观看','End watch'):t('静静看','Watch')}</button>}
        {b.views.map((v,i)=><article key={i}><small>{SEASONS[v.season][l]}</small><b>{v.name}</b>
          <button onClick={()=>trip(v.eye)}>{t('去看看','Visit')}</button>
          <button onClick={()=>{if(remove===i){b.views.splice(i,1);confirm(-1);save()}else confirm(i)}}>{remove===i?t('确认移除','Confirm'):t('移除','Remove')}</button></article>)}
      </>}
      {tab===4 && <>
        <nav className="wind-tabs">{groups.map((s,i)=><button key={s.zh} aria-pressed={group===i} onClick={()=>choose(i)}>{s[l]}</button>)}</nav>
        <div className="wind-collection">{stamps.filter(s=>s.group===group).map(s=>{
          const m=b.stamps[s.id];return <article key={s.id} data-found={!!m}><Icon name={m?'star':s.secret?'lock':'unstar'}/>{s.secret&&!m?t('还没遇见','Undiscovered'):s.title[l]}<small>{m?when(m):'—'}</small></article>
        })}</div>
        {stamps.some(s=>s.group===group && b.stamps[s.id])&&<button className="wind-main" style={{background:stampColours[group]}} onClick={()=>{b.stamp=stampColours[group];save()}}>{pen===stampColours[group]?t('正在使用这枚邮票','Stamp selected'):t('换用这组纪念邮票','Use this stamp')}</button>}
      </>}
    </div>
  </>
}
