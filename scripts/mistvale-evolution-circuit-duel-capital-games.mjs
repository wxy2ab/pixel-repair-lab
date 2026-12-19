// Only the missing duels of training panels 12 and 13. Reuse the same
// input, player, RNG and result verifier as routing-games. One process.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {setup,inspect} from './mistvale-evolution-routing-games.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {dir as home,frozen} from './mistvale-evolution-circuit-duel-capital.mjs'

const revision=version([import.meta.url,'mistvale-v13-fast.mjs','mistvale-v13-paths.mjs',
  'mistvale-v138-ffa.mjs','mistvale-free-for-all.mjs','mistvale-evolution-circuit-duel-capital.mjs'])
export function prepare(){
  const {plan:spec,key}=frozen(),tasks=[],environments=[]
  const seen=new Set(spec.prior)
  for(const index of spec.forward.slice(2)){
    const env=setup('search',index,true)
    assert.equal(digest(env.config.policy),spec.policy)
    environments.push({index,key:env.key})
    const duels=env.input.tasks.filter(t=>t.players===2)
    assert.equal(duels.length,24)
    for(const task of duels){
      const proof=env.input.load(task)
      const {row:r}=proof
      assert.deepEqual([r.rival,r.split,r.config.sides],[spec.opponent,'search',2])
      assert.ok(r.config.seed>0&&r.config.seed<0x80000000)
      if(!task.seat){
        assert.ok(!seen.has(r.terrain))
        seen.add(r.terrain)
      }
      tasks.push({index,env,proof,task})
    }
  }
  const plan={revision,key,environments,assignments:tasks.map(t=>[t.index,t.task,t.proof.row.terrain])}
  const id=digest(plan),dir=join(home,'matches',id)
  for(const t of tasks)t.file=join(dir,'games',t.task.i+'-'+t.task.seat+'.json.gz')
  return {dir,id,plan,tasks}
}
export function unpack({env,task,file}){
  const {data,link}=packed(file)
  assert.equal(link,digest([env.key,task,data]))
  const row=inspect(env,task,data)
  return {data,row:{...row,link}}
}
function generate({env,task,proof,file}){
  const base=playRules(proof,0,()=>0),data={base},select=shared(env.config.policy)
  if(base.menus.some(m=>select(m.kind,m.plans)))data.shared=playRules(proof,0,select)
  inspect(env,task,data)
  const link=digest([env.key,task,data])
  assert.ok(!existsSync(file))
  compress(file,{data,link})
}
export function run(verify=false){
  const {dir,id,plan,tasks}=prepare()
  const locked=verify||existsSync(join(dir,'summary.json')),release=locked?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,locked)
    if(!locked){
      const M=runtime()
      installKnownForts(M)
      installRankCache(M)
    }
    console.log(JSON.stringify({dir,n:tasks.length,locked}))
    const rows=tasks.map((t,j)=>{
      if(!locked&&!existsSync(t.file))generate(t)
      const {row}=unpack(t)
      if(!locked)console.log(j+1,t.index,t.task.i,t.task.seat)
      return row
    })
    const summary={id,n:rows.length,hash:digest(rows)}
    write(dir,'rows',rows,locked)
    write(dir,'summary',summary,locked)
    console.log(JSON.stringify(summary))
    return {dir,id,tasks,rows,summary}
  }finally{release()}
}
if(import.meta.main)run(parseArgs({options:{verify:{type:'boolean'}}}).values.verify)
