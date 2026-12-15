import './mistvale-v13-fast.mjs'
import {M,dir} from './mistvale-v13-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {maps} from './mistvale-v13-maps.mjs'
import {batch,sha,src,output} from './mistvale-parallel.mjs'
import {createHash} from 'node:crypto'
import {isMainThread,workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
await import('../games/mistvale/v13-reserve.js')
const [block,n,workers]=isMainThread?process.argv.slice(2):workerData.split('/')
const stamp=sha(['reserve','control','control-weights','front','wave'].map(f=>
  src(new URL('../games/mistvale/v13-'+f+'.js',import.meta.url))).join('')+JSON.stringify(M.v13Model))
const jobs=[]
if(isMainThread){
  assert.ok(+n>0&&+n<=400&&+block>=0&&+block<10)
  for(let sides=2;sides<=4;sides++){
    const configs=maps('train',sides,500,8000+500*block)
      .filter(g=>g.victory==='eliminate'||+block>=2&&g.townLimits)
    for(let i=0;i<n;i++){
      const config=configs[i],seat=(Math.floor(i/6)+i)%sides
      for(let k=0;k<3;k++)jobs.push({i,config,seat,k})
    }
  }
}
function game({i,config,seat,k}){
  const hash=createHash('sha256'),steps=[]
  let terrainHash
  const result=playFFA(config,config.races.map((_,j)=>s=>{
    if(j!==seat)return M.v12dTurn(s)
    terrainHash??=sha(JSON.stringify(M.mapOf(s).tiles))
    const x=M.v13State(s),q=M.v13Compare(x),pick=M.v13Deploy(s,x,q)
    steps.push({x,pick})
    return k?M.v13Reserve(s,k):M.v13Driver(s,pick,M.v13Model,true)
  }),null,(s,j,a)=>hash.update(JSON.stringify([j,s.round,a])+'\n'))
  return {i,config,seat,k,terrainHash,steps,result,actionsSHA256:hash.digest('hex')}
}
const rows=await batch(new URL(import.meta.url),[block,n,stamp].join('/'),jobs,game,workers)
if(rows){
  const text=rows.map(g=>JSON.stringify(g)).join('\n')+'\n'
  output(new URL('macro/reserve-'+block+'.jsonl',dir),text)
  output(new URL('macro/reserve-'+block+'.json',dir),JSON.stringify({stamp,block,n,sha:sha(text)})+'\n')
  for(let sides=2;sides<=4;sides++){
    const subset=rows.filter(g=>g.config.sides===sides)
    console.log(sides,subset.length/3,[0,1,2].map(k=>subset.filter(g=>g.k===k&&g.seat===g.result.winner).length))
  }
}
