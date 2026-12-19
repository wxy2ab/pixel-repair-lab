// One synchronous engine. Replay only sealed commands, never ask a driver
// to choose or change an order. Track the resolved effects of each command
// without replacing the move list, controller, random stream or outcomes.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync,mkdirSync,writeFileSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {teamModel} from './mistvale-evolution-rendezvous-front-fit.mjs'
import {trials} from './mistvale-evolution-duty-first-games.mjs'
import {replay} from './mistvale-evolution-duty-audit.mjs'

const revision=version([import.meta.url,'mistvale-evolution-duty-audit.mjs',
  'mistvale-evolution-duty-first-games.mjs','mistvale-evolution-duty-trial.mjs'])
const count=(a,f)=>a.filter(f).length
const hist=(a,f)=>Object.fromEntries(Object.entries(Object.groupBy(a,f)).map(([k,v])=>[k,v.length]))

// A confirmed team kill needs a death event on the primary target plus
// positive recorded damage from different allied attackers, at least one
// paired. Excludes misses, counterattacks, splash, rout and revivals as kills.
export function cooperation(pair){
  const out=[]
  for(const [target,list] of Map.groupBy(pair.shots,t=>t.target)){
    const death=list.find(t=>t.death)
    if(!death)continue
    const hits=list.filter(t=>t.damage>0&&t.offset<=death.offset)
    const units=[...new Set(hits.map(t=>t.id))]
    if(units.length<2||!units.some(u=>u===pair.gun||u===pair.guard))continue
    out.push({target,units,killer:death.id,offset:death.offset,
      both:units.includes(pair.gun)&&units.includes(pair.guard),
      bothDirected:[pair.gun,pair.guard].every(id=>hits.some(t=>t.id===id&&t.directed))})
  }
  return out
}

export function track(M,data,seat,run){
  const {act}=M
  const which=new Map(data.trace.map((e,k)=>[e[2],k]))
  const events=new Map(data.events.map(e=>[e.offset,e]))
  const pairs=[]
  let active=null
  function gap(s,p){
    const a=s.units.find(t=>t.id===p.gun),b=s.units.find(t=>t.id===p.guard)
    return a&&b?M.distance(a,b):null
  }
  function split(s,p,offset,step,kind,id,tag){
    const distance=gap(s,p)
    if(distance===1)return
    const mover=step==='between'?step:distance===null?'lost':
      id===p.gun?'rear':id===p.guard?'guard':'other'
    p.split={offset,step,kind,id:id??null,tag,mover,distance}
  }
  // FFA creates fresh end-of-turn orders internally. Only match archived
  // non-end command objects by identity. Detect changes between these
  // commands separately, never as an inferred move or death.
  M.act=function(s,cmd,...rest){
    const offset=which.get(cmd)
    if(offset===undefined)return act.call(this,s,cmd,...rest)
    const [actor,round]=data.trace[offset],e=events.get(offset)
    assert.equal(s.seat,actor)
    const owner=actor===seat,tag=e?.stage??(owner?'fallback':'opponent')
    for(const p of pairs)if(!p.split)split(s,p,offset,'between',null,null,null)
    const result=act.call(this,s,cmd,...rest)
    assert.ok(result)
    for(const p of pairs){
      if(!p.split)split(s,p,offset,round-p.round,cmd.kind,cmd.id,tag)
      if(p.split&&p.split.distance!==null&&!p.rejoined&&gap(s,p)===1)
        p.rejoined={offset,round,tag}
    }
    if(e?.stage==='guard'){
      const plan=(e.plan?e:events.get(offset-1)).plan
      const {gun,guard}=plan
      assert.ok(owner)
      active={gun,guard,round,offset,shots:[],gapAtHandoff:1}
      assert.equal(gap(s,active),1)
      pairs.push(active)
    }
    if(owner&&active&&active.round===round){
      active.gapAtHandoff=gap(s,active)
      if(cmd.kind==='attack'||cmd.kind==='skill'&&M.skills[cmd.skill].kind==='attack'){
        const {id,target,kind}=cmd
        const damage=result.filter(t=>t.id===id&&t.target===target&&
          (t.kind==='strike'||t.kind==='skill')).reduce((n,t)=>n+(t.damage??0),0)
        const death=result.some(t=>t.kind==='death'&&t.id===target)
        const directed=tag==='fire'||tag==='counterpress'
        if(directed)assert.equal(id,tag==='fire'?active.gun:active.guard)
        active.shots.push({id,target,offset,kind,tag,directed,damage,death})
      }
    }
    return result
  }
  try{
    const value=run()
    assert.equal(pairs.length,count(data.events,e=>e.stage==='guard'))
    return {value,pairs:pairs.map(p=>({...p,kills:cooperation(p)}))}
  }finally{M.act=act}
}

export function inspect(M,model,db,j){
  const job=db.jobs[j],{row,data}=trials.unpack(job)
  assert.deepEqual(row,db.rows[j])
  const {id,seat,results,link}=row,{config}=job.proof.row
  const {value,pairs}=track(M,data,seat,()=>replay(M,model,{
    group:db.plan.group,id,seat,config,data,link,win:results.trial.win}))
  assert.equal(value.pairs.length,pairs.length)
  for(const [k,p] of pairs.entries()){
    const trace=value.pairs[k]
    for(const key of ['gun','guard','offset','round'])assert.equal(trace[key],p[key])
    Object.assign(trace,p)
  }
  // The original replay's non-trigger diagnostics describe a different,
  // end-of-turn controller. Do not use or publish them for these modes.
  const {checks,shots,...details}=value
  return {...details,j,results,mode:db.plan.mode,shots:shots.filter(t=>t.paired)}
}

export function describe(rows){
  const pairs=rows.flatMap(r=>r.pairs),shots=rows.flatMap(r=>r.shots)
  const real=shots.filter(t=>t.planned)
  const actions=pairs.flatMap(p=>p.shots.filter(t=>t.id===p.gun||t.id===p.guard))
  const kills=pairs.flatMap(p=>p.kills)
  const before=pairs.filter(p=>p.atFirst)
  const latest=rows.map(r=>r.pairs.filter(p=>p.atFirst).at(-1)).filter(Boolean)
  const earlySplit=pairs.filter(t=>t.split&&t.split.offset<(t.member?.offset??Infinity))
  const separated=pairs.filter(t=>t.gapAtHandoff!==1)
  return {
    seats:rows.length,formed:count(rows,r=>r.pairs.length),pairs:pairs.length,
    aborted:rows.reduce((s,t)=>s+t.aborted,0),
    actual:{physicalAtGun:shots.length,anyScreen:count(shots,t=>t.walls.length),
      planned:real.length,attack:count(real,t=>!t.counter),counter:count(real,t=>t.counter),
      strikes:real.reduce((n,t)=>n+t.attempts,0),sole:count(real,t=>t.sole),
      latest:count(real,t=>t.latest),firstCycle:count(real,t=>t.recent),
      seats:count(rows,r=>r.shots.some(t=>t.planned))},
    formation:{immediatePhysical:count(pairs,p=>p.sources.length),predicted:count(pairs,p=>p.facing),
      adjacentAtHandoff:count(pairs,t=>t.gapAtHandoff===1),adjacentNext:count(pairs,t=>t.next===1),
      next:count(pairs,t=>t.next!==undefined),before:before.length,firstAdjacent:count(before,p=>p.atFirst.gap===1),
      seatsBefore:latest.length,latestAdjacent:count(latest,p=>p.atFirst.gap===1),
      memberContact:count(pairs,p=>p.member),memberAdjacent:count(pairs,p=>p.member?.gap===1),
      splitBeforeMemberContact:earlySplit.length,splitBy:hist(earlySplit,t=>t.split.mover),
      source:hist(earlySplit,t=>t.split.tag??'between'),
      rejoinedBeforeMember:count(earlySplit,t=>t.rejoined?.offset<(t.member?.offset??Infinity)),
      handoffSeparatedBy:hist(separated,t=>t.split?.mover??'other'),
      handoffSeparatedSource:hist(separated,t=>t.split?.tag??'between'),
      sameTurnSplit:count(earlySplit,t=>t.split.step===0)},
    sameTurn:{actions:actions.length,planned:hist(actions.filter(t=>t.directed),t=>t.tag),
      ordinary:count(actions,t=>t.kind==='attack'),skills:count(actions,t=>t.kind==='skill'),
      dealt:actions.reduce((s,t)=>s+t.damage,0),rearFired:count(pairs,p=>p.shots.some(t=>t.id===p.gun)),
      wallFired:count(pairs,p=>p.shots.some(t=>t.id===p.guard)),
      bothFired:count(pairs,p=>[p.gun,p.guard].every(id=>p.shots.some(t=>t.id===id))),
      kills:count(actions,t=>t.death),jointKills:kills.length,
      jointByBoth:count(kills,k=>k.both),jointBothDirected:count(kills,k=>k.bothDirected)},
    gained:rows.filter(t=>t.win&&!t.results.control.win).map(r=>r.id),
    lost:rows.filter(t=>!t.win&&t.results.control.win).map(r=>r.id)}
}

const method={
  source:'Sealed book, all seats in original order, original trace and exact end result replayed. No new decisions or alternate outcomes.',
  scope:'Pairs count each completed guard placement, including repeats. Physical shots at the assigned rear count once per command after a formation. Confirm Screen via actual strike records and the forecast tactic with the designated guard in position. Misses count. Latest means no replacement pair yet. First cycle runs until the observer next acts.',
  separation:'Track each original pair until its first non-adjacency, loss or end, even across replacements. Early split means before either member first participates in player combat after this placement, including pairs with no later participation. The handoff is after all non-end orders that turn. Changes observed only between commands are not attributed to a mover.',
  fire:'Same-turn attacks from guard placement to handoff include fallback and ordinary offensive skills. Directed means an explicit fire or counterpress order. A joint kill requires two different friendly attackers dealing positive damage to the same primary target after placement, a death, and at least one pair member among them. Both requires both appointed members. No splash, misses or mere rout credited.',
  caveat:'Formation, fire, screening and eventual victory are observations. No causal or independent evaluation claim.'
}
export function audit(group='hard',mode='first',{verify=false}={}){
  assert.match(group,/^(hard|dev-(14|15|16))$/)
  assert.ok(['first','close'].includes(mode))
  const db=trials.readTrial(group,mode)
  const M=runtime(),{model,seal}=teamModel()
  assert.deepEqual(db.plan.model,seal)
  const refs={revision,group,mode,source:digest(db.summary)},key=digest({refs,method})
  const folder=join(trials.dir,'audit',key),file=join(folder,'summary.json')
  const remove=installKnownForts(M),rows=[]
  try{
    for(const [j,row] of db.rows.entries()){
      const r=inspect(M,model,db,j)
      rows.push(r)
      if(r.win&&!row.results.control.win)console.log(JSON.stringify({mode,group,id:r.id,
        rounds:r.results.trial.rounds,losses:r.results.trial.losses,detail:describe([r])}))
    }
  }finally{remove()}
  const stats=describe(rows)
  assert.deepEqual(stats.gained,db.summary.won)
  assert.deepEqual(stats.lost,db.summary.lost)
  const record={key,refs,method,stats,rows}
  if(!verify&&!existsSync(file)){
    mkdirSync(folder,{recursive:true})
    writeFileSync(file,JSON.stringify(record)+'\n',{encoding:'utf8',flag:'wx'})
  }
  assert.equal(digest(read(file)),digest(record))
  return {file,group,mode,stats}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{mode:{type:'string',default:'first,close'},
    group:{type:'string',default:'hard'},verify:{type:'boolean'}}})
  for(const group of v.group.split(','))for(const mode of v.mode.split(','))
    console.log(JSON.stringify(audit(group,mode,v)))
}
