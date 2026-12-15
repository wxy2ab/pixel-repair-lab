// Test supply and equipment changes on the exact same seat as V13.4.
// The first pool also generates the shared reference trajectory.
import {M,dir} from './mistvale-v134-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {schedule} from './arena-mistvale-v134.mjs'
import {batch,output,sha,src,rows} from './mistvale-parallel.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url)
const path=k=>new URL('league/'+k,dir)
const name=workerData?.split('/')[0]??process.argv[2]
assert.ok(['relief','arsenal'].includes(name))
const relief=name==='relief'
await import(path(name+'.js'))
const run=relief?M.v134Relief:M.v134Arsenal
const digest=sha(src(path(name+'.js')))
const modes=relief?['normal','screen','fund','guard']:['ember','rift','early','steel']
const jobs=schedule('league').flatMap(t=>modes.map(mode=>({...t,mode})))
function play({mode,...job}){
  const count=relief?{sales:0,steps:0}:{works:0,equips:0}
  const api=Object.assign(Object.create(M),{v12dTurn:s=>M.v131Turn(s),v13Turn:s=>run(s,mode,k=>count[k]++)})
  return {...match(job,{M:api,playFFA}),mode,...count}
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const data=summary?rows(path(name+'.jsonl')):await batch(file,name+'/'+digest,jobs,play,+process.argv[3])
if(data){
  assert.equal(jobs.length,data.length)
  const encoded=data.map(t=>JSON.stringify(t)+'\n').join('')
  const report={digest,sha:sha(encoded)}
  const base=(relief?data:rows(path('relief.jsonl'))).filter(t=>t.mode==='normal')
  for(const [j,{i,seat,config,mode}] of data.entries())assert.deepEqual({i,seat,config,mode},jobs[j])
  for(const mode of modes){
    const games=data.filter(t=>t.mode===mode)
    const t=paired(games,base)
    for(const [i,g] of games.entries())if(!g.works&&!g.equips&&!g.steps&&!g.sales)
      assert.equal(g.actionsSHA256,base[i].actionsSHA256)
    report[mode]={...t.all,byCount:[t.duel.wins,t.three.wins,t.four.wins],
      timeouts:games.filter(t=>t.result.reason==='timeout').length}
    console.log(mode,report[mode])
  }
  output(path(name+'.jsonl'),encoded)
  output(path(name+'.json'),JSON.stringify(report,null,2)+'\n')
}
