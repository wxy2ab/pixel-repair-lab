// Independent replication of the delayed forge arm from the logistics league.
import {M,dir} from './mistvale-v134-runtime.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {schedule} from './arena-mistvale-v134.mjs'
import {maps} from './mistvale-v131-maps.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {batch,output,sha,src,rows} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
const code=new URL('league/arsenal.js',dir)
await import(code)
const group=workerData?.split('/')[1]??process.argv[2]
const out=ext=>new URL('ember/'+group+'.'+ext,dir)
const digest=sha(src(code))
const final=['confirm','transfer'].includes(group)
const rival=['war','transfer'].includes(group)?'v124':'v131'
const base=group==='confirm'?1270:1310
const jobs=final?[2,3,4].flatMap(sides=>maps('dev',sides,24,base*12)
  .flatMap((c,i)=>{
    const config={...c,seed:base*1e6+(sides-2)*1e7+(i*5172197+2196461)%1e7}
    if(config.townLimits?.actions===1&&i>=12)config.fog=i%6===2?'off':'partial'
    return config.races.map((_,seat)=>({i,config,seat}))
  })):schedule(group)
function play(job){
  let equips=0,works=0
  const model=Object.assign(Object.create(M),{v12dTurn:s=>rival==='v124'?M.v12dTurn(s):M.v131Turn(s),
    v13Turn:s=>M.v134Arsenal(s,'ember',k=>k==='works'?works++:equips++)})
  return {...match(job,{M:model,playFFA}),works,equips}
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const data=summary?rows(out('jsonl')):await batch(file,'fire/'+group+'/'+digest,jobs,play,+process.argv[3])
if(data){
  assert.equal(jobs.length,data.length)
  const encoded=data.map(t=>JSON.stringify(t)+'\n').join('')
  const prior=final?null:rows(new URL(group+'/final.jsonl',dir))
  for(const [j,{i,config,seat,openingHash,actionsSHA256,works,equips}] of data.entries()){
    assert.deepEqual({i,config,seat},jobs[j])
    if(seat)assert.equal(openingHash,data[j-1].openingHash)
    if(prior){
      assert.equal(openingHash,prior[j].openingHash)
      if(!works&&!equips)assert.equal(actionsSHA256,prior[j].actionsSHA256)
    }
  }
  const report={digest,sha:sha(encoded),rival,games:data.length,wins:data.filter(t=>t.result.winner===t.seat).length,
    timeouts:data.filter(t=>t.result.reason==='timeout').length}
  output(out('jsonl'),encoded)
  output(out('json'),JSON.stringify(report,null,2)+'\n')
  console.log(report)
}
