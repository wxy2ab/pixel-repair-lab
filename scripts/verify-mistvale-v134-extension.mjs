// Independent check for a late reinforcement or armament candidate.
// Neither the release panels nor their seeds participate in selection.
import {M,dir} from './mistvale-v134-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {schedule} from './arena-mistvale-v134.mjs'
import {batch,output,sha,src,rows} from './mistvale-parallel.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import assert from 'node:assert/strict'
import {workerData} from 'node:worker_threads'
const file=new URL(import.meta.url)
const path=k=>new URL('league/'+k,dir)
for(const k of ['arsenal','relief'])await import(path(k+'.js'))
const flags=(workerData?.split('/')[2]??process.argv[2]).split(',')
const modes=['normal',...flags]
const digest=sha(['relief','arsenal'].map(k=>src(path(k+'.js'))).join('\n')+JSON.stringify(modes))
const jobs=['dev','check'].flatMap(group=>schedule(group).flatMap(t=>modes.map(mode=>({...t,mode,group}))))
function play({mode,group,...job}){
  const count={}
  const fn=['normal','fund','guard','screen'].includes(mode)?M.v134Relief:M.v134Arsenal
  const api=Object.assign(Object.create(M),{v12dTurn:s=>group==='dev'?M.v12dTurn(s):M.v131Turn(s),
    v13Turn:s=>fn(s,mode,k=>count[k]=(count[k]??0)+1)})
  return {...match(job,{M:api,playFFA}),mode,group,count}
}
const check=process.argv.includes('--summary')
if(check)assert.equal(process.argv.at(-1),'--verify')
const data=check?rows(path('extension.jsonl')):await batch(file,'extension/'+digest+'/'+flags.join(','),jobs,play,+process.argv[3])
if(data){
  assert.equal(jobs.length,data.length)
  const encoded=data.map(t=>JSON.stringify(t)+'\n').join('')
  const report={digest,sha:sha(encoded),modes}
  const seeds=new Set(['league','war','replay','head'].flatMap(k=>schedule(k).map(t=>t.config.seed)))
  for(const [j,{i,config,seat,mode,group}] of data.entries()){
    assert.deepEqual({i,config,seat,mode,group},jobs[j])
    assert.ok(!seeds.has(config.seed))
  }
  for(const group of ['dev','check']){
    const base=data.filter(t=>t.mode==='normal'&&t.group===group)
    const scores=report[group]={}
    for(const mode of modes){
      const games=data.filter(t=>t.mode===mode&&t.group===group)
      const t=paired(games,base)
      for(const [i,g] of games.entries())if(!Object.keys(g.count).length)assert.equal(g.actionsSHA256,base[i].actionsSHA256)
      scores[mode]={...t.all,byCount:[t.duel.wins,t.three.wins,t.four.wins],
        timeouts:games.filter(t=>t.result.reason==='timeout').length}
      console.log(group,mode,scores[mode].wins,scores[mode].byCount,scores[mode].timeouts)
    }
  }
  output(path('extension.jsonl'),encoded)
  output(path('extension.json'),JSON.stringify(report,null,2)+'\n')
}
