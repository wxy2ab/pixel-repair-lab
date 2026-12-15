// Post-fit 2 x 2 check. Reuse the same held-out Tidekin seats, running
// both frozen contenders without the universal rules patch. The main
// league already has both contenders under the current rules.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v12b-runtime.mjs'
import {dir,schedule,faction} from './mistvale-v12c-maps.mjs'
import {batch,sha,output,src} from './mistvale-parallel.mjs'
await import('../games/mistvale/v12-tide.js')
await import('../games/mistvale/v12-triad.js')
await import('../games/mistvale/v12-marshal.js')
await import('../games/mistvale/v12-marshal-weights.js')
await import('../games/mistvale/v12c-policy.js')
const pool=workerData?.split('/')[0]??process.argv[2]
assert.ok(['duel','triad','wide'].includes(pool))
const arena=pool==='duel'?await import('./mistvale-league.mjs'):await import('./mistvale-free-for-all.mjs')
const play=arena.playLeague??arena.playFFA
const old=M.baseRank({side:0,type:'reefbow',branch:0})
assert.deepEqual([old.cost,old.physicalDefense,old.attacks[0].damage],[17,1,7])
assert.equal(M.baseRank({side:0,type:'reefbow',branch:1}).reach,3)
const jobs=schedule('test').filter(g=>g.pool===pool&&faction(g.config,g.seat)===4)
  .flatMap(g=>['baseline','test'].map(version=>({...g,version})))
function run(job){
  const {seat,config,version}=job,n=config.sides??2
  const hash=createHash('sha256'),turns=Array(n).fill(0)
  let terrainHash,openingHash
  const players=turns.map((_,i)=>s=>{
    turns[i]++
    return i!==seat?M.v11Turn(s):version==='baseline'?M.v12bTurn(s):M.v12cTurn(s)
  })
  const result=play(config,players,s=>{
    if(!terrainHash){
      terrainHash=sha(JSON.stringify(M.mapOf(s).tiles))
      openingHash=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
    }
  },(s,j,a)=>{
    const use=M.townCounts(s),cap=config.townLimits
    if(cap)assert.ok(use.actions<=cap.actions&&use.trade<=cap.trade)
    hash.update(JSON.stringify([j,s.round,a])+'\n')
  })
  assert.ok(turns.every(n=>n>0))
  return {...job,openingHash,terrainHash,turns,result,actionsSHA256:hash.digest('hex')}
}
const file=new URL(import.meta.url),id=sha(src(file)+JSON.stringify(M.v12MarshalModel))
const data=await batch(file,pool+'/'+id,jobs,run,process.argv[3])
if(data){
  output(new URL('old-'+pool+'.jsonl',dir),data.map(r=>JSON.stringify(r)).join('\n')+'\n')
  for(const version of ['baseline','test']){
    const g=data.filter(r=>r.version===version)
    console.log(version,g.length,g.filter(r=>r.result.winner===r.seat).length,g.filter(r=>r.result.winner===null).length)
  }
}
