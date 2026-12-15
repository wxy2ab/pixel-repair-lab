// Offline league. Warm-up explores complete macro continuations, then the
// bootstrap network plays against both itself and the previous champion.
import './mistvale-v13-fast.mjs'
import {M,dir} from './mistvale-v13-runtime.mjs'
import {playFFA} from './mistvale-free-for-all.mjs'
import {maps} from './mistvale-v13-maps.mjs'
import {batch,src,sha,output} from './mistvale-parallel.mjs'
import {random} from './mistvale-v13-mlp.mjs'
import {isMainThread,workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const [stage,count,workers]=isMainThread?process.argv.slice(2):workerData.split('/')
assert.ok(['duel','multi','self'].includes(stage)&&Number.isInteger(+count)&&+count>0)
const source=name=>src(new URL(name,import.meta.url))
const prior=stage==='self'?JSON.parse(src(new URL('macro/bootstrap.json',dir))):null
const model={...M.v13Model,policy:prior}
const stamp=sha(['sample-mistvale-v13.mjs','mistvale-v13-maps.mjs','mistvale-v13-mlp.mjs',
  'mistvale-free-for-all.mjs',...['command','economy','search','tactical','policy'].map(f=>'../games/mistvale/v13-'+f+'.js')]
  .map(source).join('')+JSON.stringify(prior))
function fixtures(){
  const jobs=[]
  for(let i=0;i<count;i++){
    const n=stage==='duel'?2:stage==='multi'?3+i%2:2+i%3
    const [config]=maps('train',n,1,(stage==='self'?2000:0)+Math.floor(i/(stage==='duel'?1:stage==='multi'?2:3)))
    const seat=Math.floor(i/(stage==='multi'?2:1))%n
    if(stage==='self')jobs.push({config,i,seat,arm:-1})
    else for(let arm=0;arm<3;arm++)jobs.push({config,i,seat,arm})
  }
  return jobs
}
function run({config,i,seat,arm}){
  const rng=random(config.seed^91327),policies=[],steps=[],trace=createHash('sha256')
  let terrainHash
  const players=config.races.map((_,j)=>{
    const train=arm===-1?(i%4!==1||j===seat):j===seat
    policies.push(train?arm<0?'self':'explore':'12.4')
    return s=>{
      terrainHash??=sha(JSON.stringify(M.mapOf(s).tiles))
      if(!train)return M.v12dTurn(s)
      const x=M.v13State(s)
      assert.ok(x.every(Number.isFinite)&&x.length===45)
      // Keep initial matched alternatives comparable. In self-play
      // independently explore options at each seat on new map seeds.
      const k=arm===-1?(rng()<.25?Math.floor(rng()*(s.round>11||x[42]?2:3)):M.v13Pick(s,x,model)):
        arm===2&&s.round>11?0:arm
      steps.push({j,r:s.round,k,x})
      return M.v13Option(s,k,model)
    }
  })
  const result=playFFA(config,players,null,(s,j,a)=>{
    trace.update(JSON.stringify([j,s.round,a])+'\n')
  })
  return {i,config,seat,arm,policies,terrainHash,steps,result,actionsSHA256:trace.digest('hex')}
}
const jobs=isMainThread?fixtures():[]
const data=await batch(new URL(import.meta.url),[stage,count,stamp].join('/'),jobs,run,workers)
if(isMainThread){
  const text=data.map(t=>JSON.stringify(t)).join('\n')+'\n'
  const meta={stamp,count:+count,stage,games:data.length,steps:data.reduce((a,b)=>a+b.steps.length,0),sha:sha(text)}
  output(new URL('macro/'+stage+'.jsonl',dir),text)
  output(new URL('macro/'+stage+'.json',dir),JSON.stringify(meta,null,2)+'\n')
  console.log(meta)
}
