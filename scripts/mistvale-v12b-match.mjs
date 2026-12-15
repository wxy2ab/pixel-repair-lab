// Each match has precisely one challenger. All other seats use unmodified
// V11 with search enabled. Different adapters must run in separate processes.
import {workerData} from 'node:worker_threads'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {src,sha,batch,output} from './mistvale-parallel.mjs'
import {dir,schedule,labels} from './mistvale-v12b-maps.mjs'
import {M} from './mistvale-v12x-runtime.mjs'
await import('../games/mistvale/v12-fortress.js')
await import('../games/mistvale/v12-league.js')

export async function tournament(file,training){
  const label=workerData?.split('/')[0]??process.argv[3]
  assert.ok(labels.includes(label))
  const melee=label==='melee',names=M.v12LeagueNames[label]
  if(melee)await import('../games/mistvale/v12-fronts.js')
  if(!training)await import('./mistvale-v12b-runtime.mjs')
  const adapter=melee?'mistvale-free-for-all.mjs':'mistvale-league.mjs'
  const arena=await import('./'+adapter)
  const play=arena.playFFA??arena.playLeague
  const deps=['v11-command','v11-policy','v11-weights','v12-budget','v12-command',
    'v12-policy','v12-fortress','v12-league',...(melee?['v12-fronts','v12-wide']:[]),
    ...(training?[]:['v12b-policy','v12-league-weights'])]
  const sources=[file,import.meta.url,'mistvale-v12b-maps.mjs',adapter,
    ...deps.map(n=>'../games/mistvale/'+n+'.js')]
  const digest=sha(sources.map(f=>sha(src(new URL(f,import.meta.url)))).join('-'))
  const jobs=schedule(label,training,training?names.length:1)
  function run({i,config,seat,option}){
    const n=config.sides??2,hash=createHash('sha256')
    const turns=Array(n).fill(0)
    const effect={trade:0,build:0,recruit:0,train:0,craft:0,project:0,wind:0,attack:0}
    let x,openingHash,plan
    const players=turns.map((_,j)=>s=>{
      turns[j]++
      if(j!==seat)return M.v11Turn(s)
      const input=M.v12LeagueInputs(s)
      if(!x)x=input
      else assert.deepEqual(input,x)
      const d=training?M.v12LeagueOption(s,label,option):M.v12bTurn(s)
      if(!plan)plan=d.plan.name
      assert.equal(d.plan.name,plan)
      assert.ok(names.includes(plan))
      return d
    })
    const result=play(config,players,(s,j)=>{
      if(!openingHash)openingHash=sha(JSON.stringify([M.mapOf(s),s.units,s.gold,s.eco]))
    },(s,j,a)=>{
      hash.update(JSON.stringify([j,s.round,a])+'\n')
      if(j!==seat)return
      effect.trade+=+(a.op==='buy'||a.op==='sell')
      effect.build+=+['build','upgrade','capital'].includes(a.op)
      effect.recruit+=+(a.kind==='recruit')
      effect.train+=+(a.op==='train'||a.kind==='learn'||a.kind==='levelHero'&&a.method!=='xp')
      effect.craft+=+(a.op==='craft')
      effect.project+=+(a.op==='project')
      effect.wind+=+(a.item==='tailwind')
      effect.attack+=+(a.kind==='attack')
    })
    assert.ok(x?.every(Number.isFinite)&&turns.every(t=>t>0)&&openingHash)
    return {i,config,seat,plan,x,openingHash,turns,effect,result,actionsSHA256:hash.digest('hex')}
  }
  const data=await batch(new URL(file),label+'/'+digest,jobs,run,process.argv[2])
  if(!data)return
  const maps=new Set(jobs.map(j=>j.i)).size
  assert.equal(new Set(data.map(r=>r.openingHash)).size,maps)
  const text=data.map(r=>JSON.stringify(r)).join('\n')+'\n'
  const stats=names.map(plan=>{
    const trials=data.filter(r=>r.plan===plan)
    return {plan,played:trials.length,wins:trials.filter(r=>r.result.winner===r.seat).length,
      draws:trials.filter(r=>r.result.winner===null).length}
  })
  const stem=label+(training?'-train':'-test')
  output(new URL(stem+'.jsonl',dir),text)
  output(new URL(stem+'.json',dir),JSON.stringify({digest,maps,sha256:sha(text),stats},null,2)+'\n')
  console.table(stats)
}
