// Second candidate, on the same 48 previously sampled focal openings.
// By construction these are now validation data for the choice.
import {M} from './mistvale-v135-runtime.mjs'
import {read,path,policyDigest} from './arena-mistvale-v135.mjs'
import {batch,output,src,sha} from './mistvale-parallel.mjs'
import {match} from './arena-mistvale-v13.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import assert from 'node:assert/strict'
const file=new URL(import.meta.url),key='coast/air'
const base=read('coast/confirm').filter(t=>t.mode==='core')
const names={arms:['a2'],cells:[],bias:[1]}
const before=M.v135Model,a=before.prior,b=a.prior,c=b.prior
const model={...before,prior:{...a,prior:{...b,prior:{...c,choice:{open:names,coast:names,land:names}}}}}
function play({i,config,seat,rival}){
  const api=Object.assign(Object.create(M),{v12dTurn:s=>rival==='v131'?M.v131Turn(s):M.v12dTurn(s),v13Turn:s=>M.v135Turn(s,model)})
  return {...match({i,config,seat},{M:api,playFFA}),rival}
}
const digest=sha(src(file)+policyDigest('final'))
const games=process.argv.includes('--summary')?read(key):await batch(file,'air135/'+digest,base,play,process.argv[2])
if(games){
  assert.equal(games.length,96)
  for(const [i,t] of games.entries())for(const key of ['config','rival','seat','i','openingHash','terrainHash'])assert.deepEqual(t[key],base[i][key])
  const won=t=>t.seat===t.result.winner,timed=t=>t.result.reason==='timeout',scores={}
  for(const rival of ['v131','v124']){
    const [a,b]=[games,base].map(list=>list.filter(t=>t.rival===rival))
    scores[rival]={n:a.length,priorWins:b.filter(won).length,wins:a.filter(won).length,
      priorTimeouts:b.filter(timed).length,timeouts:a.filter(timed).length,
      gained:a.filter((t,i)=>won(t)&&!won(b[i])).length,lost:a.filter((t,i)=>!won(t)&&won(b[i])).length}
  }
  const lines=games.map(t=>JSON.stringify(t)+'\n').join('')
  output(path(key+'.jsonl'),lines)
  output(path(key+'.json'),JSON.stringify({digest,sha:sha(lines),scores},null,2)+'\n')
  console.log(scores)
}
