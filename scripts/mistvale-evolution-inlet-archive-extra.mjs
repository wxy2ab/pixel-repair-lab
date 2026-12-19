// Rebuild a read-only projection against a fixed archive cut. Never append a
// provisional visit to an earlier result: every join starts from the base.
import assert from 'node:assert/strict'
import {existsSync,readdirSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {archive,latest} from './mistvale-evolution-inlet-archive-index.mjs'
import {rootOf,count,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {combine} from './mistvale-evolution-inlet-contact-index.mjs'
import {summarize} from './mistvale-evolution-inlet-coverage.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as unwon,missing,waves} from './mistvale-evolution-inlet-unwon.mjs'
import {root as windows,handoff,rollup} from './mistvale-evolution-inlet-supply-window.mjs'
import {root as paths,load} from './mistvale-evolution-inlet-supply-paths.mjs'
import {root as duration,allocate} from './mistvale-evolution-inlet-supply-duration.mjs'

const eq=assert.deepEqual
const variety=rootOf('variety')
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
export const root=join(home,'..','inlet-archive','extra')
const size=(dir,prefix)=>count(readdirSync(dir),prefix+'-')
const seatKey=(i,seat)=>i+'/'+seat
const safe=n=>assert.ok(Number.isSafeInteger(n)&&n>=0)
function spec(dir){
  const p=get(dir,'plan')
  eq([p.split,p.revision],['search',dir.slice(-64)])
  return p
}
function play(dir,key,map,seat,label,y,link){
  assert.match(label,/^[a-z0-9-]+$/i)
  assert.ok(map.seats.includes(seat))
  const t=verified(dir,key,map,seat,label),{data,orders}=t.one
  eq([t.link,t.receipt.n,t.receipt.repairs,terminal(data,seat)],[link,data.trace.length,0,y])
  verifyTrace(data)
  for(const a of orders[seat])eq(data.trace[a.offset],[seat,a.round,a.action])
  return t.one
}

// Validate a partial wave in the original arm-then-seat order. A successful
// seat drops out only after the last arm of that wave has been processed.
export function rescuePage(n,proof,map,group,rows,limit,closed){
  safe(limit)
  const {i}=map,dir=join(unwon,String(i)),p=get(dir,'plan')
  eq(p,{revision:unwon.slice(-64),i,n,input:digest(proof),waves:waves(group),split:'search'})
  const key=digest(p),trials=[]
  const history=rows.map(t=>Object.entries(t.results).map(([label,y])=>({
    y,label,link:t.links[label],stream:'variety',page:n})))
  const ref=verified(join(variety,''+i),proof.key,map,null,'base')
  verifyTrace(ref.one.data)
  for(const t of rows)eq([ref.link,terminal(ref.one.data,t.seat)],[t.links.base,t.results.base])
  let pending=map.seats
  loop:for(const [wave,labels] of p.waves.entries()){
    for(const arm of labels)for(const seat of pending){
      if(trials.length===limit){assert.ok(!closed,'Truncated closed rescue wave');break loop}
      const t=get(dir,'trial-'+(trials.length+1)),{y,link}=t
      const prior=history[seat].find(a=>a.y.hash===y.hash)
      eq([t.i,t.seat,t.wave,t.arm,t.duplicate],[i,seat,wave,arm,prior?.label??null])
      const one=play(dir,key,map,seat,arm,y,link)
      eq([one.data.combat,one.orders[seat].length],[ref.one.data.combat,t.commands])
      trials.push(t)
      history[seat].push({label:arm,y,link,stream:'unwon',page:n})
    }
    pending=pending.filter(s=>!history[s].some(t=>t.y.win))
    if(!pending.length)break
  }
  eq(trials.length,limit)
  const unique=trials.filter(t=>!t.duplicate).length
  const summary={key,pending,trials:limit,unique,records:history.map(h=>indexSeat(h))}
  if(closed)eq(summary,get(dir,'summary'))
  return {trials,result:{key,pending,trials:limit,unique,hash:digest(summary)}}
}

function rescues(cut,add,table){
  const u=spec(unwon)
  eq(u.input,digest(spec(variety)))
  let chain=digest(u),previous=u.input
  const totals={maps:0,solved:0,seats:0,wins:0,trials:0,unique:0},selected=[]
  for(let n=1;n<=cut.maps+Number(cut.partial>0);n++){
    const name='map-'+n,closed=n<=cut.maps
    const proof=get(variety,name),i=proof.i
    safe(i)
    const d=join(variety,''+i),plan=get(d,'plan'),{map,group}=plan,rows=get(d,'rows')
    eq([proof.j,proof.chain,proof.key,plan.split,plan.chain,map.i,digest(rows),rows.map(t=>t.seat)],
      [n-1,previous,digest(plan),'search',previous,i,proof.hash,map.seats])
    previous=digest(proof)
    const p=closed?get(unwon,name):null
    const entry={n,i,chain,previous,selected:missing(rows)}
    if(entry.selected){
      for(const row of rows){
        const base=table.get(seatKey(i,row.seat))
        for(const [label,y] of Object.entries(row.results))assert.ok(base.attempts.some(t=>
          t.stream==='variety'&&t.page===name&&t.label===label&&t.hash===y.hash&&t.link===row.links[label]))
      }
      const {trials,result}=rescuePage(n,proof,map,group,rows,closed?p.result.trials:cut.partial,closed)
      if(closed)eq(size(join(unwon,''+i),'trial'),result.trials)
      for(const [j,t] of trials.entries())add(map,t.seat,'unwon','trial-'+(j+1),t.arm,t.y,t.link)
      selected.push({n,i,closed,count:trials.length,seal:digest(trials)})
      entry.result=result
      totals.maps++
      totals.seats+=map.players
      totals.wins+=map.players-result.pending.length
      totals.solved+=Number(result.pending.length<map.players)
      totals.trials+=result.trials
      totals.unique+=result.unique
    }else assert.ok(closed)
    if(closed){
      entry.totals=totals
      eq(entry,p)
      chain=digest(p)
    }
  }
  return {chain,selected}
}

// Aliases are explicit counterfactual choices. They do not imply new games.
export function checkAliases(row,expected){
  eq(row.choices,expected)
  const played=[]
  const allowed=new Set(['single','long'])
  for(const [mode,t] of Object.entries(expected)){
    assert.ok(row.results[mode]&&row.links[mode])
    if(t.source===mode){played.push(mode);allowed.add(mode)}
    else{
      assert.ok(allowed.has(t.source))
      eq([row.links[mode],row.results[mode]],[row.links[t.source],row.results[t.source]])
    }
  }
  eq(played,row.played)
  return played
}

function supply(cut,add,table){
  const w=spec(windows),d=spec(duration),ps=spec(paths),b=get(paths,'summary')
  eq([ps.source,b.spec,d.windows,d.paths,w.jobs.length,d.groups.length],
    [digest(w),digest(ps),digest(w),digest(b),168,99])
  const jobs=w.jobs.map((t,j)=>({...t,n:j+1}))
  eq(d.groups,[...Map.groupBy(jobs,t=>t.i).values()])
  assert.ok(cut.visits<=jobs.length&&cut.duration<=d.groups.length)
  let chain=digest(w),durationChain=digest(d),done=0
  const receipts=[],rows=[],comparisons=[]
  for(let n=1;n<=cut.visits;n++){
    const name='visit-'+n,p=get(windows,name),dir=join(windows,'job-'+n),job=w.jobs[n-1]
    const {i,seat,arm}=job,{map,ref}=load(job),{row}=p
    const meta=get(dir,'plan')
    eq(meta,{split:'search',chain,job,ref:ref.link})
    eq([p.key,p.chain,row.i,row.seat,row.arm,Object.keys(row.results),row.links.long,row.results.long],
      [digest(meta),chain,i,seat,arm,['long','single','adaptive'],ref.link,terminal(ref.one.data,seat)])
    assert.ok(table.get(seatKey(i,seat)).attempts.some(t=>t.stream==='grid'&&t.link===ref.link&&t.hash===row.results.long.hash))
    verifyTrace(ref.one.data)
    for(const label of ['single','adaptive']){
      const y=row.results[label],link=row.links[label]
      const one=play(dir,p.key,map,seat,label,y,link)
      eq(handoff(ref.one,one,seat,label),row.stop[label])
      add(map,seat,'supply-window',name,label,y,link)
    }
    eq(row.stop.single.round,6)
    rows.push(row)
    const samples=indexSeat(Object.entries(row.results).map(([label,y])=>({
      stream:'supply-window',page:name,label,y,link:row.links[label]})))
    eq([p.samples,p.stats],[samples,rollup(rows)])
    chain=digest(p)
    receipts.push(chain)
    comparisons.push({n,...row})
  }
  for(let index=1;index<=cut.duration;index++){
    const name='map-'+index,page=get(duration,name),ticket=get(duration,'ticket-'+index),group=d.groups[index-1]
    eq([ticket.chain,ticket.index,ticket.picks.length,page.index,page.chain,page.key,page.group.length],
      [durationChain,index,group.length,index,durationChain,digest(ticket),group.length])
    for(const [j,item] of group.entries()){
      const {n,...job}=item,{seat,i,arm}=job,{map,ref}=load(job)
      eq(n,++done)
      const row=page.group[j],w=rows[n-1],p=get(paths,'path-'+n)
      const {choices,played,results,links,samples,...pick}=row
      eq([digest(p),p.job,p.link,p.path[0].round],[b.pages[n-1],job,ref.link,6])
      eq([pick,pick.i,pick.seat,pick.arm,pick.n,pick.prior,pick.x],
        [ticket.picks[j],i,seat,arm,n,ref.link,p.path[0].x])
      for(const mode of ['long','single','adaptive'])eq([links[mode],results[mode]],[w.links[mode],w.results[mode]])
      eq(Object.keys(results).sort(),['adaptive','cover','long','reserve','single'])
      const actual=checkAliases(row,allocate(p.path,row.order))
      for(const mode of actual){
        const one=play(join(duration,'job-'+n),page.key,map,seat,mode,results[mode],links[mode])
        const stop=handoff(ref.one,one,seat,mode),t=choices[mode]
        eq([stop.round??null,stop.reason],[t.round,t.stop??'complete'])
        const seen=one.observations.filter(e=>e.value.stage==='handoff')
        eq(seen.map(e=>[e.offset,e.value.round,e.value.x]),p.path.filter(e=>!t.round||e.round<=t.round)
          .map(e=>[e.offset,e.round,e.x]))
        add(map,seat,'supply-duration',name,mode,results[mode],links[mode])
      }
      eq(samples,indexSeat(Object.entries(results).map(([label,y])=>({label,y,link:links[label],
        stream:label==='long'?'grid':['adaptive','single'].includes(label)?'supply-window':'supply-duration',page:n}))))
      Object.assign(comparisons[n-1],{duration:index,choices,played,results,links})
    }
    eq(page.prior,receipts[done-1])
    durationChain=digest(page)
  }
  return {chain,durationChain,comparisons,done}
}

function capture(cap){
  const maps=Math.min(size(unwon,'map'),cap)
  let partial=0
  if(maps<cap){
    const i=get(variety,'map-'+(maps+1)).i
    safe(i)
    const dir=join(unwon,''+i)
    if(existsSync(join(dir,'plan.json')))partial=size(dir,'trial')
  }
  return {maps,partial,duration:size(duration,'map'),visits:size(windows,'visit')}
}
export function project({base=latest(),cut}={}){
  const data=archive({mode:'read',key:base}),cap=data.summary.counts.variety
  cut??=capture(cap)
  for(const k of ['maps','partial','visits','duration'])safe(cut[k])
  assert.ok(cut.maps+Number(cut.partial>0)<=cap)
  const table=new Map(data.records.map(r=>[seatKey(r.i,r.seat),r])),terrain=new Map(data.maps.map(m=>[m.i,m.terrain]))
  const stats=Object.fromEntries(['unwon','supply-window','supply-duration'].map(k=>[k,
    {attempts:0,unique:0,wins:0,rescued:0}]))
  const additions=[]
  function add(map,seat,stream,page,label,y,link){
    const key=seatKey(map.i,seat),row=table.get(key)
    eq(terrain.get(map.i),map.terrain)
    assert.ok(row&&!row.attempts.some(a=>a.link===link),'Repeated game receipt')
    const next=combine(row,[{stream,page,label,y,link}]),a=next.attempts.at(-1)
    const r=stats[stream]
    r.attempts++
    r.unique+=a.weight
    r.wins+=y.win?a.weight:0
    r.rescued+=Number(!row.frontier.length&&!!next.frontier.length)
    additions.push({i:map.i,seat,...a,y})
    table.set(key,next)
  }
  const rescue=rescues(cut,add,table)
  const {chain,durationChain,comparisons,done}=supply(cut,add,table)
  const records=[...table.values()],pending=records.filter(r=>!r.frontier.length).map(r=>[r.i,r.seat])
  const plan={revision,split:'search',usage:'offline-only',base,cut,rescue,chain,durationChain,
    additions:digest(additions),comparisons:digest(comparisons)}
  const summary={key:digest(plan),base,cut,byStream:stats,windowOnly:cut.visits-done,
    aliases:2*done-stats['supply-duration'].attempts,stats:summarize(records),records:digest(records),pending:digest(pending)}
  eq(summary.stats.maps,data.summary.stats.maps)
  return {...data,plan,records,pending,summary,comparisons,additions}
}
export function snapshot(key){
  if(key)assert.match(key,/^[0-9a-f]{64}$/)
  const stored=key?get(join(root,key),'plan'):null
  const data=project(stored??{}),dir=join(root,data.summary.key)
  if(key)eq(data.summary.key,key)
  for(const k of ['plan','additions','comparisons','pending','summary'])save(dir,k,data[k],!!key)
  return data.summary
}
if(import.meta.main){
  const [mode,key,...rest]=process.argv.slice(2)
  assert.ok(!rest.length&&(!mode||mode==='--snapshot'&&!key||mode==='--verify'&&key))
  console.log(JSON.stringify(mode?snapshot(key):project().summary))
}
