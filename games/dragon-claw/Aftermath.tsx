import { useState } from 'react'
import type { Locale } from '../../src/shared/types'
import type { Text } from '../../src/web/minigames/dragon-claw/types'
import { objectiveState } from '../../src/web/minigames/dragon-claw/campaign'
import { choices, expeditionLevel, type Expedition } from '../../src/web/minigames/dragon-claw/expedition'
import { mapById } from '../../src/web/minigames/dragon-claw/maps'
import { TWISTS } from '../../src/web/minigames/dragon-claw/levels'
import { BURNING } from '../../src/web/minigames/dragon-claw/engine'
import type { Verdict } from '../../src/web/minigames/dragon-claw/panels'
import { clock, mission, storeSave, type Order, type Front, type Save, type Slot } from './ledger'
import { Page, army } from './Muster'

export function Saving({front,leave,resume,locale,restart}:{front:Front;leave:()=>void;resume:()=>void;locale:Locale;restart:()=>void}) {
  const zh=locale==='zh'
  const [slots,show]=useState(false), [msg,say]=useState(''), [confirm,ask]=useState('')
  const save=async (slot:Slot,exit=false)=>{
    try { await storeSave(front.snapshot(slot)); if(exit) leave();else say(zh?'已保存至 '+slot.slice(-1)+' 号位':'Saved in slot '+slot.slice(-1)) }
    catch {say(zh?'写入失败，请检查浏览器存储权限。':'Save failed. Check storage permission.')}
  }
  const action=(id:string,handler:()=>void)=>{if(id===confirm){ask('');handler()}else ask(id)}
  const {mode}=front.mission
  return <div className="dc-paused dl-pause" onKeyDown={e=>{if(e.key!=='Escape')e.stopPropagation()}}>
    <b>{zh?'已暂停':'Paused'}</b>
    <button className="dc-resume" onClick={resume}>{zh?'继续':'Resume'}</button>
    <button onClick={()=>{show(!slots);ask('');say('')}}>{zh?'存档':'Save'}</button>
    <button onClick={()=>save(mode,true)}>{zh?'保存并返回':'Save & exit'}</button>
    {mode!=='endless'&&<button onClick={()=>action('restart',restart)}>{confirm==='restart'?zh?'确定重开？':'Confirm?':zh?'重开':'Restart'}</button>}
    {msg&&<span role="status">{msg}</span>}
    {msg&&<button onClick={leave}>{zh?'直接退出':'Leave'}</button>}
    {slots&&<div>{[1,2,3].map(n=><button key={n} onClick={()=>action(''+n,()=>save(('manual-'+n) as Slot))}>
      {confirm===''+n?zh?'确认写入 ':'Write to ':zh?'手动位 ':'Slot '}{n}</button>)}</div>}
  </div>
}

const labels={
  story:['主线','Story'],side:['支线','Side mission'],challenge:['挑战','Challenge'],lesson:['教学','Training'],free:['对战','Free'],endless:['远征','March'],
}
export function slotName(slot:Slot,locale:Locale){
  return slot.startsWith('manual')?(locale==='zh'?'手动位 ':'Manual ')+slot.slice(-1):labels[slot as keyof typeof labels][locale==='zh'?0:1]
}
export function Saves({saves,load,locale,back}:{saves:Save[];load:(s:Save)=>void;locale:Locale;back:()=>void}){
  const zh=locale==='zh'
  return <Page title={zh?'读取存档':'Load game'} locale={locale} back={back}>
    <p className="dl-intro">{zh?'每种模式各保留一个自动存档。开战、每隔 12 秒、暂停和远征整备时写入。暂停时可另存到三个手动位。存档保存在此浏览器。':'Each mode has an autosave at entry, every 12 seconds, on pause and in camp. Pause to save in three manual slots. Saves are local to this browser.'}</p>
    <div className="dl-saves">{saves.length===0&&<p>{zh?'还没有存档。':'No saved battles yet.'}</p>}
    {saves.map(s=>{
      try {
        if(s.version!==1) throw Error()
        const {spec}=mission(s.order)
        return <button key={s.slot} className="dl-plain" onClick={()=>load(s)}><small>{slotName(s.slot,locale)}</small>
          <strong>{spec.name[locale]} · {army(spec.side,locale)}</strong>
          <span>{s.kind==='camp'?zh?'整备中':'At camp':clock(s.snapshot.battle.state.time)}
          {((s.kind==='battle'?s.snapshot.assisted:s.order.assisted))&&(zh?' · 宝箱':' · Chest')}</span>
          <small>{new Date(s.at).toLocaleString(zh?'zh-CN':'en-US')}</small>›</button>
      } catch {return <p key={s.slot}>{zh?'无法读取此存档':'Unreadable save'} · {s.slot}</p>}
    })}</div>
  </Page>
}

export function Rest({order,locale,back,next}:{order:Extract<Order,{run:Expedition}>;locale:Locale;back:()=>void;next:(o:Order)=>void}){
  const zh=locale==='zh'
  return <Page title={(zh?'远征整备 · 第 ':'Camp · March ')+(order.run.round+1)+(zh?' 战':'')} locale={locale} back={back}>
    <p className="dl-intro">{zh?'下一战军营、科技和计时重置。选一条路，只带走这条路的补给。':'Camps, research and time reset. Pick one road and carry its supplies for one battle.'}</p>
    <div className="dl-routes">{choices(order.run).map((c,i)=>{
      const spec=expeditionLevel(c.next)
      return <button key={i} className="dl-box" onClick={()=>next({run:c.next,assisted:order.assisted})}>
        <small>0{i+1}　◆　{spec.name[locale]}</small><h2>{c.name[locale]}　›</h2>
        <p>{mapById.get(spec.config.map)?.name[locale]} · {c.next.lanes} {zh?'路':'roads'}　{spec.config.twist?TWISTS[spec.config.twist].name[locale]:zh?'晴':'Clear'}</p>
        <p>{c.tip[locale]}</p></button>
    })}</div>
  </Page>
}

export interface Result { front:Front; verdict:Verdict; medals:Text[] }
export function Review({result,back,next,retry,home,locale}:{result:Result;back:()=>void;next?:()=>void;retry:()=>void;home:()=>void;locale:Locale}){
  const zh=locale==='zh', {front,verdict,medals}=result,{spec,info,general,mode}=front.mission,{battle,trace,order}=front
  const {won,stars}=verdict
  const own=battle.sides[spec.side], peak=Math.max(...trace.map(i=>i.counts[0]+i.counts[1]))
  const target=battle.sides[won?1-spec.side:spec.side].core
  const burned=battle.time>BURNING && target.hurtAt!==battle.time
  const reason=front.failure?.[locale]??(burned?zh?'我方核心燃尽。战线越靠后，核心燃烧越快。':'Your core burned out. The army pushed back burns faster.':
    zh?'我方核心被摧毁。':'Your core fell.')
  const hp=(i:number)=>Math.round(battle.sides[i].core.hp/battle.sides[i].core.max*100)+'%'
  return <Page title={won?zh?'军团凯旋':'Victory':zh?'军团败退':'Defeat'} locale={locale} back={back}>
    <div className="dl-grid">
      <div className="dl-box">
        <small>{army(spec.side,locale)}　·　{spec.name[locale]}　·　{clock(battle.time)}</small>
        <h2>{won?'★'.repeat(stars)+'☆'.repeat(3-stars):reason}</h2>
        {'run' in order&&<h3>{zh?'本次远征胜场 ':'Victories this march '}{order.run.round-Number(!won)}　#{order.run.seed}</h3>}
        {front.assisted&&<h3>{zh?'已使用宝箱 · 不计正式成就与远征纪录':'Chest used · unranked, no trophies'}</h3>}
        <p>{won?info?.epilogue[locale]??(zh?'敌方核心已陷落。':'The enemy core has fallen.'):general.counter[locale]}</p>
        {spec.n>=56&&<p>{objectiveState(spec,battle).progress[locale]}</p>}
        <p>{zh?'核心':'Core'} {hp(spec.side)} / 70%　{zh?'用时':'Time'} {clock(battle.time)} / {clock(spec.par)}</p>
        {verdict.best&&<p>{zh?'最佳':'Best'}　{'★'.repeat(verdict.best.stars)}　{clock(verdict.best.seconds)}</p>}
        {medals.length>0&&<p className="dl-gilt">{zh?'新成就':'New honors'} × {medals.length}　{medals.map(m=>m[locale]).join(' · ')}</p>}
      </div>
      <div className="dl-box">
        <div className="dl-key"><b>{zh?'战线复盘':'Front line'}</b><small>{zh?'在场峰值':'Peak host'} {peak}</small></div>
        <svg className="dl-chart" viewBox="0 0 300 62" role="img" aria-label={zh?'战线与双方核心耐久':'Front and core health'}>
          <path d="M0 31H300" stroke="#bab79d" strokeDasharray="2 4"/>
          {front.offensives.map(({side,time},i)=>{
            const x=300*time/battle.time
            return <line key={i} x1={x} x2={x} y1={side?32:2} y2={side?60:30} stroke={side?'#ff8569':'#7bcaff'} strokeDasharray="2 2" />
          })}
          {(['blue','red','front'] as const).map((k,i)=><polyline key={k} points={trace.map(s=>[300*s.time/Math.max(.1,battle.time),58-54*s[k]/(i===2?84:1)].join(',')).join(' ')}
            stroke={['#69bbff','#ff6f5a','#f3c879'][i]} fill="none" strokeWidth="1.5"/>)}
        </svg>
        <small>{zh?'金线升高表示蓝军推进。蓝、红线为各自核心耐久。':'Gold rises as blue advances. Red and blue track core health.'}</small>
        <p className="dl-breakdown">{!front.failure && (burned ? zh?'核心燃尽':'Core burned out' : zh?'军团攻破核心':'Core destroyed by attack')}
          {front.offensives.length>0 && <small>　{zh?'竖线标记攻坚令':'Assault orders (dashes)'}　{[0,1].map(side=>
            (side?zh?'红':'Red':zh?'蓝':'Blue')+' × '+front.offensives.filter(x=>x.side===side).length).join('　')}</small>}</p>
        <p>{zh?'出兵 / 阵亡':'Trained / lost'}　{own.stats.made} / {own.stats.lost}　{zh?'摧毁':'Razed'} {own.stats.razed}<br/>
        {zh?'收入 / 支出':'Earned / spent'}　{Math.floor(own.stats.earned)} / {Math.floor(own.stats.spent)}　{zh?'研究':'Studies'} {own.done.size}</p>
        {front.general.reports.map((r,i)=><p key={i}><small>{clock(r.time)}</small>　{r.text[locale]}</p>)}
      </div>
    </div>
    <div className="dl-actions"><button className="dl-plain" onClick={home}>{zh?'主菜单':'Home'}</button>
      {mode!=='endless'&&<button className="dl-plain" onClick={retry}>{zh?'同种子重战':'Replay seed'}</button>}
      {next&&<button className="dl-gold" onClick={next}>{mode==='endless'?zh?'整备军团':'Make camp':zh?'下一战':'Next battle'}　›</button>}
    </div>
  </Page>
}
