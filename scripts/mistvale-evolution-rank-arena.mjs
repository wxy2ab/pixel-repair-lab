// Compare frozen, executable players. No model edits, post-game selection or
// training labels. Keep every seat, even if one controller never intervenes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {playRules} from './mistvale-evolution-reactive-play.mjs'
import {boards} from './mistvale-evolution-rank-boards.mjs'
import {gate} from './mistvale-evolution-rank-policy.mjs'
import {dir} from './mistvale-evolution-rank-games.mjs'

const tag='rank-arena/',names=['base','shared','city']
const setup=(index,worker)=>{
  const input=boards(index,{worker}),{shared:policy,source}=core()
  const config={group:'rank-dev',index,policy,source,input:input.hash,tasks:input.tasks,
    files:version([import.meta.url,...['rank-boards','rank-policy','relay-tactics','campaign-stats',
      'reactive-format','rank-cache'].map(n=>'mistvale-evolution-'+n+'.mjs')])}
  const root=join(dir,'dev','batch-'+index)
  const file=t=>join(root,'games',t.i+'-'+t.seat+'.json.gz')
  const make=name=>name==='city'?gate(policy):name==='shared'?shared(policy):()=>0
  return {input,config,key:digest(config),root,file,make}
}
export function first(menus,decide){
  return menus.findIndex(m=>decide(m.kind,m.plans,0)!==0)
}
function inspect(study,task,data){
  const {input,make}=study,{row}=input.load(task)
  const results={},interventions={},base=data.base
  for(const name of names){
    const g=data[name]??base
    const at=first(base.menus,make(name))
    assert.ok((at<0)===(g===base))
    assert.equal(g.terrain,row.terrain)
    assert.equal(g.combat,base.combat)
    assert.equal(traceHash(g.trace),g.hash)
    assert.equal(g.win,g.result.winner===row.seat)
    const rule=make(name)
    for(const m of g.menus){
      assert.equal(rule(m.kind,m.plans,0),m.choice)
      assert.equal(g.trace[m.offset][0],row.seat)
      assert.equal(g.trace[m.offset][1],m.round)
    }
    assert.equal(g.menus.findIndex(m=>m.choice!==0),at)
    if(at>=0){
      const offset=base.menus[at].offset
      assert.equal(traceHash(g.trace.slice(0,offset)),traceHash(base.trace.slice(0,offset)))
      assert.equal(digest(base.menus.slice(0,at)),digest(g.menus.slice(0,at)))
      assert.equal(digest(base.menus[at]),digest({...g.menus[at],choice:0}))
    }
    interventions[name]=at
    results[name]={hash:g.hash,win:g.win,timeout:g.result.reason==='timeout',
      actions:g.trace.length,rounds:g.result.rounds,losses:g.result.losses[row.seat]}
  }
  return {...task,mode:row.config.mode,terrain:row.terrain,interventions,results}
}
if(workerData?.startsWith?.(tag)){
  const [,n,key]=workerData.split('/')
  const study=setup(Number(n),true)
  assert.equal(key,study.key)
  const M=runtime()
  installKnownForts(M)
  installRankCache(M)
  await batch(new URL(import.meta.url),workerData,null,task=>{
    const proof=study.input.load(task)
    const base=playRules(proof,0,study.make('base'))
    const data={base}
    for(const name of names.slice(1)){
      // A full terminal path with no divergent menu already certifies the
      // exact outcome. Otherwise the controller must play its own suffix.
      if(first(base.menus,study.make(name))>=0)data[name]=playRules(proof,0,study.make(name))
    }
    inspect(study,task,data)
    const path=study.file(task)
    assert.ok(!existsSync(path))
    compress(path,{data,link:digest([key,task,data])})
    return true
  })
}
export async function evaluate({index=0,threads=6,verify=false}={}){
  const study=setup(index,false),{root,key,input,file}=study
  const unlock=verify?()=>{}:lock(root)
  try{
    write(root,'config',study.config,verify)
    const work=input.tasks.filter(t=>!existsSync(file(t))).sort((a,b)=>b.players-a.players)
    if(work.length){
      assert.ok(!verify&&!existsSync(join(root,'summary.json')))
      await batch(new URL(import.meta.url),tag+index+'/'+key,work,null,threads)
    }
    const rows=input.tasks.map(t=>{
      const {data,link}=packed(file(t))
      assert.equal(digest([key,t,data]),link)
      return {...inspect(study,t,data),link}
    })
    const stats=report(rows,names)
    const reached=rows.filter(t=>t.interventions.city>=0)
    assert.ok(reached.every(r=>r.mode==='city'))
    const physical=rows.reduce((n,t)=>n+1+Number(t.interventions.city>=0)+Number(t.interventions.shared>=0),0)
    const summary={key,index,physical,triggers:reached.length,stats,
      byMode:Object.fromEntries([...Map.groupBy(rows,t=>t.mode)].map(([k,g])=>[k,report(g,names).all]))}
    write(root,'summary',{...summary,rows},verify)
    console.log(JSON.stringify({index,physical,triggers:reached.length,all:stats.all,
      players:Object.fromEntries(Object.entries(stats.byPlayers).map(([k,t])=>[k,t.arms]))}))
    return summary
  }finally{unlock()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},verify:{type:'boolean'}}})
  for(const k of ['index','threads'])if(v[k])v[k]=Number(v[k])
  await evaluate(v)
}
