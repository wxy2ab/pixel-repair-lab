// Replay the exact old declarations to add legal movement features to
// existing labels. The previous holdout is only a diagnostic panel.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v1311-runtime.mjs'
await import('../games/mistvale/v1312-pairs.js')
import {open,play} from './mistvale-v138-ffa.mjs'
import {panel as history,json as old} from './mistvale-v1311-data.mjs'
import {hash,save,panel,read} from './mistvale-v1312-data.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),worker=workerData?.startsWith('features1312/')
export function observe(v,memory,fn){
  let live=v
  const base=M.v1311Turn(v,{memory,assist:rows=>{fn(live,rows);return -1}})
  return {next:view=>{live=view;return base.next(view)}}
}
export function features(t){
  const game=open(t.config),mem=game.s.gold.map(()=>({}))
  const hash=createHash('sha256'),turns=t.turns.map(({round,seat})=>({round,seat,slots:[]}))
  try{
    play(game,mem.map((memory,seat)=>v=>{
      const frame=turns.find(f=>f.round===v.round&&seat===f.seat)
      if(!frame)return M.v1310Turn(v,{...M.v1310Model,memory})
      return observe(v,memory,(view,rows)=>frame.slots.push(M.v1312Enrich(view,rows)))
    }),null,(v,k,a)=>hash.update(JSON.stringify([k,v.round,a])+'\n'))
    assert.equal(hash.digest('hex'),t.root.hash)
    return {i:t.i,seed:t.config.seed,turns}
  }finally{game.dispose()}
}
export function join(data,fields){
  assert.equal(data.length,fields.length)
  for(const [i,t] of data.entries()){
    const f=fields[i]
    assert.equal(f.seed,t.config.seed)
    assert.equal(f.turns.length,t.turns.length)
    for(const [j,b] of t.turns.entries()){
      const h=f.turns[j]
      assert.ok(h.round===b.round&&h.seat===b.seat&&b.slots.length===h.slots.length)
      for(const [k,slot] of b.slots.entries()){
        const plans=h.slots[k]
        assert.equal(plans.length,slot.rows.length-1)
        for(const [l,p] of plans.entries()){
          const r=slot.rows[l+1]
          assert.deepEqual(r.cast,p.cast)
          assert.deepEqual(r.attack,p.attack)
          // JSON round-trips both signed zeros as 0.
          for(const key in r.x)assert.ok(r.x[key]===p.x[key],key)
          assert.ok(Object.values(p.x).every(Number.isFinite))
          r.x=p.x
        }
      }
    }
  }
  return data
}
export const expanded=set=>join(history(set),panel('features/'+set))
if(worker||import.meta.main){
  const [set,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const id='features/'+set
  const digest=sha([hash('pairs'),src(file),old(set).sha].join('/'))
  const jobs=worker?[]:history(set)
  const rows=process.argv.includes('--summary')?read(id):
    await batch(file,['features1312',set,n,digest].join('/'),jobs,features,n)
  if(rows){
    join(jobs,rows)
    console.log(save(id,rows,{digest,maps:rows.length}))
  }
}
