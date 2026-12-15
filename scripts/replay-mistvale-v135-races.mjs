// Diagnostic interventions on the five historical wins that V13.4 lost.
// None of these cases enter the paired faction fit or the release table.
import assert from 'node:assert/strict'
import {M,dir} from './mistvale-v134-release.mjs'
import {rows,src,sha,batch,output} from './mistvale-parallel.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
const dest=k=>new URL('../q-v135/races/'+k,dir)
await import(dest('candidates.js'))
const cases=rows(dest('diagnosis.jsonl')).filter(t=>t.v133.win&&!t.v134.win)
const historical=rows(new URL('ember/war.jsonl',dir))
const jobs=cases.flatMap(t=>['activation','delay','supply'].map(mode=>({
  mode,j:t.j,round:t.first[0].from[0],name:t.name
})))
function play({j,mode,round,name}){
  const {i,config,seat}=historical[j],count={}
  const api=Object.assign(Object.create(M),{v13Turn:s=>mode==='activation'?
    (s.round===round?M.v133Turn(s):M.v134Turn(s)):
    M.races135Pilot(s,M.v134Turn(s),mode,k=>count[k]=(count[k]??0)+1)})
  return {j,mode,round,name,count,...match({i,config,seat},{M:api,playFFA})}
}
const summary=process.argv.includes('--summary')
if(summary)assert.equal(process.argv.at(-1),'--verify')
const key=dest('branches.jsonl')
const data=summary?rows(key):await batch(new URL(import.meta.url),'branch135',jobs,play,process.argv[2])
if(data){
  assert.equal(data.length,jobs.length)
  for(const [index,g] of data.entries()){
    const {mode,j,round,name}=g
    assert.deepEqual({mode,j,round,name},jobs[index])
    for(const k of ['config','seat','terrainHash','openingHash'])assert.deepEqual(g[k],historical[j][k])
    console.log(g.name,g.config.seed,g.mode,g.result.winner===g.seat,g.result.reason,g.result.rounds)
  }
  const encoded=data.map(t=>JSON.stringify(t)+'\n').join('')
  output(key,encoded)
  output(dest('branches.json'),JSON.stringify({digest:sha(src(dest('candidates.js'))),sha:sha(encoded)},null,2)+'\n')
}
