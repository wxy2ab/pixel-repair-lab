// Separate generator domain for follow-up Tidekin trials. Rotate both
// army order and opponents. Each map contributes one Tidekin opening.
import {M} from './mistvale-v12b-runtime.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {playLeague} from './mistvale-league.mjs'
import {dir} from './mistvale-v12c-maps.mjs'
import {batch,sha,src,output} from './mistvale-parallel.mjs'
await import('../games/mistvale/v12-balance.js')
await import('../games/mistvale/v12-tide.js')
await import('../games/mistvale/v12-triad.js')
await import('../games/mistvale/v12-marshal.js')
const split=workerData?.split('/')[0]??process.argv[2]
assert.ok(['train','test'].includes(split))
const train=split==='train'
if(!train)await import('../games/mistvale/v12-marshal-weights.js')
await import('../games/mistvale/v12c-policy.js')
const jobs=[]
for(let j=0;j<(train?20:16);j++)for(const other of [0,1,2,3,5]){
  const seed=(train?210000000:240000000)+parseInt(sha('coast/'+split+'/'+j+'/'+other).slice(0,6),16)
  const seat=(j+other)%2
  const cap=[1,1,1,1,2,2,3,0][(j+2*other)%8]
  const config={seed,race:seat?other:4,opponent:seat?4:other,size:3+((Math.floor(j/2)+other)%2),
    richness:1+(other+j)%3,fog:['all','off','partial','all','all'][(j+other)%5],
    ...cap?{townLimits:{actions:cap,trade:cap===3?2:1}}:{}}
  const options=train?['standard','barrage','rampart','column']:['standard','release']
  for(const plan of options)jobs.push({config,seat,plan})
}
function run(job){
  const {seat,config,plan}=job
  let openingHash,terrainHash,x,selected
  const turns=[0,0],hash=createHash('sha256')
  const players=turns.map((_,j)=>s=>{
    ++turns[j]
    if(j!==seat)return M.v11Turn(s)
    x??=M.v12MarshalInputs(s)
    assert.deepEqual(x,M.v12MarshalInputs(s))
    const t=plan==='release'?M.v12cTurn(s):M.v12cOption(s,plan)
    selected??=t.plan.name
    assert.equal(t.plan.name,selected)
    return t
  })
  const result=playLeague(config,players,s=>{
    if(!openingHash){
      const m=M.mapOf(s)
      openingHash=sha(JSON.stringify([m,s.units,s.gold,s.eco]))
      terrainHash=sha(JSON.stringify(m.tiles))
    }
  },(s,j,a)=>{
    const use=M.townCounts(s),cap=config.townLimits
    if(cap)assert.ok(use.actions<=cap.actions&&use.trade<=cap.trade)
    hash.update(JSON.stringify([j,s.round,a])+'\n')
  })
  assert.ok(turns.every(t=>t>0))
  return {...job,turns,x,selected,openingHash,terrainHash,result,actionsSHA256:hash.digest('hex')}
}
const file=new URL(import.meta.url)
const id=sha(src(file)+(train?'':JSON.stringify(M.v12MarshalModel)))
const data=await batch(file,split+'/'+id,jobs,run,process.argv[3])
if(data){
  output(new URL('coast-'+split+'.jsonl',dir),data.map(r=>JSON.stringify(r)).join('\n')+'\n')
  for(const [p,g] of Object.entries(Object.groupBy(data,t=>t.plan))){
    console.log(p,g.length,g.filter(r=>r.result.winner===r.seat).length,g.filter(r=>r.result.winner===null).length)
  }
}
