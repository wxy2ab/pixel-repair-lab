import { useState, type ReactNode } from 'react'
import type { Locale } from '../../src/shared/types'
import { aidById, buildById } from '../../src/web/minigames/dragon-claw/content'
import { DISRUPTION, OVERRUN } from '../../src/web/minigames/dragon-claw/engine'
import { BANDS, getLevel, newcomers, TWISTS, type FreeSetup } from '../../src/web/minigames/dragon-claw/levels'
import { buildField, MAPS, type Theme } from '../../src/web/minigames/dragon-claw/maps'
import { readSave, writeSave } from '../../src/web/minigames/dragon-claw/save'
import { GENERALS } from '../../src/web/minigames/dragon-claw/generals'
import { missionReward } from '../../src/web/minigames/dragon-claw/honors'
import { startExpedition } from '../../src/web/minigames/dragon-claw/expedition'
import type { Side } from '../../src/web/minigames/dragon-claw/types'
import { Glyph } from '../../src/web/minigames/dragon-claw/glyphs'
import { Portrait } from './Portrait'
import { clock, mission, type Order } from './ledger'

export function Page({title,back,children,locale}:{title:string;back:()=>void;children:ReactNode;locale:Locale}){
  return <section className="dl-scroll"><div className="dl-page">
    <header className="dl-head"><button className="dl-plain" onClick={back}>‹　{locale==='zh'?'返回':'Back'}</button><h1>{title}</h1><span/></header>
    {children}
  </div></section>
}
export const army=(side:Side, locale:Locale)=>side ? locale==='zh'?'赤城守军':'Scarlet Guard' : locale==='zh'?'龙爪军团':'Dragon Claw Legion'
export function Choose({locale,back,pick,select}:{locale:Locale;back:()=>void;pick:(side:Side)=>void;select:(order:Order)=>void}){
  const zh=locale==='zh', levels=readSave().levels
  return <Page locale={locale} title={zh?'选择阵营':'Choose a banner'} back={back}>
    <p className="dl-intro">{zh?'龙晶在河床下结成，孵育幼龙，也为赤城的炉火供热。枯水年，王城落下七闸。下游第一枚龙卵开裂时，两岸都吹响了军号。':
      'The river grows the crystals that warm the eggs and fire the city furnaces. In the dry year the city closed all seven gates. As the first egg cracked downstream, horns sounded on both banks.'}</p>
    <div className="dl-armies">{([0,1] as const).map(side=>{
      const cleared=Array.from({length:25},(_,i)=>levels[6+side*25+i]).filter(Boolean).length
      return <button key={side} className="dl-army" data-side={side} onClick={()=>pick(side)}>
        <div><Portrait general={GENERALS[side?6:0]}/></div>
        <section><small>{side ? zh?'守城 · 反攻':'DEFEND · COUNTER' : zh?'渡河 · 攻城':'CROSS · BESIEGE'}　{cleared} / 25</small>
        <h2>{army(side,locale)}　›</h2>
        <p>{side ? zh?'在最后一车冬粮入城前守住闸门。用盾卫与炮火撑住城墙，集结反攻。':'Hold the gates until the winter convoy arrives. Brace with wardens and batteries, then counterattack.' :
        zh?'为下游龙巢夺回活水。以风弩掩护骑兵过桥，让破城车撞开城门。':'Bring water back to the nesting grounds. Cover riders with crossbows and break the gates with rams.'}</p></section>
      </button>
    })}</div>
    <h3>{zh?'新兵训练':'Field training'}</h3>
    <nav className="dl-lessons">{[1,2,3,4,5].map(n=><button key={n} className="dl-plain" onClick={()=>select({n})}>
      <small>{levels[n]?'★'.repeat(levels[n].stars):'0'+n}</small>{getLevel(n).name[locale]}</button>)}</nav>
  </Page>
}

const terrainNames:Record<Theme|'random',[string,string]> = {
  random:['随机','Random'],meadow:['草原','Meadow'],forest:['森林','Forest'],mountain:['山隘','Pass'],autumn:['秋野','Autumn'],
  snow:['雪原','Snow'],desert:['沙漠','Desert'],lava:['熔岩','Lava'],marsh:['沼泽','Marsh'],city:['城郊','City'],sea:['海峡','Strait'],maple:['枫谷','Maples'],waste:['荒原','Waste'],
}
export function Setup({locale,back,select,endless,initial,best}:{locale:Locale;back:()=>void;select:(order:Order)=>void;endless:boolean;initial?:Order;best:number}){
  const zh=locale==='zh'
  const prev=initial && 'run' in initial ? initial.run : undefined
  const [form,set]=useState<FreeSetup>(()=>initial && 'free' in initial ? initial.free :
    {...readSave().free,...(prev?{side:prev.side,band:prev.band}:{})})
  const [terrain,change]=useState<Theme|'random'>(prev?.terrain??'random'),[roads,setRoads]=useState<1|2|3>(prev?.lanes??2)
  const [seed,roll]=useState(()=>String(prev?.seed ?? (initial&&'seed' in initial ? initial.seed : Math.floor(Math.random()*999999)+1)))
  const [style,choose]=useState(initial && 'general' in initial ? initial.general : '')
  const generals=GENERALS.filter(g=>g.side!==form.side)
  const general=generals.find(g=>g.id===style)??generals[(+seed>>>0)%5]
  const update=(patch:Partial<FreeSetup>)=>set({...form,...patch})
  const start=()=>{
    if(!endless) writeSave({free:form})
    select(endless? {run:startExpedition({side:form.side,band:form.band,seed:+seed,lanes:roads,terrain}),assisted:false}
      : {free:form,general:general.id,seed:+seed})
  }
  return <Page locale={locale} title={endless?zh?'无尽远征':'Endless expedition':zh?'自由对战':'Free battle'} back={back}>
    <div className="dl-grid">
      <section className="dl-box dl-form">
        <label>{zh?'阵营':'Army'}<select value={form.side} onChange={e=>{choose('');update({side:+e.target.value as Side})}}>
          <option value="0">{army(0,locale)}</option><option value="1">{army(1,locale)}</option></select></label>
        <label>{zh?'难度':'Difficulty'}<select value={form.band} onChange={e=>update({band:e.target.value as FreeSetup['band']})}>
          {(['easy','medium','hard','expert'] as const).map(b=><option key={b} value={b}>{b==='medium' ? zh?'普通':'Normal':BANDS[b][locale]}</option>)}</select></label>
        {endless ? <>
          <label>{zh?'起始地形':'Terrain'}<select value={terrain} onChange={e=>change(e.target.value as Theme|'random')}>
            {Object.entries(terrainNames).map(([id,name])=><option key={id} value={id}>{name[zh?0:1]}</option>)}</select></label>
          <label>{zh?'路线数':'Roads'}<select value={roads} onChange={e=>setRoads(+e.target.value as 1|2|3)}>{[1,2,3].map(n=><option key={n}>{n}</option>)}</select></label>
        </>:<>
          <label>{zh?'战场':'Battlefield'}<select value={form.map} onChange={e=>update({map:e.target.value})}>
            {MAPS.map(m=><option key={m.id} value={m.id}>{m.name[locale]}</option>)}</select></label>
          <label>{zh?'镜像地形':'Mirror map'}<input type="checkbox" checked={form.mirror} onChange={e=>update({mirror:e.target.checked})}/></label>
          <label>{zh?'战场变化':'Conditions'}<select value={form.twist} onChange={e=>update({twist:e.target.value as FreeSetup['twist']})}>
            <option value="none">{zh?'晴朗':'Clear'}</option>{Object.entries(TWISTS).map(([id,t])=><option key={id} value={id}>{t.name[locale]}</option>)}</select></label>
          <label>{zh?'敌方指挥官':'Commander'}<select value={style} onChange={e=>choose(e.target.value)}>
            <option value="">{zh?'随种子指定':'By seed'}</option>{generals.map(g=><option value={g.id} key={g.id}>{g.title[locale]} · {g.name[locale]}</option>)}</select></label>
        </>}
        <label>{zh?'随机种子':'Seed'}<span><input inputMode="numeric" value={seed} onChange={e=>roll(e.target.value.replace(/\D/g,'').slice(0,9))}/>
          <button className="dl-plain" aria-label={zh?'随机':'Roll'} onClick={()=>roll(String(Math.floor(Math.random()*999999)+1))}>⟳</button></span></label>
      </section>
      <section className="dl-box">
        {endless?<><h2>{zh?'军旗不倒':'Keep the colors flying'}</h2>
          <small>{zh?'最长远征胜场 ':'Longest march '}{best}</small>
          <p>{zh?'每战攻下敌方核心，战后从三条路线中选一条。只有紧接的一战能用所选补给。建筑、资源、研究和战斗计时全部重置。战败则结束本次远征。':
          'Take the enemy core, then choose one of three roads. Supplies last one battle. Armies, buildings, research, funds and clocks reset. A defeat ends the march.'}</p>
          <p>{zh?'每 5 战遭遇精锐，每 10 战迎战名将，每 25 战展开大会战。整备时自动存档。':'Expect elite troops every 5 battles, veterans every 10 and grand battles every 25. Camp is saved automatically.'}</p></>:
          <><Officer id={general.id} locale={locale}/><p>{general.personality[locale]}</p><p>{general.opening[locale]}</p></>}
        <button className="dl-gold" disabled={!seed} onClick={start}>{zh?'查看战前简报':'Review orders'}　›</button>
      </section>
    </div>
  </Page>
}
export function Officer({id,locale}:{id:string;locale:Locale}) {
  const general = GENERALS.find(g=>g.id===id)!
  return <div className="dl-officer"><div><Portrait general={general}/></div>
    <div><small>{general.title[locale]}</small><h2>{general.name[locale]}</h2></div></div>
}
function Plan({order}:{order:Order}) {
  const {spec}=mission(order),{map,mirror,sides}=spec.config
  const field=buildField(map,mirror,[sides[0].slots,sides[1].slots])
  const points=(p:readonly (readonly number[])[])=>p.map(a=>a.join(',')).join(' ')
  return <svg className="dl-plan" viewBox="-1 -1 86 48" aria-hidden>
    {field.rivers.map((r,i)=><polyline key={i} points={points(r.points)} stroke="#226289" strokeWidth={r.width} fill="none"/>)}
    {field.hills.map((h,i)=><circle key={i} cx={h.at[0]} cy={h.at[1]} r={h.r} fill={h.kind==='lake'?'#226289':'#101f24'} stroke="#748472" strokeWidth=".2"/>)}
    {field.bridges.map((b,i)=><rect key={i} x={b.at[0]-b.length/2} y={b.at[1]-b.width/2} width={b.length} height={b.width} fill="#8a6240" transform={'rotate('+(b.angle*180/Math.PI)+' '+b.at.join(' ')+')'}/>)}
    {field.lanes.map((l,i)=><polyline key={i} points={points([field.cores[0],...l.way,field.cores[1]])} fill="none" stroke="#ffe6a0" strokeDasharray="1 .75" strokeWidth=".48"/>)}
    {field.walls.map((w,i)=><line key={i} x1={w.ax} y1={w.ay} x2={w.bx} y2={w.by} stroke={w.kind==='gate'?'#dd724a':'#d7c3a0'} strokeWidth="1"/>)}
    {field.slots.map((slots,i)=><g key={i} stroke={i?'#ff876d':'#79caff'} fill={i?'#b83728':'#1376c3'} strokeWidth=".48">
      {slots.map(([x,y],j)=><circle key={j} cx={x} cy={y} r="1.4" fill={sides[i].prebuilt?.some((p,k)=>(p.slot??k)===j)?undefined:'#18212a'}/>)}
      <path transform={'translate('+field.cores[i].join(' ')+')'} d="M0 -4 3 0 0 4 -3 0Z"/></g>)}
  </svg>
}
export function Brief({order,locale,back,play}:{order:Order;locale:Locale;back:()=>void;play:(pilot:boolean)=>void}){
  const {spec,info,general,grand,mode}=mission(order)
  const zh=locale==='zh', {sides,twist}=spec.config, enemy=sides[1-spec.side]
  const map=buildField(spec.config.map,spec.config.mirror,[sides[0].slots,sides[1].slots]).map
  const news=mode==='story'?newcomers(spec):null
  const unlocks=news?[...news.builds.map(id=>buildById.get(id)!.name[locale]),...news.aids.map(id=>aidById.get(id)!.name[locale])]:[]
  const rec=readSave().levels[spec.n]
  return <Page locale={locale} title={spec.name[locale]} back={back}>
    <div className="dl-grid dl-brief">
      <section className="dl-box">
        <small>{army(spec.side,locale)}　·　{info?.title[locale]??(spec.band==='medium' ? zh?'普通':'Normal' : BANDS[spec.band][locale])} {grand && (zh?'　◆ 会战':'　◆ Grand battle')}</small>
        <p>{spec.story[locale]}</p>
        <h3>{info?.objective[locale]??(zh?'摧毁敌方核心，保护我方核心。':'Destroy their core and protect yours.')}</h3>
        {mode!=='lesson'&&<><Officer id={general.id} locale={locale}/><p>{general.opening[locale]} {general.signal[locale]}</p>
          <p className="dl-gilt">{general.counter[locale]}</p>
          {map.lanes.length === 1 && map.lanes[0].way.length === 1 && <p>{zh
            ? `直通战场 · ${clock(OVERRUN.after)} 后，战线压过中线 ${OVERRUN.lead} 格或攻坚前哨就位时，击毁兵营或炮台会让 ${DISRUPTION.radius} 格内其他同阵营兵营和炮台停工 ${DISRUPTION.duration} 秒。重要设施宜分开建造。`
            : `Straight road · From ${clock(OVERRUN.after)}, push ${OVERRUN.lead} tiles past midfield or spot for an assault. Destroying an enemy camp or battery then halts other enemy camps and batteries within ${DISRUPTION.radius} tiles for ${DISRUPTION.duration}s. Spread out key buildings.`}</p>}
          {spec.wit>=.55 && sides[spec.side].builds?.includes(spec.side?'bombers':'wolves') &&
            <details><summary>{zh?'敌哨会如何应对速攻？':'How do scouts counter a rush?'}</summary>
              <p>{spec.side
                ? zh?'三座以上爆弹坊集中出兵时，敌军可能用巨像挡路、封营，再派飞龙轰炸。分路进攻，用火弩掩护。':'Massed imps from three or more works can draw colossi, a blockade and wyvern strikes. Split the column and bring gunners.'
                : zh?'两座以上狼骑营集中出击会引来拦截。苍狼骑擅长打远程轻甲，拆城可配破城车。敌哨举旗后，改道只影响新出发的军团。':'Massed riders from two or more stables draw a screen. Hunt light archers and use rams for walls. Switching roads after the warning only redirects future squads.'}</p>
              {!spec.side && <p>{map.lanes.length > 1 && map.walls?.[0]?.gates.length !== 1
                ? zh?'各路分守城门。步弩掩护两辆破城车同路进军就可能引来爆弹兵。趁敌军集结，让狼骑突袭另一扇门。':'The gates have separate guards. Two rams with infantry support can draw bomb imps. Send your riders to a different gate while the enemy gathers.'
                : zh?'狼骑护车可能引来爆弹和飞龙。敌军撤防后若有余力，会转投核心升级。趁机施压，迫使对手先补兵。':'Rams escorted by riders may draw bombers and drakes. After the screen withdraws, pressure the enemy into recruiting before they can upgrade the core.'}</p>}
              {!spec.side && spec.config.map === 'double' && <p>{zh?'两路共用外门，一座攻城坊的车队就可能惊动守军。入城后留意敌旗，守军会向暴露的内门增援。':'Both roads share an outer gate. Even a single yard can alert the guards. Watch the flag as they reinforce the threatened inner gate.'}</p>}
            </details>}</>}
        {unlocks.length>0&&<p>{zh?'新增可用　':'New　'}{unlocks.join(' · ')}</p>}
        {spec.n>=56&&info&&<p>{info.reward[locale]}　◆　{missionReward(spec.n)?.name[locale]}</p>}
        {rec&&<details><summary>{'★'.repeat(rec.stars)}　{clock(rec.seconds)}　{zh?'回顾战后剧情':'Recall aftermath'}</summary><p>{info?.epilogue[locale]}</p></details>}
      </section>
      <section className="dl-box">
        <div className="dl-key"><b>{map.name[locale]}</b><small>#{spec.seed}</small></div>
        <Plan order={order}/>
        <p>{map.note[locale]} {twist && TWISTS[twist].tip[locale]}</p>
        {sides.map((s,i)=><div key={i} className="dl-resources" data-side={i}>
          <b>{i===spec.side?zh?'我':'Us':zh?'敌':'Foe'}</b><Glyph name="crystal" size={16}/>{s.gold} <Glyph name="order" size={16}/>{s.points} <Glyph name="tent" size={16}/>{s.slots} {zh?'地块':'sites'}　{zh?'收入':'Income'} ×{+s.eco.toFixed(2)}
          {!!s.prebuilt?.length&&<small>{s.prebuilt.map(p=>buildById.get(p.build)!.name[locale]+' '+(p.level??1)).join(' · ')}</small>}</div>)}
        {(enemy.core??1)>1&&<p>{zh?'敌方核心等级 ':'Enemy core level '}{enemy.core}</p>}
        <small>★ {zh?'胜利':'Win'}　★ {zh?'核心 ≥70%':'Core ≥70%'}　★ ≤ {clock(spec.par)}</small>
      </section>
    </div>
    <div className="dl-actions">{mode!=='lesson'&&<button className="dl-plain" onClick={()=>play(true)}>{zh?'AI 托管开战':'Start with pilot'}</button>}
      <button className="dl-gold" onClick={()=>play(false)}><Glyph name="swords"/>{zh?'开战':'March'}</button></div>
  </Page>
}
