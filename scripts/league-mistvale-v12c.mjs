// One physical seat plays the contender. No reduced search, extra resources
// or opponent alliances. The adapters are isolated in separate workers.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {workerData} from 'node:worker_threads'
import {batch,sha,src,output,rows} from './mistvale-parallel.mjs'
import {dir,schedule,faction} from './mistvale-v12c-maps.mjs'
import {M} from './mistvale-v12b-runtime.mjs'
await import('../games/mistvale/v12-balance.js')
const file=new URL(import.meta.url)
const [split,pool]=(workerData??process.argv.slice(2,4).join('/')).split('/')
const replay=split==='replay'
const stage=replay?process.argv[4]:split
const train=stage==='train',prior=stage==='baseline'
assert.ok(['duel','triad','wide'].includes(pool))
if(!prior){
  await import('../games/mistvale/v12-tide.js')
  await import('../games/mistvale/v12-triad.js')
  await import('../games/mistvale/v12-marshal.js')
  if(!train)await import('./mistvale-v12c-runtime.mjs')
}
const adapter=pool==='duel'?'mistvale-league':'mistvale-free-for-all'
const arena=await import('./'+adapter+'.mjs')
const play=arena.playLeague??arena.playFFA
const deps=['units','engine','economy','v11-command','v11-policy','v11-weights','v12b-policy',
  'v12-league','v12-fortress','v12-fronts','v12-league-weights','v12-balance',
  ...prior?[]:['v12-tide','v12-triad','v12-marshal'],
  ...stage==='test'?['v12-marshal-weights','v12c-policy']:[]]
const digest=sha([file,'mistvale-v12c-maps.mjs',adapter+'.mjs',...deps.map(n=>'../games/mistvale/'+n+'.js')]
  .map(f=>sha(src(new URL(f,file)))).join('-'))
const games=schedule(stage).filter(r=>r.pool===pool)
const jobs=train?games.flatMap(g=>M.v12MarshalOptions(pool,faction(g.config,g.seat))
  .map(plan=>({...g,plan}))):games
const target=new URL(stage+'-'+pool+'.jsonl',dir)
function run(job){
  const {i,config,seat}=job,n=config.sides??2
  let openingHash,terrainHash,x,plan
  const hash=createHash('sha256'),turns=Array(n).fill(0)
  const players=turns.map((_,j)=>s=>{
    turns[j]++
    if(j!==seat)return M.v11Turn(s)
    if(!prior){
      const input=M.v12MarshalInputs(s)
      if(!x)x=input
      else assert.deepEqual(x,input)
    }
    const t=prior?M.v12bTurn(s):train?M.v12MarshalOption(s,job.plan):M.v12cTurn(s)
    plan??=t.plan.name
    assert.equal(plan,t.plan.name)
    if(train)assert.equal(plan,job.plan)
    return t
  })
  const effect=turns.map(()=>({build:0,trade:0,project:0,train:0,craft:0,hire:0,
    attack:0,water:0,shore:0,screen:0,ward:0,wind:0}))
  const result=play(config,players,(s,j)=>{
    if(!openingHash){
      openingHash=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
      terrainHash=sha(JSON.stringify(M.mapOf(s).tiles))
    }
  },(s,j,a)=>{
    hash.update(JSON.stringify([j,s.round,a])+'\n')
    const f=effect[j],use=M.townCounts(s),cap=config.townLimits
    if(cap)assert.ok(use.actions<=cap.actions&&use.trade<=cap.trade)
    if(replay&&process.argv.includes('--trace'))console.log(JSON.stringify({seat:j+1,round:s.round,use,a}))
    f.build+=+['capital','build','upgrade'].includes(a.op)
    f.trade+=+['buy','sell'].includes(a.op)
    f.project+=+(a.op==='project')
    f.craft+=+(a.op==='craft')
    f.train+=+(a.op==='train'||a.kind==='learn'||a.kind==='levelHero'&&a.method!=='xp')
    f.hire+=+(a.kind==='recruit'||a.kind==='hire')
    f.ward+=+(a.order==='ward')
    f.wind+=+(a.item==='tailwind')
    if(a.kind==='attack'){
      const tile=u=>M.mapOf(s).tiles[u.y][u.x]
      const u=s.units.find(u=>u.id===a.id),v=s.units.find(v=>v.id===a.target)
      f.attack++
      if(tile(u)==='w'){f.water++;if(tile(v)!=='w')f.shore++}
      if(s.units.some(g=>!g.side&&['armor','line'].includes(M.formation(g))&&
        M.distance(u,g)===1&&M.distance(v,g)===M.distance(u,v)-1))f.screen++
    }
  })
  assert.ok(turns.every(t=>t>0)&&openingHash&&plan&&(prior||x.every(Number.isFinite)))
  return {pool,i,config,seat,plan,x,openingHash,terrainHash,turns,effect,result,actionsSHA256:hash.digest('hex')}
}
if(replay){
  const seed=Number(process.argv[5]),seat=Number(process.argv[6])-1
  const id=job=>job.config.seed===seed&&job.seat===seat&&(!train||job.plan===process.argv[7])
  const index=jobs.findIndex(id)
  assert.ok(index>=0,'Use pool, split, seed, one-based seat and (for training) plan')
  const original=rows(target)[index],actual=run(jobs[index])
  assert.equal(JSON.stringify(actual),JSON.stringify(original))
  console.log('Verified',seed,seat+1,actual.actionsSHA256)
}else{
  // Dispatch slower open-information fights first. Persist in schedule order.
  const ranked=jobs.map((job,index)=>({job,index})).sort((a,b)=>
    cost(b.job.config)-cost(a.job.config)||a.index-b.index)
  function cost(c){return (c.fog==='off'?20:c.fog==='partial'?4:1)*(c.size===4?2:1)*
    (c.sides??2)*(c.townLimits?1:3)}
  const result=await batch(file,stage+'/'+pool+'/'+digest,ranked,
    ({job,index})=>({row:run(job),index}),process.argv[4])
  if(result){
    const records=result.sort((a,b)=>a.index-b.index).map(r=>r.row)
    const text=records.map(r=>JSON.stringify(r)).join('\n')+'\n'
    const stats=Object.entries(Object.groupBy(records,r=>r.plan)).map(([plan,g])=>({
      plan,games:g.length,wins:g.filter(t=>t.seat===t.result.winner).length,
      draws:g.filter(t=>t.result.winner===null).length}))
    output(target,text)
    output(new URL(stage+'-'+pool+'.json',dir),JSON.stringify({digest,sha256:sha(text),stats},null,2)+'\n')
    console.table(stats)
  }
}
