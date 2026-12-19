// Seal the 40-map judgement before adding a single one of its labels to
// training. Store both learners even if the prior fixed policy is safer.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {home,get,digest,save,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {readLedger} from './mistvale-evolution-inlet-corridor-ledger.mjs'
import {replayEnds} from './mistvale-evolution-inlet-corridor-round.mjs'
import {observe} from './mistvale-evolution-inlet-corridor-view.mjs'
import {modes} from './mistvale-evolution-inlet-corridor-close.mjs'
import {fit,route} from './mistvale-evolution-inlet-corridor-pairs.mjs'
import {permission} from './mistvale-evolution-inlet-corridor-hold.mjs'
import {select} from './mistvale-evolution-inlet-corridor-control.mjs'
import {reserve} from './mistvale-evolution-inlet-corridor-reserve.mjs'
import {root as parent,totals,choose} from './mistvale-evolution-inlet-corridor-transfer.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
const revision=version([...sources('mistvale-evolution-inlet-corridor-update.mjs')])
const root=join(home,'corridor-update',revision)
const training=join(home,'corridor-pairs','0cc1995b4d8add6d478054353e4ce6db47e1e33ed34922bb5e5286d633a280b4')
const eq=assert.deepEqual

// Percentile interval in percentage points. A draw retains both seats.
export function interval(cluster){
  assert.ok(cluster.length>0)
  let seed=8748589
  const delta=[]
  for(let j=0;j<10000;j++){
    let n=0
    for(let i=0;i<cluster.length;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0
      n+=cluster[Math.floor(cluster.length*seed/4294967296)].margin
    }
    delta.push(50*n/cluster.length)
  }
  delta.sort((a,b)=>a-b)
  return [delta[249],delta[9749]]
}
export function diagnose(stats){
  const {primary:p,reference:r}=stats,range=interval(stats.cluster)
  const hits=t=>t.rescued+t.improved
  const live=p.wins<=p.base?'no-net-wins':p.timeout>r.timeout?'more-timeouts':range[0]<=0?'uncertain':'positive'
  const search=hits(p)>hits(r)?'more-hits':hits(p)<hits(r)?'fewer-hits':p.calls<r.calls?'fewer-tries':'no-gain'
  return {live,search,range}
}
export function train(rows,folds){
  eq(new Set(rows.map(t=>t.i)).size,folds.flat().length)
  eq(new Set(folds.flat()).size,folds.flat().length)
  const samples=[]
  for(const ids of folds){
    const model=fit(rows.filter(t=>!ids.includes(t.i)),'surge')
    for(const r of rows.filter(t=>ids.includes(t.i))){
      const arm=route(model,r.x).arm
      samples.push({i:r.i,seat:r.seat,arm,base:r.base,y:r[arm]})
    }
  }
  eq(samples.length,rows.length)
  const gates=Object.fromEntries(modes.map(a=>[a,permission(samples,a)]))
  return {player:{model:fit(rows,'surge'),gates},search:fit(rows,'approach'),fixed:select(rows)}
}
function readMap(M,mask,spec,j,chain){
  const m=spec.maps[j],d=join(parent,'map-'+(j+1)),ticket=get(d,'plan'),page=get(d,'done')
  const key=digest(ticket)
  eq(ticket,{j,i:m.i,chain,terrain:m.terrain})
  eq([page.key,page.rows.map(t=>[t.i,t.seat])],[key,[[m.i,0],[m.i,1]]])
  function check(dir,seat,arm){
    const {one,receipt,link}=verified(dir,key,m,seat,arm),t=one.data
    verifyTrace(t)
    eq([receipt.hash,receipt.n,receipt.repairs,t.combat],[t.hash,t.trace.length,0,m.config.seed])
    return {t,link}
  }
  const {t:base,link}=check(d,null,'base')
  const points=replayEnds(M,mask,m,base,observe,7,7)
  const choices=get(d,'choices')
  const rows=page.rows.map(r=>{
    const {i,seat}=r,p=points.find(t=>t.seat===seat),x=p?.x??null
    eq([r.links.base,r.base,r.offset,r.pick],[link,terminal(base,seat),p?.offset??null,choose(spec,x)])
    eq(choices[seat],{seat,pick:r.pick,offset:r.offset})
    const row={i,seat,x,base:r.base}
    for(const a of modes){
      const file=check(join(d,'seat-'+seat),seat,a)
      eq([r[a],r.links[a]],[terminal(file.t,seat),file.link])
      if(p)eq(file.t.trace.slice(0,p.offset),base.trace.slice(0,p.offset))
      else eq(file.t.hash,base.hash)
      row[a]=r[a]
    }
    return row
  })
  return {rows,raw:page.rows,chain:digest(page)}
}
export function run(verify=false){
  const summary=get(parent,'summary'),{spec,before}=reserve()
  const plan=get(parent,'plan'),old=get(training,'rows'),p=get(training,'plan'),db=readLedger()
  eq([summary.before,plan.before,digest(old),digest(p)],[before,before,p.inputs,get(training,'summary').plan])
  const seeds=new Set(db.records.map(r=>r.map.config.seed)),tiles=new Set(db.records.map(r=>r.map.terrain))
  for(const m of spec.maps){
    assert.ok(!seeds.has(m.config.seed)&&!tiles.has(m.terrain))
    seeds.add(m.config.seed);tiles.add(m.terrain)
  }
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),rows=[],raw=[]
  let chain=digest(plan)
  try{
    for(let j=0;j<40;j++){
      const data=readMap(M,mask,spec,j,chain)
      chain=data.chain
      rows.push(...data.rows);raw.push(...data.raw)
    }
  }finally{mask.close();undo()}
  eq([rows.length,chain,totals(raw)],[80,summary.chain,summary.stats])
  const diagnosis=diagnose(summary.stats)
  const result={revision,split:'search',parent:digest(summary),prior:digest(p),rows:digest(rows),stats:summary.stats,diagnosis}
  save(root,'test',result,verify)
  save(root,'new',rows,verify)
  const folds=p.folds.concat(Array.from({length:5},(_,i)=>spec.maps.slice(i*8,i*8+8).map(t=>t.i)))
  const models=train([...old,...rows],folds)
  const preferred={live:diagnosis.live==='positive'?'challenger':'base',
    search:['more-hits','fewer-tries'].includes(diagnosis.search)?'approach':'fixed'}
  save(root,'candidate',models,verify)
  const receipt={test:digest(result),usage:'next-search-only',folds,preferred,n:old.length+rows.length,model:digest(models)}
  save(root,'summary',receipt,verify)
  console.log(root,JSON.stringify({diagnosis,preferred,n:receipt.n,model:receipt.model}))
}
if(import.meta.main){
  const mode=process.argv[2]??'--verify'
  assert.ok(['--follow','--run','--verify'].includes(mode))
  const verify=mode==='--verify',release=verify?()=>{}:lock(root)
  try{
    console.log(root)
    if(mode==='--follow')while(!existsSync(join(parent,'summary.json'))){
      if(existsSync(join(root,'STOP')))break
      if(!alive(parent)&&!existsSync(join(parent,'summary.json')))throw Error('Transfer stopped before sealing')
      await sleep(15000)
    }
    if(verify||!existsSync(join(root,'STOP')))run(verify)
  }finally{release()}
}
