// Public checkpoints only. Stop simulation before the end of the opening.
// Pair with frozen complete rollouts, never pass their outcomes to a player.
import {batch,rows,src,output,sha} from './mistvale-parallel.mjs'
import {dir} from './arena-mistvale-v134.mjs'
import {M} from './mistvale-v134-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const base=k=>new URL(k,dir)
const from=(key,rival)=>rows(base(key+'.jsonl')).map(({config,seat,terrainHash,actionsSHA256})=>({config,seat,terrainHash,actionsSHA256,rival}))
const jobs=[...from('league/v133','v131'),...from('../q-v133/dev/surge','v124')]
const dest=base('league/states.jsonl')
function collect(job){
  const {config,seat,rival,terrainHash}=job
  const obs=[],done={},hash=createHash('sha256')
  try{
    playFFA(config,config.races.map((_,i)=>s=>i===seat?M.v133Turn(s):rival==='v131'?M.v131Turn(s):M.v12dTurn(s)),
      (s,i)=>{
        if(s.round>20)throw done
        if(i===seat&&s.round>=13&&s.units.some(u=>!u.side&&u.type==='leader')){
          const x=M.v134Features(s)
          assert.ok(x.every(Number.isFinite))
          obs.push({round:s.round,x})
        }
      },(s,i,a)=>hash.update(JSON.stringify([i,s.round,a])+'\n'))
    assert.equal(hash.copy().digest('hex'),job.actionsSHA256)
  }catch(e){if(e!==done)throw e}
  return {seed:config.seed,seat,terrainHash,prefix:hash.digest('hex'),obs}
}
const data=await batch(new URL(import.meta.url),'v134sample',jobs,collect,5)
if(data){
  const encoded=data.map(x=>JSON.stringify(x)+'\n').join('')
  output(dest,encoded)
  console.log(sha(encoded),data.reduce((n,t)=>n+t.obs.length,0))
}
