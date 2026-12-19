// Fixed, out-of-domain assessment of a pre-existing pressure model.
// Build and seal predictions for all seats before extracting any events.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {open} from './mistvale-v138-ffa.mjs'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,root,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {readControl,load,home,indices} from './mistvale-evolution-frontier-arena-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {clashes} from './mistvale-evolution-rendezvous-labels.mjs'
import {frozen,predictFrames,label,report,inputs} from './mistvale-evolution-maneuver-intent-fit.mjs'

const revision=version([import.meta.url,'mistvale-v138-ffa.mjs',
  ...['maneuver-intent','maneuver-intent-fit','rendezvous-zones','rendezvous-sight',
    'rendezvous-labels','runtime','known-forts','rescue','frontier-arena-control',
    'guardrail-games','challenger-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const base=join(root,'training/mistvale/evolution/intent-transfer')
const modelKey='1b7d10543e9adc75ce767fc7915275a89e34bffce6a6f3dbdf9e91e743f52c5e'
const manifestKey='41a08a5b2fcb37b0d36784358a5bf1f24e198e9b60416fec9406dbf36d73aba9'
const limit=32
const total=(items,f)=>items.reduce((n,t)=>n+Number(f(t)),0)

export function source(){
  const {plan:training,model,seal}=frozen()
  assert.equal(seal.key,modelKey)
  assert.deepEqual(indices,[31,32])
  const db=indices.map(k=>readControl(k))
  const manifest=read(join(home,'manifest.json'))
  assert.equal(digest(manifest),manifestKey)
  const control=read(join(home,'summary.json'))
  assert.deepEqual(control,{manifest:manifestKey,blocks:db.map(t=>t.summary)})
  const assigned=new Set(training.terrains),seeds=new Set()
  const games=db.flatMap(({env})=>env.maps.map(job=>{
    const {proof,data,row}=load(env,job)
    const {config,terrain,seat,rival}=proof.row
    assert.equal(seat,0)
    assert.equal(rival,'shared')
    assert.equal(traceHash(data.trace),data.hash)
    assert.ok(!assigned.has(terrain)&&!seeds.has(config.seed))
    assert.ok(config.seed>=0x80000000&&config.seed<0xc0000000)
    assigned.add(terrain)
    seeds.add(config.seed)
    const {index}=env,{i}=row
    assert.deepEqual(manifest.maps.find(t=>t.index===index&&t.i===i),{index,i,terrain,seed:config.seed})
    const seats=config.races.map((_,seat)=>({index,i,seat,id:index+'/'+i+'/'+seat,terrain}))
    return {proof,seats,base:{...data,win:row.shared.win}}
  }))
  const tasks=games.flatMap(g=>g.seats)
  assert.equal(games.length,72)
  assert.equal(new Set(tasks.map(t=>t.id)).size,216)
  assert.equal(tasks.length,216)
  const plan={revision,limit,control,model:seal.key,commands:games.map(g=>g.base.hash),tasks}
  const key=digest(plan)
  return {games,model,plan,key,dir:join(base,key)}
}

// One pass per map. Never give a player a second observer's view, the
// current command, the stream, or any target labels.
export function observe(M,{proof,seats,base}){
  const rows=seats.map(t=>({...t,frames:[]}))
  const g=open(proof.row.config)
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),base.terrain)
    let first=true,remnant=false
    for(const [offset,[actor,round,action]] of base.trace.entries()){
      assert.equal(g.side,actor)
      assert.equal(g.s.round,round)
      assert.equal(g.s.phase,'playing')
      if(round>limit)break
      if(!remnant&&!g.s.units.some(u=>!u.side&&u.type==='leader')){
        g.remnantTurns[actor]++
        remnant=true
      }
      if(first){
        const view=g.view()
        assert.equal(view.seat,actor)
        view.config.seed=0
        const observation=sighting(M,view)
        assert.equal(observation.round,round)
        assert.equal(observation.players,rows.length)
        const frames=rows[actor].frames
        assert.ok(!frames.length||frames.at(-1).observation.round<round)
        frames.push({offset,observation})
      }
      g.act(action)
      first=action.kind==='end'||g.side!==actor
      if(first)remnant=false
    }
    return rows
  }finally{g.dispose()}
}
function archive(dir,name,value,verify){
  const path=join(dir,name+'.json.gz')
  if(!verify&&!existsSync(path))compress(path,value)
  const hash=digest(value)
  assert.equal(digest(packed(path)),hash)
  return hash
}
function commit(M,db,verify){
  const {dir,model,games,plan}=db
  write(dir,'plan',plan,verify)
  const remove=installKnownForts(M)
  let rows
  try{rows=games.flatMap(g=>observe(M,g))}finally{remove()}
  assert.deepEqual(rows.map(({frames,...seat})=>seat),plan.tasks)
  const frames=archive(dir,'frames',rows,verify)
  const view=rows.map(t=>({frames:t.frames}))
  const predictions=predictFrames(view,model)
  assert.equal(digest(model),digest(frozen().model))
  // Truncating every seat at a different opening must preserve its prefix.
  const cuts=view.map(({frames},i)=>({frames:frames.slice(0,1+i%Math.max(1,frames.length))}))
  const prefix=predictFrames(cuts,model)
  for(const [i,p] of prefix.entries())assert.deepEqual(p,predictions[i].slice(0,p.length))
  const outputs=archive(dir,'predictions',predictions,verify)
  const receipt={source:db.key,model:modelKey,frames,outputs,seats:rows.length,
    turns:total(rows,t=>t.frames.length)}
  write(dir,'predicted',receipt,verify)
  assert.deepEqual(read(join(dir,'predicted.json')),receipt)
  return receipt
}

// Resample whole maps within block and player count. Turns, opposing teams
// and seats on the same map are correlated; retain them together.
const parts=['all','far','visibleFar','near','unseen']
export function uncertainty(games,rows){
  const byMap=Map.groupBy(rows,t=>t.key)
  const panels=games.map(g=>{
    const {index,terrain}=g.seats[0]
    const metrics=report(byMap.get(terrain)??[])
    return {group:index+'/'+g.seats.length,metrics}
  })
  const strata=[...Map.groupBy(panels,t=>t.group).values()]
  const draws=4000
  let state=574988
  const next=n=>{
    state=(Math.imul(1664525,state)+1013904223)>>>0
    return Math.floor(n*state/4294967296)
  }
  const samples=Object.fromEntries(parts.map(p=>[p,{xVsClock:[],xVsPosition:[],xVsNearest:[],topVsClock:[]}]))
  for(let repeat=0;repeat<draws;repeat++){
    const group=strata.flatMap(a=>a.map(()=>a[next(a.length)]))
    for(const part of parts){
      let n=0,w=0,clock=0,position=0,nearest=0,rank=0
      for(const entry of group){
        const s=entry.metrics[part],x=s.x
        if(!x.n)continue
        n+=x.n
        clock+=(x.brier-s.clock.brier)*x.n
        position+=(x.brier-s.position.brier)*x.n
        w+=x.windows
        nearest+=x.correct-x.nearest
        rank+=x.correct-s.clock.correct
      }
      const a=samples[part]
      if(n){a.xVsClock.push(clock/n);a.xVsPosition.push(position/n)}
      if(w){a.xVsNearest.push(nearest/w);a.topVsClock.push(rank/w)}
    }
  }
  function interval(xs){
    if(!xs.length)return null
    xs.sort((a,b)=>a-b)
    return {n:xs.length,ci:[xs[Math.floor(.025*xs.length)],xs[Math.ceil(.975*xs.length)-1]]}
  }
  return Object.fromEntries(parts.map(p=>[p,Object.fromEntries(Object.entries(samples[p]).map(([k,v])=>[k,interval(v)]))]))
}
function assess(M,db,receipt,verify){
  const {dir,games}=db
  const observations=packed(join(dir,'predictions.json.gz'))
  assert.equal(digest(observations),receipt.outputs)
  const events=games.map(g=>clashes(M,g))
  const eventHash=archive(dir,'events',events,verify)
  const shots=games.flatMap((g,i)=>g.seats.map(()=>events[i]))
  const rows=label(db.plan.tasks,observations,shots)
  assert.ok(rows.every(t=>t.round>=3&&t.round<=limit&&inputs.every(k=>Number.isFinite(t.scores[k].press))))
  const data=archive(dir,'rows',rows,verify)
  const grouped=f=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,group])=>[k,report(group)]))
  const summary={key:db.key,receipt,eventHash,data,games:games.length,
    attacks:total(events,a=>a.filter(e=>e.kind==='attack').length),
    skills:total(events,a=>a.filter(e=>e.kind==='skill').length),
    assessedSeats:new Set(rows.map(t=>t.id)).size,assessedMaps:new Set(rows.map(t=>t.key)).size,
    counts:Object.fromEntries([...Map.groupBy(rows,t=>t.truth)].map(([k,a])=>[k,a.length])),
    ...report(rows),byBlock:grouped(t=>t.id.split('/')[0]),byPlayers:grouped(t=>t.players),
    intervals:uncertainty(games,rows)}
  write(dir,'summary',summary,verify)
  return summary
}
export function run({verify=false}={}){
  const M=runtime(),db=source()
  const locked=verify||existsSync(join(db.dir,'summary.json'))
  const release=locked?()=>{}:lock(db.dir)
  try{
    const receipt=commit(M,db,locked)
    console.log(JSON.stringify({dir:db.dir,receipt}))
    const result=assess(M,db,receipt,locked)
    console.log(JSON.stringify({key:db.key,hash:digest(result),all:result.all,visibleFar:result.visibleFar}))
    return result
  }finally{release()}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values)
