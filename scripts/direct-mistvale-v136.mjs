// One V13.6 seat versus V13.5 opponents. No direct results participate
// in training, candidate selection, or the paired V13.1/V12.4 summaries.
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
import {M} from './mistvale-v136-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {evaluate} from './mistvale-v13-arena-metrics.mjs'
import {oldMaps} from './audit-mistvale-v136.mjs'
import {verifyGames} from './audit-mistvale-v135.mjs'
import {path,lines,read,schedule,digest,write} from './arena-mistvale-v136.mjs'
import {batch,output,sha} from './mistvale-parallel.mjs'
const file=new URL(import.meta.url),key='direct/versus135'
const worker=workerData?.startsWith('direct136/')
async function main(){
  const n=worker?workerData.split('/')[1]:process.argv[2]
  const hash=digest('final'),jobs=schedule('check')
  function play(job){
    const actions={}
    const track=key=>actions[key]=(actions[key]??0)+1
    const api=Object.assign(Object.create(M),{
      v12dTurn:s=>M.v135Turn(s),v13Turn:s=>M.v136Turn(s,{...M.v136Model,track})
    })
    return {...match(job,{M:api,playFFA}),actions}
  }
  const data=process.argv.includes('--summary')?read(key):await batch(file,'direct136/'+n+'/'+hash,jobs,play,n)
  if(!data)return
  const seen=oldMaps()
  for(const k of ['fresh','transfer'])verifyGames(read(k+'/base'),schedule(k),seen)
  const maps=verifyGames(data,jobs,seen)
  assert.equal(maps,72)
  const report={}
  for(const [name,stats] of Object.entries(evaluate(data))){
    const {v124Wins:rivalWins,v124Seats:rivalSeats,v124Rate:rivalRate,...rest}=stats
    report[name]={...rest,rivalWins,rivalSeats,rivalRate}
  }
  const text=lines(data)
  output(path(key+'.jsonl'),text)
  write(key,{rival:'v135',digest:hash,opponentDigest:digest('base'),sha:sha(text),maps,report})
  console.log(report.all)
}
if(import.meta.main||worker)await main()
