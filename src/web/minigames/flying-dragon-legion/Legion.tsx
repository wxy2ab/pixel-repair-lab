import React, { useEffect, useReducer, useRef, useState } from 'react'
import { miniGameWasCleared } from '../../progressGeneration'
import { Orders } from './command'
import { Mark } from './marks'
import { Battlefield, startEngine } from './renderer'
import { Sortie, type Command, type Mission, type Tape } from './sortie'
import { STEP } from './engine'
import { MAPS,W,H } from './maps'
import { clock, REFUSED } from './text'
import { skillById } from './content'
import { objectiveState } from './campaign'
import { readSave, writeSave } from './save'
import { Console, Result, type Panel } from './panels'
import type { Quality } from './stage'
import type { Selection } from './lens'
import './legion.css'

const query=new URLSearchParams(location.search)
const embed=query.has('embed')
const speeds=[.5,1,2,3,5]
const setting='pixel-repair-lab:flying-dragon-legion:quality'
const initial=()=>{
  try {
    const saved=Number(localStorage.getItem(setting)??-1)
    return Number.isInteger(saved) && saved>=0 && saved<=3 ? saved : -1
  } catch { return -1 }
}
const automatic=():Quality=>matchMedia('(pointer:coarse)').matches?0:navigator.hardwareConcurrency<8?1:2
const parentAction=(type:string,level:number)=> {
  if(embed)window.parent.postMessage({game:'flying-dragon-legion',type,level},'*')
}
export interface Launch { mission:Mission; delegate?:boolean; tape?:Tape; replay?:boolean }
export function Legion() {
  const [lang,language]=useState<'zh'|'en'>(query.get('lang')==='en'?'en':'zh')
  const [{launch,key},setLaunch]=useState<{launch:Launch;key:number}>(()=>{
    const mass=query.get('mass')
    if(mass==='1'||mass==='3000') {
      const map=MAPS.find(m=>m.id===query.get('map'))?.id??'bridges'
      const seed=Number(query.get('seed')??2026)>>>0
      return {key:0,launch:{delegate:query.get('watch')==='1',mission:{free:{map,mass:mass==='3000'?3000:true,side:query.get('side')==='red'?1:0,band:'medium',mirror:query.get('mirror')==='1',twist:'none'},seed}}}
    }
    const n=Number(query.get('level')??1)
    return {key:0,launch:{ mission: n===0 ? { free:readSave().free,seed:2026 } : { n:Number.isInteger(n)&&n>=1&&n<=75?n:1 } }}
  })
  useEffect(()=>{document.documentElement.lang=lang;document.title=lang==='zh'?'飞龙军团':'Flying Dragon Legion'},[lang])
  return <Session key={key} lang={lang} language={language} launch={launch} start={next=>setLaunch(prev=>({key:prev.key+1,launch:next}))}/>
}
function Reserves({game,zh,follow}:{game:Sortie;zh:boolean;follow:(id:number)=>void}) {
  const b=game.battle
  let waiting=0,next=-1,latest=-1,priority=0
  for(let i=0;i<b.top;i++){
    if(!b.alive[i]||b.side[i]!==game.side)continue
    const c=b.formationOf(i)
    if(!c)continue
    if(c.waiting){waiting++;if(next<0)next=i}
    if(!c.calledAt || b.ticks-c.calledAt>102)continue
    // Give a diversion time to remain clickable while fresh rows follow.
    const score=c.calledAt+(c.call==='wing'?66:c.call==='relief'?39:0)
    if(score>priority){priority=score;latest=i}
  }
  const id=latest>=0?latest:next
  if(id<0)return null
  const c=b.formationOf(id)!,gen=b.gen[id]
  const action=c.call==='wing'?(zh?'侧援':'Flank'):c.call==='relief'?(zh?'驰援':'Relief'):(zh?'跟进':'Advance')
  return <button className="reserves" aria-label={zh?'跟随增援':'Follow reserves'}
    title={zh?'跟随增援分队':'Follow this company'} onClick={()=>{
      if(b.alive[id] && b.gen[id]===gen)follow(id)
    }}>
    <Mark name="focus" size={15}/>{zh?'预备队 ':'Reserve '}{waiting}
    <span>{latest<0?(zh?'跟随':'Follow'):zh?(c.road+1)+' 路'+action:action+' · '+(c.road+1)}</span>
  </button>
}

function Session({lang:l,language,launch,start}:{lang:'zh'|'en';language:(l:'zh'|'en')=>void;launch:Launch;start:(next:Launch)=>void}) {
  const {mission,tape,replay}=launch
  const [game]=useState(()=>{
    const game=new Sortie(mission,tape)
    if(launch.delegate && !tape)game.issue(['pilot'])
    return game
  })
  const {battle:b,spec,own,side}=game
  const zh=l==='zh', [,tick]=useReducer(n=>n+1,0)
  const canvas=useRef<HTMLCanvasElement>(null), hud=useRef<HTMLCanvasElement>(null), map=useRef<HTMLCanvasElement>(null)
  const view=useRef<Battlefield|undefined>(undefined)
  const [panel,setPanel]=useState<Panel>('none')
  const [paused,pause]=useState(!!tape&&!replay)
  const [speed,setSpeed]=useState(()=>readSave().speed)
  const [error,fail]=useState(''), [ready,loaded]=useState(false)
  const [quality,setQuality]=useState(initial)
  const [auto,adjust]=useState(automatic)
  const [compat,webgl]=useState(query.get('backend')==='webgl')
  const [selected,select]=useState<Selection>()
  const [aim,target]=useState<string>()
  const [finished,finish]=useState(false)
  const [clean,hide]=useState(false)
  const [toast,message]=useState('')
  const timer=useRef(0)
  const notify=(s:string)=>{ message(s);clearTimeout(timer.current);timer.current=window.setTimeout(()=>message(''),2400) }
  const level=(quality===-1?auto:quality) as Quality
  const choice=(n:number)=>{
    try { localStorage.setItem(setting,String(n)) }catch{ /* Private browsing */ }
    if(n===-1)adjust(automatic())
    setQuality(n)
  }
  const changeSpeed=()=>{
    const n=speeds[(speeds.indexOf(speed)+1)%speeds.length]
    setSpeed(n);writeSave({speed:n})
  }
  const issue=(command:Command)=>{
    if(replay) return
    // During a teaching pause there is no income. Protect the cost of the highlighted order.
    const hint=game.lesson
    if(hint?.hold && command[0]!=='pilot') {
      const order=command[0]==='build'?'card:'+command[2]:command[0]==='summon'?'aid:'+command[1]:
        command[0]==='research'?'research:'+command[2]:command[0]==='repair'?'hand':command[0]
      if(order!==hint.mark || (hint.at && typeof command[1]==='number' && b.structById(command[1])?.def?.id!==hint.at)) {
        guide()
        return
      }
    }
    const result=game.issue(command)
    if(result)notify(REFUSED[result][l])
    else {
      if(command[0]==='build'||command[0]==='summon'||command[0]==='cast') { select(undefined);target(undefined) }
      if(command[0]==='pilot')pause(false)
      if(hint?.hold && !game.lesson?.hold && b.ticks===0 && speed===1) view.current?.lens.openingShot()
      tick()
    }
  }
  const choose=(pick?:Selection,focus=false)=>{
    select(pick)
    const v=view.current
    if(!v||!pick||!focus)return
    if(pick.kind==='unit')v.lens.focusOn(b.x[pick.id],b.y[pick.id],4.5,pick)
    if(pick.kind==='site') {const p=b.slots[side][pick.id];v.lens.focusOn(p.x,p.y,10)}
    if(pick.kind==='struct') {
      const s=b.structById(pick.id)
      if(s && v.dragons.positions.has(s.id))v.lens.view('dragon',s.id)
      else if(s)v.lens.focusOn(s.x,s.y,s.kind==='core'?17:10)
    }
  }
  const click=(x:number,y:number,double:boolean)=>{
    const v=view.current!
    if(aim){issue(['cast',aim,...v.lens.floor(x,y)]);return}
    const pick=v.hud.pick(x,y)
    choose(pick,double)
    if(double&&!pick)v.lens.focusOn(...v.lens.floor(x,y),9)
  }
  const save=()=>notify(game.save('manual')?zh?'已保存当前战局':'Battle saved':zh?'浏览器无法保存':'Storage unavailable')
  const menu=(tab:Panel)=>setPanel(panel===tab?'none':tab)
  const jump=(mode:Parameters<Battlefield['lens']['view']>[0])=>{
    const v=view.current
    if(!v)return
    if(mode==='dragon'&&!v.dragons.positions.size){notify(zh?'先建造龙巢':'Raise a dragon nest first');return}
    const dragon=mode==='dragon' && selected?.kind==='struct' && v.dragons.positions.has(selected.id)
    const squad=mode==='formation' && selected?.kind==='unit' && selected.gen===b.gen[selected.id]
    v.lens.view(mode,dragon||squad?selected?.id:undefined)
    tick()
  }
  const keys=(e:KeyboardEvent)=>{
    if(e.ctrlKey||e.metaKey||e.altKey||e.repeat||/INPUT|SELECT/.test((e.target as HTMLElement)?.tagName))return
    if(e.code==='Escape') { hide(false);select(undefined);target(undefined);setPanel('none');return }
    if(panel!=='none')return
    switch(e.code) {
      case 'Space':e.preventDefault();pause(!paused);break
      case 'KeyF':changeSpeed();break
      case 'KeyG':issue(['pilot']);break
      case 'KeyH':hide(!clean);break
      case 'Digit1':jump('normal');break
      case 'Digit2':jump('map');break
      case 'Digit3':jump('clash');break
      case 'Digit4':jump('dragon');break
      case 'Digit5':jump('front');break
      case 'Digit6':jump('formation');break
    }
  }
  const moving=!paused && panel==='none' && (!game.lesson?.hold || !!replay)
  const live=useRef({moving,speed,selected,aim,keys,click,clean,quality})
  live.current={moving,speed,selected,aim,keys,click,clean,quality}
  const restored=useRef(false)
  const fps=useRef(0)
  const acc=useRef(0)
  useEffect(()=>{
    let dead=false,raf=0,engine:Awaited<ReturnType<typeof startEngine>>|undefined,field:Battlefield|undefined
    const release=()=>{ field?.dispose();field=undefined;engine?.dispose();engine=undefined;view.current=undefined }
    const key=(e:KeyboardEvent)=>live.current.keys(e)
    const blur=()=>{if(document.hidden && b.winner===null){pause(true);if(!replay && b.ticks>0 && !miniGameWasCleared('flying-dragon-legion'))game.save('auto')}}
    const problem=(e:unknown)=>{
      if(dead)return
      console.warn('Battle renderer',e)
      if(!compat && (engine?.isWebGPU || String(e).includes('WebGPU'))) webgl(true)
      else fail(String(e))
    }
    async function boot() {
      loaded(false);fail('')
      if(tape&&!replay&&!restored.current) {
        while(!dead && b.ticks<tape.tick && b.winner===null) {
          const to=Math.min(tape.tick,b.ticks+200)
          while (b.ticks<to && b.winner===null) {game.advance();game.clearEffects()}
          await new Promise(r=>setTimeout(r,0))
        }
        restored.current=true
      }
      if(dead)return
      const node=canvas.current!
      engine=await startEngine(node,level,compat)
      if(dead){release();return}
      engine.setHardwareScalingLevel(1/Math.min([.82,1,1.4,2][level],devicePixelRatio))
      field=new Battlefield(game,engine,node,hud.current!,map.current!,level)
      view.current=field
      if('free' in mission && mission.free.mass)field.lens.view('formation')
      field.lens.onPick=(x,y,double)=>live.current.click(x,y,double)
      await field.prepare()
      if(dead)return
      node.dataset.backend=engine.isWebGPU?'WebGPU':'WebGL2'
      loaded(true)
      let last=performance.now(), updated=0, sampled=last, frames=0, slow=0, finale=0
      const still=matchMedia('(prefers-reduced-motion: reduce)').matches
      const draw=(time:number)=>{
        if(dead||!field||!engine)return
        const dt=Math.min(.4,Math.max(0,(time-last)/1000)),at=live.current
        last=time
        if(at.moving && b.winner===null && !document.hidden) {
          acc.current+=dt*at.speed
          while(acc.current>=STEP && b.winner===null) {
            game.advance();acc.current-=STEP
            if(!replay && b.ticks%225===0)game.save('auto')
          }
        }
        // The score freezes on the decisive tick, but the falling keep
        // still needs a little wall-clock time to reach the ground.
        const keep=b.winner===null?null:b.sides[1-b.winner].core
        const falling=keep && !keep.alive && !still
        if(falling && !finale)field.lens.focusOn(keep.x,keep.y,17)
        if(falling)finale+=dt
        field.hud.selected=at.selected
        field.hud.hide=at.clean || !!falling
        field.hud.aimRadius=at.aim?skillById.get(at.aim)?.area??0:0
        engine.beginFrame()
        field.render(b.time+Math.min(STEP,acc.current)+finale,dt)
        engine.endFrame()
        frames++
        if(time-sampled>2400) {
          fps.current=Math.round(frames*1000/(time-sampled))
          slow=fps.current<23?slow+1:0
          if(slow>=2 && level>0 && at.quality===-1){
            // Reduce fill first, preserving the live camera and all animation phases.
            const factor=engine.getHardwareScalingLevel()
            if(factor<1.38) {engine.setHardwareScalingLevel(Math.min(1.4,factor*1.22));field.fit()}
            else adjust((level-1) as Quality)
            slow=0
          }
          sampled=time; frames=0
        }
        if(b.winner!==null) {
          if(!replay && !game.settled) {
            game.settle()
            if(game.won)parentAction('won',spec.n)
          }
          if(falling && finale<1.65){raf=requestAnimationFrame(frame);return}
          finish(true);hide(false);setPanel('none');tick()
          return
        }
        if(time-updated>135) {
          const pick=at.selected
          if((pick?.kind==='unit'&&(!b.alive[pick.id]||b.gen[pick.id]!==pick.gen)) ||
            (pick?.kind==='struct'&&!b.structById(pick.id)?.alive) || (pick?.kind==='site'&&b.slots[side][pick.id].struct)) select(undefined)
          updated=time;tick()
        }
        raf=requestAnimationFrame(frame)
      }
      const frame=(time:number)=>{try {draw(time)} catch(e){problem(e)}}
      raf=requestAnimationFrame(frame)
    }
    void boot().catch(problem)
    window.addEventListener('keydown',key)
    document.addEventListener('visibilitychange',blur)
    return ()=>{
      dead=true;cancelAnimationFrame(raf);clearTimeout(timer.current)
      window.removeEventListener('keydown',key);document.removeEventListener('visibilitychange',blur)
      release()
    }
  },[game,level,compat])
  const positions=view.current?.dragons.positions
  const dragons=b.structs.filter(s=>positions?.has(s.id)&&s.side===side&&s.alive)
  const roost=dragons[0]
  const arm=roost?.arms??roost?.def?.weapon
  const next=()=>embed&&Number(query.get('level'))===spec.n?parentAction('next',spec.n):start({mission:{n:spec.n+1}})
  const close=()=>{select(undefined);target(undefined)}
  const active=game.lesson
  const state=view.current?.lens.mode
  const mode=['normal','map','clash','dragon','front','formation'] as const
  const guide=()=>{
    if(active?.read)issue(['read'])
    else if(active?.at) {
      const s=active.at==='core'?own.core:b.structs.find(s=>s.side===side&&s.def?.id===active.at)
      if(s)choose({kind:'struct',id:s.id})
    } else if(active?.mark?.startsWith('card:')) {
      const slot=b.slots[side].find(s=>!s.struct)
      if(slot)choose({kind:'site',id:slot.index})
    } else close()
  }
  return <main className="fdl" data-testid="flying-dragon-legion" data-lang={l} data-time={Math.floor(b.time+.00001)}>
    <canvas className="world" ref={canvas} tabIndex={0} key={level+'-'+compat}/>
    <canvas className="overlay" ref={hud}/>
    <div className="interface" hidden={clean}>
      <header className="top">
        <div className="economy plaque">
          <button className={'seal side'+side} title={zh?'回到核心':'Home keep'} onClick={()=>choose({kind:'struct',id:own.core.id},true)}><Mark name="tower" size={26}/></button>
          <strong title={zh?'龙晶':'Crystals'}><Mark name="gem"/>{Math.floor(own.gold)}<small>+{b.income(side).toFixed(1)}</small></strong>
          <strong title={zh?'战略点':'Orders'}><Mark name="star"/>{own.points}</strong>
          <strong title={zh?'在场部队':'Troops'}><Mark name="sword"/>{own.count}</strong>
        </div>
        <div className="balance plaque">
          <span>{b.sides[0].count}</span><b>{clock(b.time+.00001)}</b><span>{b.sides[1].count}</span>
          <i style={{width:100*(b.sides[0].count+1)/(b.sides[0].count+b.sides[1].count+2)+'%'}}/>
        </div>
        <div className="tools plaque">
          <button onClick={changeSpeed} title={zh?'倍速 F':'Speed F'}>{speed}×</button>
          <button aria-label={paused?(zh?'继续':'Resume'):(zh?'暂停':'Pause')} onClick={()=>pause(!paused)}><Mark name={paused?'play':'pause'}/></button>
          <button aria-label={zh?'设置':'Settings'} onClick={()=>menu('settings')}><Mark name="menu"/></button>
        </div>
      </header>
      <aside className="brief plaque">
        <button onClick={()=>menu('campaign')}>{spec.n?String(spec.n).padStart(2,'0')+' · ':''}{spec.name[l]} <span>⌄</span></button>
        {view.current?.ctx.regalia?.title && <small>{view.current.ctx.regalia.title.name[l]}</small>}
        <small>{spec.n>55?objectiveState(spec,b).progress[l]:side?(zh?'摧毁蓝方核心':'Destroy the blue keep'):(zh?'摧毁红方核心':'Destroy the red keep')}</small>
        {b.config.fieldReserves&&b.time<65&&<Reserves game={game} zh={zh} follow={id=>{
          target(undefined)
          select({kind:'unit',id,gen:b.gen[id]})
          view.current?.lens.view('formation',id)
        }}/>}
      </aside>
      <aside className="views plaque">
        {mode.map((id,i)=>{
          const title=(zh?['复位','全局','交锋','跟龙','观战','阵型']:['Reset','Map','Clash','Dragon','Battle','Squad'])[i]
          return <button key={id} aria-pressed={state===id} aria-label={title} title={title+' '+(i+1)} onClick={()=>jump(id)}>
            <Mark name={(['focus','map','sword','dragon','film','formation'] as const)[i]}/><small>{title}</small></button>
        })}
        <button aria-label={zh?'隐藏界面':'Hide HUD'} onClick={()=>hide(true)}><Mark name="eye"/></button>
      </aside>
      <footer>
        <div className="radar plaque"><canvas ref={map} aria-label={zh?'小地图':'Minimap'} onPointerDown={e=>{
          const r=e.currentTarget.getBoundingClientRect()
          view.current?.lens.jump((e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H)
        }}/></div>
        <div className="dock plaque">
          {selected && <button className="clear" aria-label={zh?'取消选中':'Deselect'} onClick={close}><Mark name="close" size={14}/></button>}
          {!replay && <Orders key={selected?.kind+':'+selected?.id} lang={l} game={game} select={select} selected={selected} issue={issue} aim={aim} target={target} inspect={()=>choose(selected,true)}/>}
          {replay && <button onClick={()=>start({mission})}>{zh?'离开回放':'Exit replay'}</button>}
        </div>
        <div className="wing plaque">
          {!replay&&<button className="pilot" aria-pressed={game.pilot} onClick={()=>issue(['pilot'])}><Mark name="shield"/>{game.pilot?(zh?'接管':'Take over'):(zh?'托管':'Pilot')}</button>}
          <button className="flight" disabled={!roost} onClick={()=>{choose({kind:'struct',id:roost.id},true)}}>
            <Mark name="dragon"/>{roost?roost.def?.name[l]:zh?'暂无飞龙':'No dragon'}{roost&&arm&&<small>{b.strikes.some(a=>a.from===roost.id)?zh?'出击':'In flight':Math.ceil(Math.max(0,arm.cooldown-roost.clock))+'s'}</small>}
          </button>
        </div>
      </footer>
      {ready && panel==='none' && b.winner===null && (toast||paused||aim||active||replay||game.pilot) &&
        <button className="guide plaque" onClick={()=>{if(paused)pause(false);else if(aim)target(undefined);else if(active)guide()}}>
          {toast || (paused ? zh?'已暂停 · 继续':'Paused · Resume':aim?zh?'点击目标区域 · 取消':'Choose a target · Cancel':replay?zh?'战斗回放':'Replay':active?
            <>{active.text[l]} {active.read?<b>{zh?'继续':'Next'}</b>:active.hold?' ›':''}</>:
            game.enemy.reports.length ? (zh?'敌情 · ':'Enemy · ')+game.enemy.reports.at(-1)!.text[l] : (zh?'副将正在指挥':'Your lieutenant is in command'))}
        </button>}
    </div>
    {clean && <button className="show" aria-label={zh?'显示界面':'Show HUD'} onClick={()=>hide(false)}><Mark name="eye"/></button>}
    {!ready && <div className="veil"><section><h1>{zh?'飞龙军团':'Flying Dragon Legion'}</h1><p>{error|| (zh?'正在集结军团…':'Mustering the legions…')}</p>
      {error&&<button onClick={()=>{webgl(true);choice(0)}}>{zh?'使用兼容画质':'Compatibility mode'}</button>}</section></div>}
    {panel!=='none'&&<Console {...{game,lang:l,language,quality,choice,save,panel,menu,start,embed,compat,webgl}} actual={level} replay={!!replay}
      backend={view.current?.engine.isWebGPU?'WebGPU':'WebGL2'} fps={fps.current} close={()=>setPanel('none')}/>}
    {finished && b.winner!==null && <Result {...{game,lang:l,start,next}} replay={!!replay} tape={replay?tape:game.orders()}/>}
  </main>
}
