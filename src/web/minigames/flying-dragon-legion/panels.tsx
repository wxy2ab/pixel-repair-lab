import React, { useState } from 'react'
import { MAPS, W, H } from './maps'
import { GENERALS } from './generals'
import { campaignInfo, campaignLevel } from './campaign'
import { BANDS, TWISTS, type FreeSetup } from './levels'
import { startExpedition, choices } from './expedition'
import { readSave, writeSave } from './save'
import { HONORS, readBook, mapSecret, claim, equip, SLOTS } from './honors'
import { clock, SIDES } from './text'
import { loadTape, type Tape, type Sortie } from './sortie'
import { Mark } from './marks'
import type { Launch } from './Legion'
type Language='zh'|'en'
export type Panel='none'|'settings'|'campaign'|'free'|'honors'
type Start=(launch:Launch)=>void
export function Console({game,lang:l,language,quality,actual,choice,backend,fps,save,panel,menu,start,close,embed,compat,webgl,replay}:{
  game:Sortie; lang:Language; language:(l:Language)=>void;quality:number;actual:number;choice:(q:number)=>void
  backend:string;fps:number;save:()=>void;panel:Panel;menu:(tab:Panel)=>void;start:Start;close:()=>void;embed:boolean
  compat:boolean; webgl:(toggle:boolean)=>void; replay:boolean
}) {
  const zh=l==='zh', {spec,general,battle:b}=game
  const tabs={settings:zh?'战局':'Battle',campaign:zh?'战役':'Campaign',free:zh?'自由对战':'Skirmish',honors:zh?'荣誉':'Honors'}
  const [free,set]=useState<FreeSetup>(()=>readSave().free)
  const [seed,setSeed]=useState(2026)
  const [officer,pick]=useState('')
  const [book,update]=useState(readBook)
  const [log,reload]=useState(()=>[loadTape('manual'),loadTape('auto'),loadTape('replay')])
  const levels=readSave().levels
  const names=zh?['低','中','高','极高']:['Low','Medium','High','Ultra']
  const scale=b.config.metresPerCell??2
  const labels=zh?['训练','蓝军 · 攻城','红军 · 守城','支线','挑战']:['Training','Blue · Attack','Red · Defend','Side missions','Trials']
  const startFree=()=>{
    writeSave({free})
    start({mission:{free,seed,general:officer}})
  }
  return <div className="veil"><section>
    <nav>{Object.entries(tabs).map(([key,text])=><button key={key} onClick={()=>menu(key as Panel)} aria-pressed={key===panel}>{text}</button>)}
      <button className="exit" aria-label={zh?'关闭':'Close'} onClick={close}><Mark name="close"/></button>
    </nav>
    {panel==='settings' && <>
      <h2>{spec.name[l]} · {b.field.map.name[l]}</h2>
      <p>{spec.story[l]}</p>
      <p>{zh?'敌将':'Opponent'} · {general.name[l]}　{general.counter[l]}</p>
      <p>{b.config.twist&&TWISTS[b.config.twist].tip[l]}　{W*scale} × {H*scale} m · {backend} · {fps} FPS</p>
      <div className="row"><button className="buy" onClick={close}>{zh?'返回战场':'Back to battle'}</button>
        <button onClick={()=>start({mission:game.mission})}>{zh?'重新开始':'Restart'}</button>
        {!replay&&<button onClick={()=>{save();reload([loadTape('manual'),log[1],log[2]]);close()}}>{zh?'保存战局':'Save game'}</button>}
        <button onClick={()=>language(zh?'en':'zh')}>{zh?'English':'中文'}</button>
        <button onClick={()=>void (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.())}>{zh?'全屏':'Fullscreen'}</button>
        {!embed&&location.search.includes('from=minigames')&&<a href="../../#minigames/full">{zh?'返回小游戏':'All mini games'}</a>}
      </div>
      <h3>{zh?'画质':'Graphics'}</h3>
      <div className="row">{[zh?'自动 · '+names[actual]:'Auto · '+names[actual],...names].map((name,i)=>
        <button key={i} aria-pressed={quality===i-1} onClick={()=>choice(i-1)}>{name}</button>)}
        <button aria-pressed={compat} onClick={()=>webgl(!compat)}>{zh?'强制 WebGL2':'Force WebGL2'}</button></div>
      <div className="row">{log.map((t,i)=>t&&<button key={i} onClick={()=>start({mission:t.mission,tape:t,replay:i===2})}>
        {(zh?['手动存档','自动存档','上一局回放']:['Manual save','Autosave','Last replay'])[i]} · {clock(t.tick/15)}</button>)}</div>
      <p>{zh?'滚轮缩放，拖拽或 WASD 平移。右键拖动可旋转和俯仰，双击聚焦。触屏双指缩放、旋转。数字 1–5 切换视角，5 自动跟拍战况，H 隐藏界面，空格暂停，G 托管，F 变速。':
        'Wheel to zoom. Drag or WASD to pan. Right-drag to rotate and tilt. Double-tap to focus. Pinch or twist with two fingers. 1–5 views (5 follows the biggest battle), H hide UI, Space pause, G pilot, F speed.'}</p>
    </>}
    {panel==='campaign' && <>
      <p>{zh?'摧毁敌方核心取胜。保留七成耐久、限时取胜各加一星。':'Take the enemy keep. Earn extra stars for retaining 70% health and beating the time target.'}</p>
      <div className="row">{['north','whale','nest'].map((id,i)=>{
        const label=HONORS.find(h=>h.id===id)!.name[l]
        return <button key={id} title={label} aria-pressed={!!book.secrets[id]} onClick={()=>{mapSecret(id);update(readBook())}}>
          {['Ⅰ ✦','Ⅲ ≋','Ⅴ ◇'][i]} · {book.secrets[id]?label:campaignInfo(6+10*i).title[l]}</button>
      })}</div>
      {[1,6,31,56,66].map((from,index)=><div key={from}><h3>{labels[index]}</h3><div className="stages">
        {Array.from({length:[5,25,25,10,10][index]},(_,i)=>{
          const n=i+from, info=campaignInfo(n),level=campaignLevel(n)
          return <button key={n} title={info.story[l]} aria-pressed={spec.n===n} onClick={()=>{
            if(embed)window.parent.postMessage({game:'flying-dragon-legion',type:'stage',level:spec.n,scenario:n},'*')
            else start({mission:{n}})
          }}>{n} · {level.name[l]}<small>{levels[n]?'★'.repeat(levels[n].stars)+' · ':''}{BANDS[level.band][l]} · {clock(level.par)}</small></button>
        })}
      </div></div>)}
    </>}
    {panel==='free' && <>
      <h2>{zh?'部署军团':'Deploy your legion'}</h2>
      <div className="row">
        {SIDES.map((s,i)=><button key={i} aria-pressed={free.side===i} onClick={()=>{set({...free,side:i?1:0});pick('')}}>{s[l]}</button>)}
        <button aria-pressed={free.mass===true} onClick={()=>set({...free,mass:free.mass!==true})}>{zh?'千人会战 · 各 510 人':'Mass battle · 510 per side'}</button>
        <button aria-pressed={free.mass===3000} onClick={()=>set({...free,mass:free.mass!==3000?3000:false})}>{zh?'三千人决战 · 各 1,500 人':'Grand battle · 1,500 per side'}</button>
        <button aria-pressed={free.mirror} onClick={()=>set({...free,mirror:!free.mirror})}>{zh?'镜像':'Mirror'}</button>
      </div>
      <div className="row">
        <select value={free.map} onChange={e=>set({...free,map:e.target.value})}>{MAPS.map(m=><option key={m.id} value={m.id}>{m.name[l]}</option>)}</select>
        <select value={free.band} onChange={e=>set({...free,band:e.target.value as FreeSetup['band']})}>{(['easy','medium','hard','expert'] as const).map(k=><option key={k} value={k}>{BANDS[k][l]}</option>)}</select>
        <select value={free.twist} onChange={e=>set({...free,twist:e.target.value as FreeSetup['twist']})}><option value="none">{zh?'晴朗':'Clear'}</option>
          {Object.entries(TWISTS).map(([key,t])=><option key={key} value={key}>{t.name[l]}</option>)}</select>
        <select value={officer} onChange={e=>pick(e.target.value)}><option value="">{zh?'自动选择敌将':'Auto commander'}</option>
          {GENERALS.filter(g=>g.side!==free.side).map(g=><option key={g.id} value={g.id}>{g.name[l]} · {g.title[l]}</option>)}</select>
        <label>{zh?'种子':'Seed'} <input type="number" min={1} value={seed} onChange={e=>setSeed(Number(e.target.value)>>>0)}/></label>
      </div>
      <p>{MAPS.find(m=>m.id===free.map)?.note[l]}　{free.twist!=='none'&&TWISTS[free.twist].tip[l]}</p>
      <div className="row"><button className="buy" onClick={startFree}>{zh?'开始对战':'Start battle'}</button>
        <button onClick={()=>start({mission:{run:startExpedition({side:free.side,seed,band:free.band,terrain:'random',lanes:2})}})}>{zh?'随机地形远征':'Expedition · random terrain'}</button></div>
    </>}
    {panel==='honors'&&<>
      <h2>{zh?'军团荣誉':'Legion honors'} · {Object.keys(book.unlocked).length} / {HONORS.length}</h2>
      <small>{zh?'装备外观从下一场战斗生效。':'Equipped colors appear from the next battle.'}</small>
      <div className="stages honors">{[...HONORS].sort((a,b)=>Number(!!book.unlocked[b.id])-Number(!!book.unlocked[a.id])).map(h=>
        <button key={h.id} disabled={!book.unlocked[h.id]} aria-pressed={book.regalia[h.award.slot]?.id===h.id}
          onClick={()=>{claim(h.id);update(equip(h.id))}}>{h.name[l]}
          <small>{h.task[l]} · {Math.min(book.progress[h.id]??0,h.target)}/{h.target}</small>
          <small>{SLOTS[h.award.slot][l]} {book.unlocked[h.id]?(book.regalia[h.award.slot]?.id===h.id?'✓':zh?'装备':'Equip'):''}</small></button>)}
      </div></>}
  </section></div>
}
export function Result({game,lang:l,start,next,replay,tape}:{game:Sortie;lang:Language;start:Start;next:()=>void;replay:boolean;tape?:Tape}) {
  const {mission,won,spec,battle:b,trace}=game, zh=l==='zh'
  const line=(key:number,k:number)=>trace.map(row=>row[0]*500/Math.max(1,b.ticks)+','+(88-80*row[key]/k)).join(' ')
  return <div className="veil"><section>
    <h1>{replay&&(zh?'回放 · ':'Replay · ')}{won?zh?'胜利':'Victory':zh?'战败':'Defeat'}　{'★'.repeat(game.stars)}</h1>
    <p>{spec.name[l]} · {clock(b.time)}　{game.failure?.[l] || (won&&spec.n?campaignInfo(spec.n).epilogue[l]:'')}</p>
    <div className="stats">{b.sides.map(s=><div key={s.side}>
      <b>{SIDES[s.side][l]}</b>　{Math.max(0,Math.ceil(s.core.hp/s.core.max*100))}%
      <p>{zh?'出兵':'Trained'} {s.stats.made} · {zh?'阵亡':'Lost'} {s.stats.lost} · {zh?'摧毁':'Razed'} {s.stats.razed}</p>
    </div>)}</div>
    <svg viewBox="0 0 500 96" width="100%" fill="none" strokeWidth="2.5">
      <polyline points={line(2,1)} stroke="#5acfff"/><polyline points={line(3,1)} stroke="#ff7564"/><polyline points={line(1,W)} stroke="#ffd381"/>
    </svg>
    <small>{zh?'蓝红线表示核心耐久，金线表示蓝军推进距离。':'Blue and red show keep health. Gold tracks the blue front.'}</small>
    <p>{game.awards.map(a=>a[l]).join(' · ')}</p>
    <div className="row">
      <button className="buy" onClick={()=>start({mission})}>{zh?'重新开始':'Restart'}</button>
      {tape&&<button onClick={()=>start({mission,tape,replay:true})}>{zh?'战斗回放':'Watch replay'}</button>}
      {won&&spec.n>0&&spec.n<75&&<button onClick={next}>{zh?'下一关':'Next mission'}</button>}
      {won&&'run' in mission&&choices(mission.run).map(c=><button key={c.name.en} title={c.tip[l]} onClick={()=>start({mission:{run:c.next}})}>{c.name[l]}</button>)}
    </div>
  </section></div>
}
