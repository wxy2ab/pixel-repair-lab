// Paired, deterministic, faction-specific training. Each arm takes the
// same seat on each opening, once against each frozen generation.
import {M,dir} from './mistvale-v134-release.mjs'
import {maps} from './mistvale-v131-maps.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {paired} from './mistvale-v131-paired.mjs'
import {batch,output,rows,src,sha} from './mistvale-parallel.mjs'
import {workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url),dest=k=>new URL('../q-v135/races/'+k,dir)
const [group,labels]=workerData?workerData.split('/').slice(1,3):process.argv.slice(2)
const modes=labels.split(',')
const confirm=group==='confirm',count=24
assert.ok(['train','confirm'].includes(group))
await import(dest('candidates.js'))
const policies=confirm?JSON.parse(src(dest('candidate.json'))).choice:null
const digest=sha(src(dest('candidates.js'))+(confirm?JSON.stringify(policies):''))
function jobs(race){
  const sides=race===4?4:2
  const id=(confirm?1370:1350)+(sides-2)*(confirm?2:5)
  return maps('dev',sides,count,Math.floor(id*12)).flatMap((c,i)=>{
    const seat=(Math.floor(i/6)+i)%sides
    const races=c.races.map(r=>(r+race-c.races[seat]+6)%6)
    const seed=id*1e6+(i*1354469+1124721)%4000000
    const config={...c,races,race:races[0],seed}
    if(c.townLimits?.actions===1&&i>=12)config.fog=i%6===2?'off':'partial'
    return ['v124','v131'].flatMap(rival=>modes.map(mode=>({i,config,seat,rival,mode})))
  })
}
const tasks=[...jobs(1),...jobs(4)]
function play({i,config,seat,rival,mode}){
  const changed={}
  const pilot=mode==='best'?policies[config.sides===4?'tide':'dusk']:mode
  const api=Object.assign(Object.create(M),{
    v12dTurn:s=>rival==='v131'?M.v131Turn(s):M.v12dTurn(s),
    v13Turn:s=>M.races135Pilot(s,M.v134Turn(s),pilot,k=>changed[k]=(changed[k]??0)+1)
  })
  return {...match({i,config,seat},{M:api,playFFA}),mode,rival,changed}
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const result=summary?tasks.map(()=>null):await batch(file,'race135/'+group+'/'+labels+'/'+digest,tasks,play,process.argv[4])
if(result){
  for(const [k,mode] of modes.entries()){
    const path=dest(group+'-'+mode+'.jsonl')
    const games=summary?rows(path):result.filter((t,i)=>i%modes.length===k)
    const base=mode==='base'?games:rows(dest(group+'-base.jsonl'))
    const schedule=tasks.filter(t=>t.mode===mode)
    assert.equal(games.length,schedule.length)
    for(const [j,{i,config,seat,rival,mode:m,openingHash,terrainHash}] of games.entries()){
      assert.deepEqual({i,config,seat,rival,mode:m},schedule[j])
      assert.equal(openingHash,base[j].openingHash)
      assert.equal(terrainHash,base[j].terrainHash)
    }
    const lines=games.map(t=>JSON.stringify(t)+'\n').join('')
    const out={digest,sha:sha(lines)}
    for(const race of [1,4]){
      const label=race===1?'dusk':'tide'
      const scores=out[label]={}
      for(const rival of ['v124','v131']){
        const f=t=>t.config.races[t.seat]===race&&t.rival===rival
        const ts=games.filter(f)
        scores[rival]={...paired(ts,base.filter(f)).all,timeouts:ts.filter(t=>t.result.reason==='timeout').length}
      }
      console.log(group,mode,label,...Object.values(scores).map(t=>[t.wins,t.timeouts]))
    }
    output(path,lines)
    output(dest(group+'-'+mode+'.json'),JSON.stringify(out,null,2)+'\n')
  }
}
