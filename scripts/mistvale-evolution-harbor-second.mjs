// New training batches, disjoint from fitting. Select a family and a first
// implementation from the completed control, then lock the alternatives
// before any of them execute. Keep all three within-family routes, including
// past an early win. The budget-two score stops on its first improvement.
import assert from 'node:assert/strict'
import {isMainThread,workerData} from 'node:worker_threads'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,id} from './mistvale-evolution-harbor-games.mjs'
import {setup,families,variants,execute} from './mistvale-evolution-harbor-family.mjs'
import {design} from './mistvale-evolution-harbor-river-games.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'
import {improved,outcome,observe,recommend} from './mistvale-evolution-harbor-rerank.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
const url=new URL(import.meta.url)
const revision=version([url.href,...['harbor-contact','harbor-family','harbor-rerank','harbor-league',
  'harbor-river-games','campaign-stats','toll-eval-control'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='harbor-second/'+revision

export function planNext(history,x,first){
  const ranked=recommend(families,history,x,first)
  const stay=ranked.filter(v=>v.family===first.family)
  const other=ranked.find(v=>v.family!==first.family)
  assert.equal(stay.length,2)
  assert.ok(other)
  return {within:stay.map(t=>t.arm),switch:other.arm,chosen:ranked[0].arm}
}

export function summarize(t){
  const {first,second,results}=t
  const good=name=>improved(results.base,results[name])
  const hit=good(first.arm)
  const selections={stay:second.within[0],switch:second.switch,learned:second.chosen}
  const paths=Object.fromEntries(Object.entries(selections).map(([mode,name])=>{
    const order=hit?[first.arm]:[first.arm,name]
    return [mode,{success:hit||good(name),hash:digest(order),order,actions:order.reduce((s,k)=>s+results[k].actions,0)}]
  }))
  const within=[first.arm,...second.within]
  return {...t,paths,hit,any:within.some(good),win:within.some(k=>results[k].win),
    unique:new Set(within.map(k=>results[k].hash)).size}
}

if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let history,weights
  await batch(url,tag,null,({dir,key,map,verify})=>{
    if(!history){
      history=get(dir,'history')
      weights=get(dir,'weights')
      const plan=get(dir,'plan')
      assert.deepEqual([digest(plan),digest(history),digest(weights)],[key,plan.training,plan.weights])
    }
    const {index,i,config}=map
    function trial(seat,arm){
      const file=join(dir,'games',i+'-'+(seat??'all')+'-'+arm+'.json.gz')
      const request=digest([key,map,seat,arm])
      if(!existsSync(file)){
        assert.ok(!verify)
        const one=game(M,weights,map,seat,seat===null?null:execute(arm))
        const receipt=check(M,map,one,seat)
        compress(file,{one,receipt,request,link:digest([request,one,receipt])})
      }
      const g=packed(file)
      assert.equal(request,g.request)
      assert.equal(g.link,digest([request,g.one,g.receipt]))
      if(verify)assert.deepEqual(check(M,map,g.one,seat),g.receipt)
      return {link:g.link,data:g.one.data}
    }
    const base=trial(null,'base')
    return config.races.map((_,seat)=>{
      const links={},results={},contact={},repairs={}
      function add(arm,v){
        assert.equal(v.data.combat,base.data.combat)
        links[arm]=v.link
        results[arm]=terminal(v.data,seat)
        contact[arm]=encounter(M,{proof:{row:{config,seat}}},v.data)
        repairs[arm]=v.data.repairs.filter(t=>t.seat===seat).length
      }
      add('base',base)
      const x={index,players:config.sides,fog:config.fog!=='off',won:results.base.win,signal:outcome(contact.base)}
      const {family,arm}=recommend(families,history,x)[0]
      const sub=join(dir,'decisions')
      write(sub,i+'-'+seat+'-first',{x,family,arm,anchor:base.link},verify)
      add(arm,trial(seat,arm))
      const first={family,arm,signal:outcome(contact[arm])}
      const second=planNext(history,x,first)
      write(sub,i+'-'+seat+'-next',{first,second,link:links[arm]},verify)
      for(const other of [...second.within,second.switch])add(other,trial(seat,other))
      return summarize({i,seat,index,players:x.players,fog:x.fog,first,second,links,results,repairs,contact})
    })
  })
}

export function analysis(rows){
  const modes=['stay','switch','learned']
  const pair=report(rows.map(t=>({...t,results:Object.fromEntries(modes.map(k=>[k,
    {hash:t.paths[k].hash,win:t.paths[k].success,timeout:false}]))})),modes)
  const counts=ts=>{
    const n=f=>ts.filter(f).length
    return {n:ts.length,anchors:n(t=>t.results.base.win),losses:n(t=>!t.results.base.win),
      first:n(t=>t.hit),sameAgain:n(t=>!t.hit&&t.second.chosen===t.second.within[0]),three:n(t=>t.any),
      distinct:n(t=>t.unique===3),rescuedThree:n(t=>!t.results.base.win&&t.win),
      attempts:n(t=>t.hit)+2*n(t=>!t.hit),
      modes:Object.fromEntries(modes.map(k=>[k,{improved:n(t=>t.paths[k].success),
        rescued:n(t=>!t.results.base.win&&t.paths[k].success),actions:ts.reduce((v,t)=>v+t.paths[k].actions,0)}]))}
  }
  return {all:counts(rows),pair,byFamily:Object.fromEntries([...Map.groupBy(rows,t=>t.first.family)].map(([k,g])=>[k,counts(g)]))}
}
export async function run(verify=false){
  const f=setup(),training=get(f.dir,'rows'),s=get(f.dir,'summary')
  assert.equal(digest(training),s.hash)
  assert.equal(f.key,s.key)
  const history=training.map(t=>observe(t,variants))
  const source=Array.from({length:6},(_,i)=>design(i+52))
  for(const b of source)assert.equal(b.plan.domain,f.plan.domain)
  const maps=source.flatMap(b=>b.plan.maps.filter(t=>!t.config.townLimits?.actions)
    .map(t=>({...t,index:b.plan.index})))
  assert.equal(maps.length,36)
  const old=get(join(home,'league',f.plan.source),'plan')
  assert.equal(new Set([...old.maps,...maps].map(m=>m.terrain)).size,90)
  const plan={revision,domain:f.plan.domain,training:digest(history),inputs:source.map(b=>b.key),
    key:f.key,weights:digest(f.weights),maps,families,variants}
  const key=digest(plan),dir=join(home,'second',key)
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    for(const [k,v] of Object.entries({plan,history,weights:f.weights}))write(dir,k,v,closed)
    console.log(JSON.stringify({key,n:maps.length}))
    const rows=[]
    for(const [index,group] of Map.groupBy(maps,t=>t.index)){
      const jobs=group.map(map=>({map,key,dir,verify:closed}))
      const r=(await batch(url,tag,jobs,null,Number(process.env.HARBOR_WORKERS||3))).flat()
      assert.equal(r.length,18)
      assert.equal(new Set(r.map(id)).size,18)
      write(dir,'batch-'+index,r,closed)
      rows.push(...r)
      console.log(JSON.stringify({index,through:rows.length}))
    }
    const summary={key,hash:digest(rows),...analysis(rows)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify(summary.all))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
