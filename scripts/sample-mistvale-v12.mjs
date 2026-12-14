// All options play the same opening from *both* seats. No retries,
// weakened search or termination before the engine reaches a result.
import {M} from './mistvale-v11-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import {src,batch,output,sha} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
await import('../games/mistvale/v12-command.js')

import {workerData} from 'node:worker_threads'
const [workers,selection,mode]=process.argv.slice(2)
const pool=workerData?.split('/')[0]??selection
assert.ok(['open','capped'].includes(pool))
const capped=pool==='capped',count=capped?36:72
if(capped)await import('../games/mistvale/v12-policy.js')
const file=new URL(import.meta.url)
const data=new URL('../training/mistvale/q-v12/',file)
const digest=sha([file,new URL('mistvale-league.mjs',file),new URL('../games/mistvale/v12-command.js',file),
  ...(capped?[new URL('../games/mistvale/v12-policy.js',file)]:[]),
  ...['command','policy','weights'].map(x=>new URL('../games/mistvale/v11-'+x+'.js',file))]
  .map(f=>sha(src(f))).join('-'))
function opening(i){
  const block=Math.floor(i/6),race=i%6
  const config={seed:(capped?86200000:86100000)+i,size:3+((race+block)%2),
    race,opponent:(5*race+block+1)%6,richness:1+(race+Math.floor(block/2))%3,
    fog:['all','off','partial'][(race+block)%3]}
  if(capped){
    const actions=1+(race+2*block)%3
    config.townLimits={actions,trade:actions===3?2:1}
  }
  return config
}
const jobs=[]
for(let i=0;i<count;i++)for(const side of [0,1])for(let k=0;k<4;k++)jobs.push({i,side,k})
function run({i,side,k}){
  const config=opening(i),hash=createHash('sha256')
  let x,openingHash
  const controls=[s=>{
    if(!x)x=M.v12Features(s)
    return capped?M.v12LimitedPlan(s,k):M.v12Sortie(s,k)
  },s=>M.v11Turn(s)]
  if(side)controls.reverse()
  const effect={trade:0,recruit:0,rearm:0,wind:0,ward:0}
  const outcome=playLeague(config,controls,(s,seat)=>{
    if(s.round===1&&!seat)openingHash=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
  },(v,seat,a)=>{
    hash.update(JSON.stringify([seat,v.round,a])+'\n')
    if(seat!==side)return
    effect.trade+=Number(a.op==='buy'||a.op==='sell')
    effect.recruit+=Number(a.kind==='recruit')
    effect.rearm+=Number(a.item==='skyhorn')
    effect.wind+=Number(a.item==='elixir'||a.item==='tailwind')
    effect.ward+=Number(a.order==='ward')
  })
  assert.ok(x?.every(Number.isFinite)&&openingHash)
  return {i,config,openingHash,side,k,x,...outcome,effect,actionsSHA256:hash.digest('hex')}
}
const result=await batch(file,pool+'/'+digest,jobs,run,workers)
if(result){
  const text=result.map(r=>JSON.stringify(r)).join('\n')+'\n'
  assert.equal(new Set(result.map(r=>r.openingHash)).size,count)
  output(new URL(pool+'.jsonl',data),text,mode)
  const stats=[0,1,2,3].map(k=>{
    const games=result.filter(r=>r.k===k)
    return {k,played:games.length,wins:games.filter(r=>r.winner===r.side).length,
      draws:games.filter(r=>r.winner===null).length}
  })
  output(new URL(pool+'.json',data),JSON.stringify({digest,count,sha256:sha(text),stats},null,2)+'\n',mode)
  console.log(stats)
}
