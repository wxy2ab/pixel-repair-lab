// Additional training arms on the same 50 Tidekin seats as round one.
// Neither the holdout nor the trained selector are loaded in this process.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {M} from './mistvale-v12b-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import {batch,sha,output,src} from './mistvale-parallel.mjs'
import {dir,schedule,faction} from './mistvale-v12c-maps.mjs'
await import('../games/mistvale/v12-balance.js')
await import('../games/mistvale/v12-marshal.js')
await import('../games/mistvale/v12c-policy.js')

const file=new URL(import.meta.url)
const extra=M.v12cPlans.tide.slice(M.v12Plans.tide.length)
const jobs=schedule('train').filter(g=>g.pool==='duel'&&faction(g.config,g.seat)===4)
  .flatMap(g=>extra.map(plan=>({...g,plan})))
function run(job){
  const {seat,plan,config}=job
  let openingHash,x
  const turns=[0,0],hash=createHash('sha256')
  const players=turns.map((_,j)=>s=>{
    ++turns[j]
    if(j!==seat)return M.v11Turn(s)
    x??=M.v12MarshalInputs(s)
    assert.deepEqual(x,M.v12MarshalInputs(s))
    return M.v12cOption(s,plan)
  })
  const result=playLeague(config,players,s=>{
    openingHash??=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
  },(s,j,a)=>{
    const use=M.townCounts(s),cap=config.townLimits
    if(cap)assert.ok(use.actions<=cap.actions&&use.trade<=cap.trade)
    hash.update(JSON.stringify([j,s.round,a])+'\n')
  })
  return {...job,turns,x,openingHash,result,actionsSHA256:hash.digest('hex')}
}
const id=sha(src(file)+src(new URL('../games/mistvale/v12c-policy.js',file)))
const data=await batch(file,'reserves/'+id,jobs,run,process.argv[2])
if(data){
  output(new URL('train-reserves.jsonl',dir),data.map(r=>JSON.stringify(r)).join('\n')+'\n')
  for(const plan of extra){
    const g=data.filter(r=>r.plan===plan)
    console.log(plan,g.length,g.filter(r=>r.result.winner===r.seat).length,g.filter(r=>r.result.winner===null).length)
  }
}
