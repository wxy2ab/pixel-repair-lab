import './mistvale-v13-fast.mjs'
import {M,dir} from './mistvale-v13-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {maps} from './mistvale-v13-maps.mjs'
import {batch,sha,src,output} from './mistvale-parallel.mjs'
import {createHash} from 'node:crypto'
import {isMainThread,workerData} from 'node:worker_threads'
import assert from 'node:assert/strict'
await import('../games/mistvale/v13-front.js')
const [block,n,workers]=isMainThread?process.argv.slice(2):workerData.split('/')
const wave=+block>0
if(wave)await import('../games/mistvale/v13-wave.js')
const stamp=sha(src(new URL('../games/mistvale/v13-'+(wave?'wave':'front')+'.js',import.meta.url))+JSON.stringify(M.v13Model))
const jobs=[]
if(isMainThread){
  assert.ok(+n>0&&+n<=300&&+block>=0&&+block<10)
  for(let i=0;i<+n;i++){
    const sides=i%3+2
    const [config]=maps('train',sides,1,4000+300*block+Math.floor(i/3))
    const seat=Math.floor(i/18)%sides
    for(let k=0;k<3;k++)jobs.push({i,config,seat,k})
  }
}
function game({i,config,seat,k}){
  const hash=createHash('sha256'),steps=[]
  let terrainHash
  const result=playFFA(config,config.races.map((_,j)=>s=>{
    if(j!==seat)return M.v12dTurn(s)
    terrainHash??=sha(JSON.stringify(M.mapOf(s).tiles))
    steps.push(M.v13State(s))
    return wave?M.v13Wave(s,k):M.v13Front(s,k)
  }),null,(s,j,a)=>hash.update(JSON.stringify([j,s.round,a])+'\n'))
  return {i,config,seat,k,terrainHash,steps,result,actionsSHA256:hash.digest('hex')}
}
const rows=await batch(new URL(import.meta.url),[block,n,stamp].join('/'),jobs,game,workers)
if(rows){
  const text=rows.map(g=>JSON.stringify(g)).join('\n')+'\n'
  output(new URL('macro/front-'+block+'.jsonl',dir),text)
  output(new URL('macro/front-'+block+'.json',dir),JSON.stringify({stamp,block,n,sha:sha(text)})+'\n')
  for(let sides=2;sides<=4;sides++){
    const subset=rows.filter(g=>g.config.sides===sides)
    console.log(sides,subset.length/3,[0,1,2].map(k=>subset.filter(g=>g.k===k&&g.seat===g.result.winner).length))
  }
}
