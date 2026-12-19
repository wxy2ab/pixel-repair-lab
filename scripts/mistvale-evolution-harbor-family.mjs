import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {batch} from './mistvale-parallel.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {version,packed,compress} from './mistvale-evolution-jobs.mjs'
import {native,game,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {get} from './mistvale-evolution-pivot-source.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {home,id} from './mistvale-evolution-harbor-games.mjs'
import {option} from './mistvale-evolution-harbor-retry.mjs'
import {window} from './mistvale-evolution-harbor-window.mjs'
import {menu,player,names} from './mistvale-evolution-harbor-league.mjs'
import {modelSource} from './mistvale-evolution-harbor-train.mjs'
import {encounter} from './mistvale-evolution-harbor-contact.mjs'

// Fixed before running the alternative executions. Always keep the
// previously measured version, including when it lost the entire game.
export const families={
  approach:['surge','column','solo'],
  saving:['salvo','cross','reserve'],
  shelter:['rampart','grove','pickets'],
  opportunity:['watch','march','widen']
}
export const variants={...menu,
  column:{...menu.surge,start:1,size:4,gate:9,axis:-1},
  solo:{...menu.surge,start:3,size:1,gate:10,axis:0},
  cross:{...menu.salvo,size:3,gate:10,axis:-1,screen:true},
  reserve:{...menu.salvo,fire:7,size:2,gate:12,axis:1,screen:true},
  grove:{...menu.rampart,grove:true},
  pickets:{...menu.rampart,start:4,fire:5,gear:false},
  widen:{early:true,expand:5}}
export const additional=Object.keys(variants).filter(k=>!names.includes(k))
export function execute(name){
  if(names.includes(name)&&name!=='base')return player(name)
  const q=variants[name]
  assert.ok(q)
  if(q.kind)return (M,ctx,{intent},record)=>option(M,ctx,intent,q,record)
  // Two advance scouts join the main formation at the spending turn.
  return (M,ctx,spec,record)=>{
    const scouts=window(M,ctx,spec,record,true),main=window(M,ctx,spec,record,false)
    return v=>v.round<q.expand?scouts(v):main(v)
  }
}
const url=new URL(import.meta.url)
const revision=version([url.href,'mistvale-evolution-harbor-league.mjs','mistvale-evolution-harbor-train.mjs'])
const tag='harbor-family/'+revision
export function setup(){
  const {league:g,rows}=modelSource()
  const plan={revision,domain:g.plan.domain,source:g.key,controls:digest(rows),families,variants,
    weights:digest(g.weights),train:[43,44,45,46,47,48],follow:[49,50,51],split:'search',
    protocol:'Every unlimited leader seat, including original winners. No changes to maps or opponents.'}
  const jobs=g.plan.maps.flatMap(map=>map.config.races.flatMap((_,seat)=>additional.map(name=>({map,seat,name}))))
  assert.equal(jobs.length,7*162)
  const key=digest(plan),dir=join(home,'family',key)
  return {dir,key,plan,rows,jobs,weights:g.weights}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let weights
  await batch(url,tag,null,({dir,key,job,verify})=>{
    const {map,seat,name}=job,{index,i,config}=map
    if(!weights){
      const plan=get(dir,'plan')
      weights=get(dir,'weights')
      assert.deepEqual([key,plan.weights],[digest(plan),digest(weights)])
    }
    const request=digest([key,job]),file=join(dir,name,i+'-'+seat+'.json.gz')
    if(!existsSync(file)){
      assert.ok(!verify)
      const one=game(M,weights,map,seat,execute(name))
      const receipt=check(M,map,one,seat)
      compress(file,{one,receipt,request,link:digest([request,one,receipt])})
    }
    const {one,receipt,request:q,link}=packed(file)
    assert.equal(request,q)
    assert.equal(link,digest([request,one,receipt]))
    if(verify)assert.deepEqual(check(M,map,one,seat),receipt)
    const a=one.data,contact=encounter(M,{proof:{row:{config,seat}}},a)
    return {index,i,seat,name,combat:a.combat,link,score:terminal(a,seat),contact,
      repairs:a.repairs.filter(t=>t.seat===seat).length}
  })
}
export function merge(rows,extra){
  const by=Map.groupBy(extra,id)
  assert.equal(by.size,rows.length)
  return rows.map(t=>{
    const g=by.get(id(t))
    assert.deepEqual(g.map(v=>v.name),additional)
    for(const v of g)assert.deepEqual([v.index,v.combat],[t.index,t.combat])
    const add=(label,k)=>({...t[label],...Object.fromEntries(g.map(v=>[v.name,v[k]]))})
    return {...t,results:add('results','score'),links:add('links','link'),
      contact:add('contact','contact'),repairs:add('repairs','repairs')}
  })
}
export async function run(verify=false){
  const {dir,key,plan,rows:old,jobs,weights}=setup()
  const closed=verify||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    console.log(JSON.stringify({key,n:jobs.length}))
    const extra=await batch(url,tag,jobs.map(job=>({job,dir,key,verify:closed})),null,Number(process.env.HARBOR_WORKERS||3))
    const rows=merge(old,extra)
    const summary={key,hash:digest(rows),repairs:extra.reduce((n,t)=>n+t.repairs,0),n:extra.length}
    for(const [k,v] of Object.entries({rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'))
