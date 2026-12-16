// Reconstruct just the held-out choices. Check every original branch hash,
// then count actual attacks, SP actions and observed first-exchange damage.
import assert from 'node:assert/strict'
import {mkdirSync,existsSync,writeFileSync,renameSync} from 'node:fs'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v1311-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {trial} from './learn-mistvale-v1311.mjs'
import {panel,json,read,save} from './mistvale-v1311-data.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('impact1311/')
function selected(t){
  const frames=[]
  for(const turn of t.turns){
    for(const [slot,{rows,draws}] of turn.slots.entries()){
      const plans=rows.slice(1),pair=M.v1311Pick(plans)
      if(pair===-1)continue
      frames.push({round:turn.round,seat:turn.seat,slot,plans,draws,base:rows[0],pair})
      break
    }
  }
  return frames
}
function record(game,f,pair,j){
  const orders=[]
  const probe=Object.create(game)
  probe.act=a=>{
    const events=game.act(a)
    orders.push({a,events})
    return events
  }
  const result=trial(probe,f,pair,f.draws[j])
  assert.deepEqual(result,(pair<0?f.base:f.plans[pair]).results[j])
  return orders
}
function count(rows,attack){
  const strike=rows.find(t=>M.v1311Strike(t.a))
  assert.deepEqual(strike.a,attack)
  let damage=0,taken=0
  for(const e of strike.events)if(e.kind==='strike'||e.kind==='skill'){
    if(e.id===attack.id)damage+=e.damage??0
    else taken+=e.damage??0
  }
  const attacks=rows.filter(t=>M.v1311Strike(t.a))
  return {attacks:attacks.length,same:attacks.filter(t=>t.a.target===attack.target).length,
    actions:rows.filter(t=>['skill','attack'].includes(t.a.kind)).length,damage,taken}
}
export function reconstruct(t){
  const frames=selected(t),out={i:t.i,config:t.config,turns:[]}
  if(!frames.length)return out
  const game=open(t.config),mem=game.s.gold.map(()=>({}))
  try{
    play(game,mem.map((memory,seat)=>v=>{
      const f=frames.find(r=>r.seat===seat&&v.round===r.round)
      if(f)Object.assign(f,{point:game.snapshot(),memory:structuredClone(memory)})
      return M.v1310Turn(v,{...M.v1310Model,memory})
    }))
    for(const f of frames){
      const {cast,attack,kind}=f.plans[f.pair]
      const samples=f.draws.map((_,j)=>{
        const base=record(game,f,-1,j),assist=record(game,f,f.pair,j)
        const first=base.findIndex((t,k)=>JSON.stringify(t.a)!==JSON.stringify(assist[k]?.a))
        assert.ok(first>=0)
        assert.deepEqual(assist[first].a,cast)
        return {base:count(base.slice(first),attack),assist:count(assist.slice(first),attack)}
      })
      out.turns.push({round:f.round,seat:f.seat,kind,cast,attack,samples})
    }
    return out
  }finally{game.dispose()}
}
export function compare(rows){
  const totals={}
  for(const key of ['all','buff','debuff']){
    const turns=rows.flatMap(t=>t.turns.filter(b=>key==='all'||b.kind===key))
    const samples=turns.flatMap(t=>t.samples)
    const stats={turns:turns.length,trials:samples.length}
    for(const arm of ['base','assist']){
      const n=stats[arm]={}
      for(const sample of samples)for(const [k,v] of Object.entries(sample[arm]))n[k]=(n[k]??0)+v
    }
    totals[key]=stats
  }
  return totals
}
export function checkpoint(t){
  const dir=new URL('../test-results-mistvale/strike1311/confirm/',file)
  const id=sha([src(file),JSON.stringify(t),json('fit').sha].join('/'))
  const dest=new URL(t.i+'-'+id+'.json',dir)
  if(existsSync(dest)){
    const {row,checksum}=JSON.parse(src(dest))
    assert.equal(sha(JSON.stringify(row)),checksum)
    return row
  }
  const row=reconstruct(t),tmp=new URL(dest.href+'.tmp')
  mkdirSync(dir,{recursive:true})
  writeFileSync(tmp,JSON.stringify({row,checksum:sha(JSON.stringify(row))}))
  renameSync(tmp,dest)
  return row
}
if(worker||import.meta.main){
  const cores=worker?workerData.split('/')[1]:process.argv[2]
  const inputs=[json('holdout').sha,json('fit').sha,sha(src(file))]
  const jobs=panel('holdout')
  const rows=process.argv.includes('--summary')?read('strikes'):
    await batch(file,['impact1311',cores,...inputs].join('/'),jobs,checkpoint,cores)
  if(rows){
    assert.equal(rows.length,jobs.length)
    for(const [i,row] of rows.entries()){
      assert.deepEqual(row.config,jobs[i].config)
      assert.equal(row.turns.length,selected(jobs[i]).length)
      for(const t of row.turns)assert.equal(t.samples.length,10)
    }
    const metrics=compare(rows)
    save('strikes',rows,{inputs,metrics})
    console.log(metrics.all)
  }
}
