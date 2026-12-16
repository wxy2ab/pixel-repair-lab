// Reconstruct XP features before each action. Outcomes are never inputs.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v1311-runtime.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {expanded,observe} from './features-mistvale-v1312.mjs'
import {panel,read,save,hash} from './mistvale-v1312-data.mjs'
import {batch,sha,src} from './mistvale-parallel.mjs'
await import('../games/mistvale/v1312-growth.js')
const file=new URL(import.meta.url),worker=workerData?.startsWith('ranks1312/')
export const source=id=>id==='original'?expanded('train'):id==='previous'?expanded('holdout'):panel(id)
export function extract(t){
  const game=open(t.config),mem=game.s.gold.map(()=>({})),h=createHash('sha256')
  const turns=t.turns.map(turn=>turn.slots.map(()=>null))
  try{
    play(game,mem.map((memory,seat)=>v=>{
      const idx=t.turns.findIndex(f=>f.round===v.round&&f.seat===seat)
      if(idx<0)return M.v1310Turn(v,{...M.v1310Model,memory})
      let slot=0
      const frame=t.turns[idx]
      return observe(v,memory,(view,plans)=>{
        const j=slot++
        if(frame.slot!=null&&frame.slot!==j)return
        const k=frame.slot!=null?0:j
        const rows=frame.slots[k].rows.slice(1)
        turns[idx][k]=rows.map(r=>{
          assert.deepEqual(r.attack,plans[0].attack)
          assert.ok(plans.some(p=>p.cast.id===r.cast.id&&p.cast.skill===r.cast.skill))
          return r.kind==='buff'?M.v1312Growth(view,r):null
        })
      })
    }),null,(v,k,a)=>h.update(JSON.stringify([k,v.round,a])+'\n'))
    assert.equal(h.digest('hex'),t.root.hash)
    return {seed:t.config.seed,turns}
  }finally{game.dispose()}
}
function join(data,fields){
  assert.equal(data.length,fields.length)
  for(const [i,t] of data.entries()){
    const f=fields[i]
    assert.equal(f.seed,t.config.seed)
    for(const [j,turn] of t.turns.entries())for(const [k,slot] of turn.slots.entries()){
      const extras=f.turns[j][k]
      assert.equal(extras.length,slot.rows.length-1)
      for(const [n,r] of slot.rows.slice(1).entries())if(r.kind==='buff'){
        const x=extras[n]
        assert.ok(Object.values(x).every(Number.isFinite))
        Object.assign(r.x,x)
      }
    }
  }
  return data
}
export const ranked=id=>join(source(id),panel('ranks/'+id))
if(worker||import.meta.main){
  const [id,n]=worker?workerData.split('/').slice(1):process.argv.slice(2)
  const key='ranks/'+id,data=worker?[]:source(id),digest=sha(src(file)+hash('growth'))
  const rows=process.argv.includes('--summary')?read(key):await batch(file,
    ['ranks1312',id,n,digest].join('/'),data,extract,n)
  if(rows){join(data,rows);console.log(id,save(key,rows,{digest,maps:rows.length}))}
}
