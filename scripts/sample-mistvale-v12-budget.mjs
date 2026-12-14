// All options play the same opening from *both* seats. No retries,
// weakened search or termination before the engine reaches a result.
import {M} from './mistvale-v12-runtime.mjs'
import {playLeague} from './mistvale-league.mjs'
import {src,batch,output,sha} from './mistvale-parallel.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
await import('../games/mistvale/v12-budget.js')

const [workers,mode]=process.argv.slice(2)
const file=new URL(import.meta.url)
const data=new URL('../training/mistvale/q-v12x/',file)
const digest=sha([file,new URL('mistvale-league.mjs',file),
  ...['v12-budget','v12-command','v12-policy','v11-command','v11-policy','v11-weights']
    .map(x=>new URL('../games/mistvale/'+x+'.js',file))]
  .map(f=>sha(src(f))).join('-'))
const pool='budget',count=96
const budgets=[[1,1],[2,1],[3,2],[0,1],[1,1],[2,1],[3,1],[2,2]]
function opening(i){
  const race=i%6,b=Math.floor(i/6),t=b%8
  const [actions,trade]=budgets[t]
  const flip=b>>3
  const weather=(race+t+flip*3)%6
  return {
    seed:88200000+i,size:3+((race+flip+(t>>1))%2),
    race,opponent:(race+1+(t+flip*2)%5)%6,
    richness:1+(race+t+flip)%3,
    fog:weather<4?'all':weather===4?'off':'partial',townLimits:{actions,trade}
  }
}
const jobs=[]
for(let i=0;i<count;i++)for(const side of [0,1])for(let k=0;k<4;k++)jobs.push({i,side,k})
function run({i,side,k}){
  const config=opening(i),hash=createHash('sha256')
  let x,openingHash
  const controls=[s=>{
    if(!x)x=M.v12BudgetInputs(s)
    else assert.deepEqual(M.v12BudgetInputs(s),x)
    return M.v12BudgetOption(s,k)
  },s=>M.v11Turn(s)]
  if(side)controls.reverse()
  const effect={trade:0,recruit:0,build:0,train:0,craft:0,rearm:0,wind:0,ward:0}
  const outcome=playLeague(config,controls,(s,seat)=>{
    if(s.round===1&&!seat)openingHash=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
  },(v,seat,a)=>{
    hash.update(JSON.stringify([seat,v.round,a])+'\n')
    if(seat!==side)return
    effect.trade+=Number(a.op==='buy'||a.op==='sell')
    effect.build+=Number(['build','upgrade','capital'].includes(a.op))
    effect.train+=Number(a.op==='train'||a.kind==='learn'||a.kind==='levelHero'&&a.method!=='xp')
    effect.craft+=Number(a.op==='craft')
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
