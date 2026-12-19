// Consume only whole, jointly closed SEARCH blocks. No simulator,
// native command execution, map generation, or development data.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,mkdirSync,readFileSync,unlinkSync,writeFileSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {home,alive,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {update as adjust} from './mistvale-evolution-inlet-polish-rank.mjs'
import {first} from './mistvale-evolution-inlet-advance-policy.mjs'
import {advice} from './mistvale-evolution-inlet-outlook-signal.mjs'
import {decide} from './mistvale-evolution-inlet-outlook-rank.mjs'
import {arms as waves,reference} from './mistvale-evolution-inlet-advance-learn.mjs'
import {update,assign,summary as flowStats} from './mistvale-evolution-inlet-advance-roll.mjs'
import {arms as placements,fixed,policy,search,train,report as coverStats} from './mistvale-evolution-inlet-advance-cover.mjs'
import {winners,verifyPrefix,audit} from './mistvale-evolution-inlet-advance-revisit-model.mjs'
import {root,spec,dirs,chains,replay,samplesFor,statistics,readIndex,latest} from './mistvale-evolution-inlet-bastion-index.mjs'

const eq=assert.deepEqual
const exists=(d,k)=>existsSync(join(d,k+'.json'))
const group='leaders/limited/2'
function lock(){
  const file=join(root,'trainer.pid'),pid=String(process.pid)
  mkdirSync(root,{recursive:true})
  if(existsSync(file)){
    assert.ok(!alive(root),'Bastion follower is already running')
    unlinkSync(file)
  }
  writeFileSync(file,pid,{flag:'wx'})
  return ()=>{if(readFileSync(file,'utf8')===pid)unlinkSync(file)}
}
function initialize(){
  const flow=get(dirs.flow,'plan'),cover=get(dirs.cover,'plan'),rv=get(dirs.revisit,'plan')
  const bank=join(home,'../inlet-advance-bank','5148ac67d48ed401c6a7d5d2861585e9b3ab1ac57c3a548d1a67b16810a08522')
  const manifest=get(bank,'manifest'),maps=manifest.duels
  eq([digest(manifest),get(bank,'verified').key,manifest.split,maps.length],[spec.bank,spec.bank,'search',48])
  eq([digest(flow),digest(cover),digest(rv)],[chains.flow,chains.cover,chains.revisit])
  for(const p of [flow,cover])
    eq([p.split,p.engine,p.opponent,p.bank,p.block,p.n,p.seats],['search',flow.engine,flow.opponent,spec.bank,8,48,96])
  eq([flow.arms,flow.reference,cover.arms,cover.fixed,cover.source,rv.source,rv.split,rv.group],
    [waves,reference,placements,fixed,digest(get(dirs.flow,'summary')),chains.flow,'search',group])
  const d=join(home,'advance-fit','43f355c22b8a470577d45636dd34e569532197edb09de620b58184142b846fa5')
  const result=get(d,'result'),model=get(d,'model'),heads=get(d,'heads'),rows=get(d,'records')
  eq([result.split,digest(result),digest(heads),digest(model),digest(rows)],
    ['search',flow.source,result.heads,result.candidate,result.records])
  const seed=get(join(home,'polish','d6b69ef6a1f8d20af811fb266b263464d81623a2656a0c604edb4de5c0937f66'),'visit-530')
  eq(digest(seed),rv.original)
  const totals={aliases:0,routes:0,tried:0,attempts:0,wins:0,accepted:0,changed:0,multiple:0,rounds:0,losses:0}
  return {maps,fit:{result,model,heads,rows},model:seed.model,totals,chain:{...chains},
    flow:{all:[],blocks:[]},cover:{all:[],blocks:[]},records:[],pairs:[],routes:[],samples:[]}
}
function diff(a,b){
  let j=0
  while(j<a.length&&JSON.stringify(a[j])===JSON.stringify(b[j]))j++
  return j===a.length&&j===b.length?null:{offset:j,was:b[j]??null,now:a[j]??null}
}
function compareBlock(state,b,k,scheduled){
  const batch=[],data=[],dir=join(dirs[k],'block-'+b)
  const {all,blocks}=state[k],describe=k==='flow'?flowStats:coverStats
  const models=k==='flow'?update(state.fit,all,blocks):train(all,blocks)
  const ticket=get(dir,'plan'),key=digest(ticket)
  let chain=state.chain[k]
  eq(get(dir,'models'),models)
  eq(ticket,{b,chain,scheduled,models:digest(models)})
  for(const m of scheduled){
    const j=(b-1)*8+m.slot+1,folder=join(dir,''+m.i),row=get(folder,'rows')
    const page=get(dirs[k],'map-'+j)
    eq(page,{chain,key,j,i:m.i,rows:digest(row),stats:describe(row.rows)})
    eq(row.rows.map(t=>[t.i,t.seat]),m.seats.map(s=>[m.i,s]))
    data.push({folder,...row})
    batch.push(...row.rows)
    chain=digest(page)
  }
  const close=get(dirs[k],'closed-'+b),report=describe(batch)
  all.push(...batch);blocks.push(report)
  eq(close,{b,chain,key,report,totals:describe(all)})
  state.chain[k]=digest(close)
  return {key,data,models}
}
function compareSeat(state,b,map,seat,F,C,jobs,pairs){
  const {i,slot}=map,f=F.data[slot],c=C.data[slot],t=f.rows[seat],u=c.rows[seat]
  const {points}=f,heads=state.fit.heads
  eq([points.i,points.terrain,points.base[seat]],[i,map.terrain,t.base])
  const alert=points.points.find(p=>p.seat===seat&&advice(heads.hazard,p.x).alert)
  const trigger=first(heads,points.points,seat),control=t.control,base=t.base
  eq(control.arm,decide(heads.player,alert?.x)==='base'?'base':'previous')
  const picks=assign(state.fit,F.models,trigger,control),fixed={i,seat,base,control,trigger,picks}
  const menu=trigger?.kind==='wave'?waves:[]
  eq(get(join(f.folder,'seat-'+seat),'choices'),{key:F.key,...fixed})
  eq(t,{...fixed,...Object.fromEntries(menu.map(k=>[k,t[k]]))})
  const point=points.points.find(p=>p.round===4&&p.seat===seat),{x}=point
  const cost={live:policy(C.models,x),order:search(C.models,x,base)}
  const before=[base,control.y,...menu.map(a=>t[a].y)]
  const snapshot={i,seat,x,base,prior:control.y,before,picks:cost}
  const choices=get(join(c.folder,'seat-'+seat),'choices'),link=choices.origin
  eq(choices,{key:C.key,origin:link,...snapshot})
  eq(u,{...snapshot,...Object.fromEntries(placements.map(k=>[k,u[k]]))})
  jobs.push(...winners(t,link,waves))
  const rows=[],games=new Map(),v={map,i,seat,b}
  function add(stream,arm,r,at){
    eq(arm,r.arm)
    const ref={stream,key:stream==='flow'?F.key:C.key,arm,actor:arm==='base'?null:seat}
    const a={ref,stream:arm==='base'?'grid':stream,link:r.link,y:r.y,arm,
      cohort:arm==='base'?'baseline':arm==='previous'?'control':'paired'}
    const one=replay({...v,traces:[r.y]},{...a,hash:r.y.hash})
    if(arm!=='base'){
      const d=diff(one.data.trace,games.get(link).data.trace)
      eq([d,one.orders[seat].length],[r.diff,r.orders])
      if(d)eq(d.now[0],seat)
      a.diff=d;a.from=link
      if(at){
        const stage=stream==='flow'?'advance':'cover'
        const marks=one.observations.filter(e=>e.value.stage===stage)
        eq(marks.map(e=>[e.offset,e.value.arm,e.value.x]),[[at.offset,arm,at.x]])
        const start=stream==='flow'?at.round:5+x.large+(arm.endsWith('late')?2:0)
        if(d)assert.ok(d.offset>=at.offset&&d.now[1]>=start)
      }
    }
    games.set(r.link,one)
    rows.push(a)
    return rows.length-1
  }
  add('flow','base',{arm:'base',link,y:base})
  const origin=games.get(link)
  for(const p of points.points)eq(origin.data.trace[p.offset].slice(0,2),[p.seat,p.round])
  const old=control.arm==='base'?0:add('flow','previous',control)
  function paired(stream,at,alternatives,row,controlIndex){
    const {offset,round,x}=at
    eq([x.round,x.players,x.secondSeat],[round,2,seat])
    const baseline=games.get(rows[controlIndex].link)
    eq(baseline.data.trace.slice(0,offset),origin.data.trace.slice(0,offset))
    eq(baseline.data.trace[offset].slice(0,2),[seat,round])
    const options=alternatives.map(arm=>{
      const attempt=add(stream,arm,row[arm],at),one=games.get(rows[attempt].link)
      eq(one.data.trace.slice(0,offset),origin.data.trace.slice(0,offset))
      return {arm,attempt}
    })
    pairs.push({b,i,seat,stream,cohort:spec.selection[stream],offset,round,x,
      control:controlIndex,choices:options,picks:row.picks})
  }
  if(menu.length)paired('flow',trigger,menu,t,old)
  const mark=()=>{
    const t=indexSeat(rows)
    return {solved:!!t.frontier.length,rescued:t.rescued,improved:t.improved,frontier:t.frontier}
  }
  const flow=mark()
  paired('cover',point,placements,u,0)
  return {record:{...v,trigger,flow,paired:mark()},rows,games}
}
function revisit(state,b,jobs,lookup,routes){
  const {model,totals}=state,dir=join(dirs.revisit,'block-'+b),ticket=get(dir,'plan'),key=digest(ticket)
  const previous=state.chain.flow
  let chain=state.chain.revisit
  eq(ticket,{chain,previous,jobs,prior:digest(model)})
  for(const [j,job] of jobs.entries()){
    const route=j+1,d=join(dir,'route-'+route),p=get(d,'done'),{row}=p
    const {i,seat}=job,{record,rows,games}=lookup.get(i+'/'+seat)
    eq(job,row.job)
    const hits=audit(row),prior=digest(model),attempts=[]
    let one=games.get(job.link)
    assert.ok(one)
    for(const t of row.attempts){
      eq([get(d,t.label),t.prior,t.confirmed],[t,digest(model),t.accepted])
      const ref={stream:'revisit',key,actor:seat,arm:t.label,route}
      const child=replay({...record,traces:[t.after]},{ref,link:t.link,hash:t.after.hash})
      verifyPrefix(one,child,seat,t)
      const {after:y,...info}=t
      attempts.push(rows.length)
      rows.push({...info,ref,stream:'revisit',cohort:'winner-selected',arm:t.label,y})
      adjust(model,group,t)
      if(t.accepted)one=child
    }
    totals.aliases+=job.aliases.length
    totals.attempts+=attempts.length
    totals.wins+=row.attempts.filter(t=>t.after.win).length
    totals.routes++;totals.tried+=Number(attempts.length>0)
    totals.accepted+=hits;totals.changed+=Number(hits>0);totals.multiple+=Number(hits>1)
    totals.rounds+=job.y.rounds-row.best.rounds;totals.losses+=job.y.losses-row.best.losses
    eq(p,{key,chain,prior,row,after:digest(model),totals})
    chain=digest(p)
    routes.push({b,i,seat,route,cohort:'winner-selected',job,attempts,hits,best:row.best,link:row.link})
  }
  const close=get(dirs.revisit,'closed-'+b)
  eq(close,{chain,key,previous,totals,model})
  state.chain.revisit=digest(close)
}
function block(state,b,previous){
  const start={...state.chain},scheduled=state.maps.slice(8*b-8,8*b).map((m,slot)=>({...m,slot}))
  const flow=compareBlock(state,b,'flow',scheduled),cover=compareBlock(state,b,'cover',scheduled)
  const jobs=[],pairs=[],routes=[],lookup=new Map()
  for(const m of scheduled)for(const seat of m.seats)
    lookup.set(m.i+'/'+seat,compareSeat(state,b,m,seat,flow,cover,jobs,pairs))
  revisit(state,b,jobs,lookup,routes)
  const records=[...lookup.values()].map(({record,rows})=>({...record,...indexSeat(rows)}))
  const samples=samplesFor(records)
  state.records.push(...records);state.samples.push(...samples);state.pairs.push(...pairs);state.routes.push(...routes)
  const stats=statistics(state.records,state.samples,state.pairs,state.routes)
  eq([stats.paired.cover,stats.paired.wave,stats.revisit.accepted,stats.revisit.routes],
    [16*b,flowStats(state.flow.all).waves,state.totals.accepted,state.totals.routes])
  const page={b,previous,start,end:{...state.chain},records,samples,pairs,routes,stats}
  return {key:digest(page),page}
}
function final(state){
  for(const k of ['flow','cover']){
    const {all,blocks}=state[k]
    const next=k==='flow'?update(state.fit,all,blocks):train(all,blocks)
    eq(get(dirs[k],'next'),next)
    const totals=(k==='flow'?flowStats:coverStats)(all)
    eq(get(dirs[k],'summary'),{plan:chains[k],chain:state.chain[k],blocks,totals,next:digest(next)})
  }
  eq(get(dirs.revisit,'summary'),{chain:state.chain.revisit,totals:state.totals,model:state.model})
}
async function ready(name,mode){
  for(const dir of Object.values(dirs)){
    while(!exists(dir,name)){
      if(mode==='--verify')throw Error('Missing joint boundary '+name)
      if(mode!=='--follow'||exists(root,'STOP'))return false
      if(!alive(dir)){
        if(exists(dir,name))break
        return false
      }
      await wait(15000)
    }
  }
  return true
}
export async function run(mode,limit){
  assert.ok(['--verify','--follow','--snapshot'].includes(mode))
  const verify=mode==='--verify',n=limit??(verify?latest():6)
  assert.ok(Number.isInteger(n)&&n>=1&&n<=6&&(!verify||n<=latest()))
  const release=verify?()=>{}:lock()
  try{
    const state=initialize()
    save(root,'plan',spec,verify)
    let key=digest(spec)
    for(let b=1;b<=n;b++){
      if(!await ready('closed-'+b,mode))return
      const t=block(state,b,key)
      key=t.key
      save(root,'block-'+b,t,verify||exists(root,'block-'+b))
      const db=readIndex(b,key)
      console.log(JSON.stringify({b,key,total:db.summary.total,paired:db.summary.paired,
        revisit:db.summary.revisit,unresolved:db.summary.unresolved.length}))
    }
    if(n===6&&await ready('summary',mode)){
      final(state)
      const {summary}=readIndex(n,key)
      save(root,'summary',{...summary,complete:true},verify)
      eq(readIndex().summary.complete,true)
    }
  }finally{release()}
}
if(import.meta.main)await run(process.argv[2],process.argv[3]===undefined?undefined:Number(process.argv[3]))
