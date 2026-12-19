// Read closed SEARCH receipts only. The repaired purchase producer is pinned
// directly. Never take the alphabetically first directory or discover a model.
import assert from 'node:assert/strict'
import {existsSync,readdirSync} from 'node:fs'
import {join,relative} from 'node:path'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {count,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {arms,index,pick,summarize} from './mistvale-evolution-inlet-ground-play.mjs'
import {programs} from './mistvale-evolution-inlet-ground-rescue.mjs'
import {score,menu as retime} from './mistvale-evolution-inlet-ground-retime.mjs'
import {menu as line} from './mistvale-evolution-inlet-ground-line.mjs'

const eq=assert.deepEqual
export const revisions=Object.freeze({
  play:'0e1a588b0e44bec1a9ff4b720d9f057d40ac1a2e5fa43d2c0e794a2e7996a297',
  rescue:'0f4252a2eaf723bd7f6f32618c2fdd0d554555dfde584fe54cd470d86d58bc77',
  retime:'7fd9fded4b090e8cbc32c58736a0f3f44ca2ad7341e2adcc6fbaa3b69a7c3c6f',
  line:'ceb78d1ba158ab3105589541694876705fc7a5a269537a2720a4c1455db3022d',
  counter:'caa8109d5939caea01a6a4f480b7a041175df43966f0c5ba64f8b3cdab9159cd'
})
const folder=k=>join(home,'ground-'+k,revisions[k])
const bank=join(home,'../inlet-ground-bank','872f9076b5948d4094ed1b7f7bd8782fcb57cb1deb02596f6f8c2a33bd0b14ad')
const plans={play:'0f889ea0000172819dea93c5d4e47a207e6b935768798afd9d8cd02c5e24b162',
  rescue:'c1a6f924b6501088b7aa686cc516d32facec9b096cafbd89b1c5537d5142f339',
  retime:'6be03c1a7211c9e2b51ff751ed82218b7905d978bce2e2fb8570b0bddcf0157c',
  line:'cae820534ead24fdf4b549a2d8880c19382291116f4ce6cd0ec17310afa139ef',
  counter:'5d92c81cf32879bd34fc7b3071a38c14acf05ca045726b4a81a06835f595c0ec'}
const summaries={retime:'b82e1939da6f6ed2d5d20b0d781aa5311a50d0912c7cccd37f8a3d51d0bea20e',
  line:'0db19a0ac79a7eb2a5dfd7e026331d7fe03dcd8d0a653a9a6e50cd3b95ccb2e7',
  counter:'22c88e32d9629717a549aa45a416ebcb3712f060e3a2ec4c6ee5c345a2d8fc65'}
function spec(k){
  const p=get(folder(k),'plan')
  eq([p.revision,p.split,digest(p)],[revisions[k],'search',plans[k]])
  return p
}
export function capture(){
  const rescue=count(readdirSync(folder('rescue')),'pair-')
  const maps=count(readdirSync(folder('play')),'map-')
  let closed=0
  while(2*closed+2<=maps&&existsSync(join(folder('play'),'pair-'+(closed+1),'closed.json')))closed++
  return {maps,closed,rescue,
    playFinal:closed===12&&existsSync(join(folder('play'),'summary.json')),
    rescueFinal:rescue===12&&existsSync(join(folder('rescue'),'summary.json'))}
}
export function bounds({maps,closed,rescue,playFinal=false,rescueFinal=false}){
  assert.ok([maps,closed,rescue].every(Number.isSafeInteger)&&maps<=24&&closed*2<=maps&&maps<=closed*2+2)
  assert.ok(rescue>=2&&rescue<=closed)
  assert.ok(typeof playFinal==='boolean'&&typeof rescueFinal==='boolean')
  assert.ok((!playFinal||closed===12)&&(!rescueFinal||rescue===12))
}
function validateBank(p){
  const b=get(bank,'manifest'),s=get(bank,'verified')
  eq([digest(b),s.key,s.maps,b.maps.length,b.split,b.revision,p.arms,p.seats],
    [p.bank,p.bank,24,24,'search',bank.slice(-64),arms,b.maps.map(m=>[m.i,m.seat])])
  for(const f of [m=>m.i,m=>m.terrain,m=>m.config.seed])eq(new Set(b.maps.map(f)).size,24)
  for(const [j,m] of b.maps.entries()){
    const {seed,...c}=m.config
    assert.ok(seed>0&&seed<0x80000000&&m.seats.includes(m.seat))
    eq([m.players,m.seats],[c.sides,c.races.map((_,j)=>j)])
    if(j%2===0)continue
    const q=b.maps[j-1],{seed:other,...base}=q.config
    eq([base,q.seat,q.from,q.group],[c,m.seat,m.from,m.group])
    assert.ok(other!==seed&&m.density-q.density>=.1)
  }
  return b.maps
}

// Store the exact file path relative to inlet, request parameters and link.
// The physical baseline is played for all seats but scored only on map.seat.
function take(s,k,page,dir,key,row,q,control='base'){
  const {map,trials}=s,{seat}=map,{arm}=row
  assert.match(arm,/^[a-z0-9-]+$/)
  const actor=arm==='base'?null:seat
  const {one,receipt,link}=verified(dir,key,map,actor,arm),{data,orders}=one
  const y=terminal(data,seat),base=trials[0]?.one.data??data
  eq([link,data.combat,receipt.n,receipt.hash,receipt.repairs,y],
    [row.link,base.combat,data.trace.length,data.hash,0,row.y])
  verifyTrace(data)
  let last=-1
  for(const a of orders[seat]){
    assert.ok(a.offset>last)
    eq(data.trace[a.offset],[seat,a.round,a.action])
    last=a.offset
  }
  const ref=trials.find(t=>t.arm===control)
  assert.ok(actor===null||ref)
  const diff=difference(data.trace,ref?.one.data.trace??data.trace)
  if(diff)eq(diff.now[0],seat)
  const novel=!trials.some(t=>t.y.hash===y.hash)
  const file=relative(home,path(dir,map,actor,arm)).replaceAll('\\','/')
  assert.ok(!file.startsWith('..')&&!trials.some(t=>t.link===link||t.arm===arm))
  trials.push({stream:'ground-'+k,page,label:arm,arm,link,y,one,q,control:ref?.link??null,
    replay:{file,key,actor},novel,diff})
  return {y,one,diff,novel}
}
function primary(m,n,key,model){
  const pair=Math.ceil(n/2),dir=join(folder('play'),'pair-'+pair,''+m.i)
  const data=get(dir,'data'),s={n,pair,map:m,trials:[],model}
  eq(data.rows.map(t=>t.arm),arms)
  for(const row of data.rows){
    const {arm,link}=row,[program,mode]=arm.split('-')
    const limited=!!m.config.townLimits?.actions
    const q=arm==='base'?{}:{program,mode,limited,start:limited?5:2,until:limited?12:9}
    const {one,diff,y}=take(s,'play','map-'+n,dir,key,row,q)
    if(diff)assert.ok(diff.now[1]>=q.start)
    const os=one.orders[m.seat],hires=os.filter(t=>t.action.kind==='hireHero').map(t=>t.round)
    const stop=one.observations.find(t=>t.value.stage==='handoff'&&t.value.stop)?.value??null
    eq(row,{arm,link,y,diff,orders:os.length,hires,stop})
    eq(row,get(dir,arm))
  }
  const trace=k=>s.trials.find(t=>t.arm===k).one.data.trace
  for(const k of ['guild','line'])eq(data.forks[k],difference(trace(k+'-reserve'),trace(k+'-cover')))
  s.start=index(n,m,data.rows)
  return {s,data}
}
function play(cut){
  const p=spec('play'),maps=validateBank(p)
  const sessions=[],history=[],pairs=[],totals={}
  let chain=digest(p)
  for(let i=1;i<=Math.ceil(cut.maps/2);i++){
    const dir=join(folder('play'),'pair-'+i),plan=get(dir,'plan'),key=digest(plan)
    const group=maps.slice(i*2-2,i*2),model=pick(history,group[0].config),pages=[]
    eq(pick(history,group[1].config),model)
    eq(plan,{split:'search',maps:group,model,chain})
    for(const m of group){
      if(sessions.length===cut.maps)break
      const n=sessions.length+1,{s,data}=primary(m,n,key,model)
      const page={chain,key,n,index:s.start,forks:data.forks,hash:digest(data)}
      eq(page,get(folder('play'),'map-'+n))
      pages.push(page);sessions.push(s);chain=digest(page)
    }
    if(i>cut.closed)continue
    const stats=summarize(model,pages)
    for(const [k,x] of Object.entries(stats))totals[k]=(totals[k]??0)+x
    eq(get(dir,'closed'),{chain,key,stats,totals})
    chain=digest(get(dir,'closed'))
    pairs.push(chain)
    history.push(...pages.map(t=>({i:t.index.i,x:model.x,results:[t.index.results]})))
  }
  if(cut.playFinal)eq(get(folder('play'),'summary'),{chain,totals})
  return {sessions,pairs,chain,bank:p.bank}
}
function rescue(cut,base){
  const spec0=spec('rescue')
  eq(spec0.source,plans.play)
  const totals={maps:0,unresolved:0,trials:0,unique:0,rescued:0},seals=[]
  let chain=digest(spec0)
  for(let j=1;j<=cut.rescue;j++){
    const name='pair-'+j,previous=base.pairs[j-1],records=[]
    for(const s of base.sessions.slice(j*2-2,j*2)){
      const {map,start}=s,{seat,i}=map,menu=programs(start),dir=join(folder('rescue'),name,''+i)
      const ticket={chain,previous,map,menu,hashes:start.record.traces.map(t=>t.hash),split:'search'}
      eq(ticket,get(dir,'plan'))
      const key=digest(ticket)
      const trials=menu.map((q,z)=>{
        const arm=q.family+'-'+z,row=get(dir,arm),{link}=row
        const {y,one,diff,novel}=take(s,'rescue',name,dir,key,row,q)
        eq(row,{i,seat,arm,q,link,y,diff,orders:one.orders[seat].length,unique:novel})
        return row
      })
      s.rescue=trials
      records.push({i,seat,key,trials})
      totals.maps++;totals.unresolved+=Number(!!menu.length)
      totals.trials+=trials.length
      totals.unique+=trials.filter(t=>t.unique).length
      totals.rescued+=Number(trials.some(t=>t.y.win))
    }
    const report=get(folder('rescue'),name)
    eq(report,{chain,previous,records,totals})
    chain=digest(report)
    seals.push(chain)
  }
  if(cut.rescueFinal)eq(get(folder('rescue'),'summary'),{chain,totals})
  return seals
}

function finish(k,summary){
  eq(get(folder(k),'summary'),summary)
  eq(digest(summary),summaries[k])
}
function extend(k,s,prior,proposals){
  const {i,seat}=s.map,dir=join(folder(k),''+i)
  const results=[]
  for(const [j,q] of proposals.entries()){
    const arm=(k==='line'?'hold':q.kind)+'-'+j,row=get(dir,arm),{link}=row
    const {one,y,novel}=take(s,k,'summary',dir,plans[k],row,q)
    const effect=score([...prior,...results.map(r=>r.y)],y),orders=one.orders[seat].length
    eq(row,{i,seat,arm,link,q,y,effect,novel,orders})
    results.push(row)
  }
  return results
}
function retries(base,seals){
  const r=spec('retime'),l=spec('line'),c=spec('counter')
  eq([r.parent,l.parent,c.parent],[seals[1],summaries.retime,plans.line])
  const rows=[],pages=[],results=[]
  let n=0
  for(const s of base.sessions.slice(0,4)){
    if(!s.rescue.length)continue
    const {map,start,trials}=s,{i,seat}=map,combat=trials[0].one.data.combat
    const existing=[...start.record.traces,...s.rescue.map(t=>t.y)],proposals=retime(start.results.base,s.rescue)
    eq(r.jobs[rows.length],{map,combat,existing,proposals})
    const entries=extend('retime',s,existing,proposals)
    const past=[...existing,...entries.map(t=>t.y)]
    const {traces,frontier}=indexSeat(past.map(y=>({y})))
    rows.push({i,seat,entries,frontier,unique:traces.length})
    eq(rows.at(-1),get(join(folder('retime'),''+i),'closed'))
    if(frontier.length)continue
    const moves=line(past[0].rounds)
    eq(l.jobs[pages.length],{map,combat,past,proposals:moves})
    const holds=extend('line',s,past,moves)
    pages.push({i,seat,trials:holds})
    if(holds.some(t=>t.y.win))continue
    const job=c.jobs[n++],{choices}=job,hashes=[...past,...holds.map(t=>t.y)].map(t=>t.hash)
    eq(job,{map,combat,choices,hashes})
    for(const [j,p] of choices.entries()){
      const ref=holds.find(t=>t.arm===p.parent)
      eq([ref.link,ref.q,ref.novel],[p.link,p.q,true])
      const arm='counter-'+j,dir=join(folder('counter'),''+i),row=get(dir,arm),{link}=row
      const {y,novel,diff}=take(s,'counter','summary',dir,plans.counter,row,p,p.parent)
      if(diff)assert.ok(diff.now[1]>=p.at)
      eq(row,{i,seat,arm,p,diff,y,link,novel})
      results.push(row)
    }
  }
  eq([r.jobs.length,l.jobs.length,c.jobs.length],[rows.length,pages.length,n])
  finish('retime',{key:plans.retime,rows})
  finish('line',{key:plans.line,pages})
  finish('counter',{stamp:plans.counter,results})
}
export function load(cut=capture()){
  bounds(cut)
  const base=play(cut),seals=rescue(cut,base),{sessions,bank,chain,pairs}=base
  retries(base,seals)
  eq(sessions.slice(0,4).map(s=>new Set(s.trials.map(t=>t.y.hash)).size),[13,13,30,3])
  return {cut,proof:{bank,revisions,plans,summaries,play:chain,pairs,rescue:seals},sessions}
}
