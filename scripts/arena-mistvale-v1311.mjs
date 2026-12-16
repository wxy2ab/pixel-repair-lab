import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v1310-runtime.mjs'
import {playFFA} from './mistvale-v138-ffa.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {batch} from './mistvale-parallel.mjs'
import {summary} from './mistvale-v138-maps.mjs'
import {save,read,hash} from './mistvale-v1311-data.mjs'
import {opponent,schedule} from './mistvale-v1311-league.mjs'
export {schedule}
const file=new URL(import.meta.url),worker=workerData?.startsWith?.('league1311/')

export async function load(arm){
  if(arm==='base')return hash()
  assert.equal(arm,'final')
  await import('./mistvale-v1311-runtime.mjs')
  return hash('pairs','policy','weights')
}

const add=(o,k,n=1)=>o[k]=(o[k]??0)+n
const counters=()=>({bySkill:{},byKind:{buff:0,debuff:0,heal:0,attack:0,restore:0},
  followed:{buff:0,debuff:0},followUps:{buff:0,debuff:0}})

// Observe every command, including the underlying commander and remnants.
// The adapter aborts on an illegal command. Only completed games are saved.
// A follow-up means the primary recipient still had this cast's status
// when attacking (buff) or being attacked (debuff) later in the same turn.
// Count both distinct casts and subsequent attacks. Neither implies a hit.
export function observer(seat,policy){
  const trace=[],events={},casts=counters(),pending=[]
  const stats={firstContact:null,hires:0,builds:0,trade:0,attacks:0,skills:0,items:0}
  const model={...policy,memory:{},track:k=>add(events,k),trace:f=>trace.push(f)}
  function observe(s,a){
    if(stats.firstContact===null&&s.units.some(u=>u.side))stats.firstContact=s.round
    stats.hires+=+(a.kind==='recruit')
    stats.builds+=+['build','upgrade','capital'].includes(a.op)
    stats.trade+=+['buy','sell'].includes(a.op)
    stats.attacks+=+(a.kind==='attack')
    stats.skills+=+(a.kind==='skill')
    stats.items+=+['use','equip'].includes(a.kind)
    const skill=a.kind==='skill'&&M.skills[a.skill]
    if(skill){
      add(casts.bySkill,a.skill)
      add(casts.byKind,skill.kind)
      if(skill.kind==='buff'||skill.kind==='debuff')pending.push({cast:a,kind:skill.kind,used:false})
    }
    if(a.kind==='attack'||skill.kind==='attack')for(const p of pending){
      const {kind,cast}=p
      if((kind==='buff'?a.id:a.target)!==cast.target)continue
      const target=s.units.find(u=>u.id===cast.target)
      if(!target?.effects?.some(e=>e.skill===cast.skill&&e.source===cast.id))continue
      if(!p.used){add(casts.followed,kind);p.used=true}
      add(casts.followUps,kind)
    }
  }
  return {model,begin:()=>{pending.length=0},observe,row:{seat,stats,events,trace,casts}}
}

export function battle(job,key,arm,shared=false){
  if(shared)assert.ok(key==='head'&&arm==='base')
  const versions=job.config.races.map((_,i)=>i===job.seat?
    (arm==='base'?'v1310':'v1311'):opponent(key))
  const seats=versions.map((v,i)=>observer(i,M[v+'Model']))
  const turn=v=>M[versions[v.seat]+'Turn'](v,seats[v.seat].model)
  const api=Object.assign(Object.create(M),{v12dTurn:turn,v13Turn:turn})
  function observeAll(c,players,onTurn,onAction){
    return playFFA(c,players,(s,i,driver)=>{
      seats[i].begin()
      onTurn(s,i,driver)
    },(s,i,a)=>{
      onAction(s,i,a)
      seats[i].observe(s,a)
    })
  }
  const t=match(job,{M:api,playFFA:observeAll})
  assert.deepEqual(seats[job.seat].row.stats,t.stats)
  // A V13.10 self-play match supplies all reference seats at once.
  const views=seats.map(s=>s.row)
  const result=row=>({...t,...row,rivals:views.filter(r=>r!==row)})
  return shared?views.map(result):result(views[job.seat])
}

const tally=()=>({selected:0,complete:0,early:0,stopped:0,unfinished:0})
export function usage(rows){
  const byKind=Object.fromEntries(M.v1310Names.slice(1).map(k=>[k,tally()]))
  const out={turns:0,attacks:0,skills:0,selectedTurns:0,...tally(),byKind,plannedSkillIds:{},casts:counters()}
  for(const t of rows){
    out.turns+=t.turns[t.seat]
    out.attacks+=t.stats.attacks
    out.skills+=t.stats.skills
    const selected=t.trace.filter(f=>f.name!=='base')
    // Extra casts can share a turn with another plan. A trace is not a turn.
    out.selectedTurns+=new Set(selected.map(f=>f.round)).size
    for(const f of selected){
      const kind=byKind[f.name]??=tally()
      kind.selected++
      if(f.skill)add(out.plannedSkillIds,f.skill)
    }
    for(const [key,n] of Object.entries(t.events)){
      const [name,op]=key.split('/')
      if(['complete','early','stop'].includes(op))add(byKind[name],op==='stop'?'stopped':op,n)
    }
    const kinds={}
    for(const [id,n] of Object.entries(t.casts.bySkill))add(kinds,M.skills[id].kind,n)
    assert.equal(Object.values(kinds).reduce((a,b)=>a+b,0),t.stats.skills)
    for(const [kind,n] of Object.entries(t.casts.byKind))assert.equal(n,kinds[kind]??0)
    for(const kind of ['buff','debuff']){
      assert.ok(t.casts.followed[kind]<=t.casts.byKind[kind])
      assert.ok(t.casts.followed[kind]<=t.casts.followUps[kind])
    }
    for(const [key,obj] of Object.entries(t.casts))
      for(const [k,n] of Object.entries(obj))add(out.casts[key],k,n)
  }
  for(const k of Object.values(byKind)){
    k.unfinished=k.selected-k.complete-k.early-k.stopped
    assert.ok(k.unfinished>=0)
    for(const [key,n] of Object.entries(k))out[key]+=n
  }
  return out
}

if(worker||import.meta.main){
  const [key,arm,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const digest=await load(arm),jobs=schedule(key),id=key+'/'+arm
  const shared=key==='head'&&arm==='base'
  const run=shared?jobs.filter(t=>!t.seat):jobs
  const replay=process.argv.includes('--summary')
  const rows=replay?read(id):await batch(file,['league1311',key,arm,n,digest].join('/'),run,
    t=>battle(t,key,arm,shared),n)
  if(rows){
    const all=shared&&!replay?rows.flat():rows
    assert.deepEqual(all.map(({config,i,seat})=>({i,seat,config})),jobs)
    const rivals=all.flatMap(t=>t.rivals.map(r=>({...r,turns:t.turns})))
    const meta=save(id,all,{digest,arm,rival:opponent(key),simulations:run.length,...summary(all),
      usage:usage(all),rivalUsage:usage(rivals)})
    console.log(id,'verified',meta.games,'seats',meta.simulations,'simulations',meta.sha)
  }
}
