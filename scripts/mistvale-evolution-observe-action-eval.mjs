// Audit an extra independently played policy. Count genuinely new wins
// outside BOTH archived routes. A union is only an oracle bound, never a
// deployable player. Verify prefix identity and the exact physical seats.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {setTimeout as wait} from 'node:timers/promises'
import {read,digest} from './mistvale-v13-auto-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {setup,loadGame} from './mistvale-evolution-observe-action-games.mjs'
import {readPanel,load} from './mistvale-evolution-routing-games.mjs'
import {frozen} from './mistvale-evolution-observe-fit.mjs'
import {frozenAction} from './mistvale-evolution-observe-action-fit.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

export function bound(rows){
  const count=f=>rows.filter(t=>f(t.results)).length
  const covered=r=>r.base.win||r.shared.win
  return {games:rows.length,two:count(covered),three:count(r=>covered(r)||r.action.win),
    added:count(r=>!covered(r)&&r.action.win),
    stillLost:count(r=>!covered(r)&&!r.action.win)}
}
export function checkPrefix(base,data,seat){
  assert.equal(data.combat,base.combat)
  assert.equal(data.terrain,base.terrain)
  const elected=data.ballots.find(t=>t.arm)
  if(!elected){
    assert.equal(data.hash,base.hash,'Unchanged policy diverged')
    assert.deepEqual(data.result,base.result)
  }else{
    const {offset,point,arm}=elected
    assert.deepEqual(base.trace[offset],[seat,point.round,point.original])
    assert.deepEqual(data.trace[offset],[seat,point.round,point.options[arm][0]])
    assert.equal(traceHash(data.trace.slice(0,offset)),traceHash(base.trace.slice(0,offset)))
  }
}
export async function evaluate({indices=[3,4],n=2,through=1,follow=false,verify=false}={}){
  const router=frozen(through),treatment=frozenAction(n)
  const seen=new Set([...router.training.map(t=>t.terrain),...treatment.summary.terrains])
  const all=[],sources=[],groups=[]
  const arms=['base','shared','legacy','observed','action']
  const code=version([import.meta.url,'mistvale-evolution-campaign-stats.mjs'])
  for(const index of indices){
    groups.push(index)
    const env=setup(index,n,true)
    const label='dev-'+groups.join('-')
    const target=join(treatment.dir,'evaluation',code,label)
    const root=join(router.dir,label)
    const ready=[join(root,'summary.json'),join(env.folder,'summary.json')]
    if(follow&&!verify)while(!ready.every(f=>existsSync(f)))await wait(15000)
    const book=read(ready[1]),summary=read(ready[0]),decisions=read(join(root,'decisions.json'))
    assert.equal(summary.player,router.summary.model)
    assert.equal(summary.decisions,digest(decisions))
    assert.deepEqual(summary.indices,groups)
    assert.equal(book.key,env.key)
    assert.equal(digest(book.rows),book.hash)
    assert.equal(book.rows.length,env.input.tasks.length)
    const controls=readPanel('dev',index)
    assert.equal(controls.env.input.hash,env.input.hash)
    assert.deepEqual(controls.env.input.tasks,env.input.tasks)
    assert.equal(summary.sources.at(-1).origin,digest([controls.book.key,controls.book.hash]))
    const here=new Set()
    for(const [j,task] of env.input.tasks.entries()){
      const {data,record}=loadGame(env,task),{row,data:{base}}=load(controls.env,task)
      const original=decisions[all.length]
      assert.ok(!seen.has(data.terrain),'Map overlaps training or an earlier development panel')
      here.add(data.terrain)
      assert.deepEqual(record,book.rows[j])
      assert.deepEqual(row,controls.book.rows[j])
      assert.deepEqual(original.results.base,row.base)
      assert.deepEqual(original.results.shared,row.shared)
      for(const k of ['i','seat','players'])assert.equal(original[k],task[k])
      checkPrefix(base,data,task.seat)
      const {win,timeout,hash,rounds,losses,actions,choice}=record
      all.push({...original,choice,actionLink:record.link,results:{...original.results,
        action:{win,timeout,hash,rounds,losses,actions}}})
    }
    assert.equal(here.size,36)
    for(const terrain of here)seen.add(terrain)
    assert.equal(decisions.length,all.length)
    sources.push({index,direct:book.hash,router:digest(summary)})
    const stats=report(all,arms)
    const breakdown=Object.fromEntries([...Map.groupBy(all,r=>r.players)].map(([k,v])=>[k,bound(v)]))
    const byChoice=Object.fromEntries([...Map.groupBy(all,r=>r.choice??'none')].map(([k,v])=>[k,{
      ...bound(v),wins:v.filter(t=>t.results.action.win).length,base:v.filter(t=>t.results.base.win).length}]))
    const result={code,sources:[...sources],router:router.summary.model,model:treatment.summary.model,
      stats,bound:bound(all),breakdown,byChoice,hash:digest(all)}
    write(target,'decisions',all,verify)
    write(target,'summary',result,verify)
    console.log(JSON.stringify({target,bound:result.bound,breakdown,wins:stats.all.arms.action,
      net:stats.all.pairs.actionVsBase.net}))
  }
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{n:{type:'string'},through:{type:'string'},follow:{type:'boolean'},verify:{type:'boolean'}}})
  await evaluate({...v,n:Number(v.n??2),through:Number(v.through??1)})
}
