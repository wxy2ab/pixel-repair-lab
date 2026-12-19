// Isolate the reserve cap from the number of escorts. Before the first
// intervention the controllers are identical. Check that prefix directly.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {batch} from './mistvale-parallel.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version,environment,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {native,game,control,check,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {model} from './mistvale-evolution-cairn-fit.mjs'
import {home,pinned,parent,get,verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {shelter,responses} from './mistvale-evolution-cairn-shelter.mjs'
import {change} from './mistvale-evolution-cairn-retry.mjs'
const url=new URL(import.meta.url),revision=version([...sources('mistvale-evolution-cairn-price.mjs')])
const tag='price/'+revision,ledger='351fa8e881d1e3fc678dbe169d65a999ad82d893ceb121d086f6d2d31c4ea6bf'
const options={none:0,small:12}
function setup(){
  const scope=get(join(home,'cycle',ledger),'plan'),risk=model(63),tasks=[]
  assert.equal(digest(scope),ledger)
  for(const {source} of scope.parents){
    const dir=join(home,'series',source),p=get(dir,'plan'),games=get(dir,'games'),summary=get(dir,'summary')
    assert.deepEqual([digest(p),p.split,p.source,p.weights,p.options.brace,digest(games),p.engine],
      [source,'search',risk.key,pinned,{guard:responses.brace},summary.links,environment()])
    for(const {arm,i,seat,counts,link} of games){
      if(arm!=='brace'||!counts.reserve)continue
      const map=p.maps.find(m=>m.i===i)
      tasks.push({source,map,seat,link})
    }
  }
  const plan={revision,ledger,tasks,options}
  const key=digest(plan),dir=join(home,'price',key)
  return {key,dir,plan,m:risk.m}
}
if(!isMainThread&&workerData===tag){
  const {plan,key,dir,m}=setup(),M=native(),weights=parent()
  installKnownForts(M)
  batch(url,tag,null,({index,arm,verify,rerun})=>{
    const {source,map,seat,link:old}=plan.tasks[index]
    const prev=verified(join(home,'series',source),source,map,seat,'brace')
    assert.equal(old,prev.link)
    const first=prev.one.orders[seat].find(t=>t.why==='reserve')
    const view=prev.one.observations.filter(t=>t.offset<=first.offset).at(-1).value
    assert.ok(view.round===first.round&&view.stage==='shelter')
    const q={...responses.brace,cost:options[arm]},file=path(dir,map,seat,arm)
    const play=()=>game(M,weights,map,seat,(P,ctx,spec,record)=>shelter(P,ctx,control(P,ctx,spec),m,q,record))
    if(!existsSync(file)){
      assert.ok(!verify)
      const request=digest([key,map.i,map.terrain,seat,arm]),one=play(),receipt=check(M,map,one,seat)
      compress(file,{request,one,receipt,link:digest([request,one,receipt])})
    }
    const {one,link,receipt}=verified(dir,key,map,seat,arm)
    assert.deepEqual(check(M,map,one,seat),receipt)
    assert.deepEqual(one.data.repairs,[])
    assert.equal(prev.one.data.combat,one.data.combat)
    if(rerun)assert.equal(digest(one),digest(play()))
    const delta=change(prev.one.data.trace,one.data.trace,seat)
    if(arm==='none')assert.equal(delta.offset,first.offset)
    else if(delta)assert.ok(delta.offset>=first.offset)
    return {index,arm,link,first,view,delta,result:terminal(one.data,seat),full:terminal(prev.one.data,seat)}
  })
}
const arms=['none','small','full']
export function describe(rows){
  const n=f=>rows.filter(f).length
  return {n:rows.length,wins:arms.map(k=>n(t=>t[k].win)),timeouts:arms.map(k=>n(t=>t[k].timeout)),
    solo:arms.map(k=>n(t=>t[k].win&&arms.every(a=>a===k||!t[a].win))),
    gained:n(t=>t.full.win&&!t.none.win),lost:n(t=>!t.full.win&&t.none.win),
    distinct:rows.reduce((s,t)=>s+new Set(arms.map(k=>t[k].hash)).size,0)}
}
export async function compare(verify=false,rerun=false){
  const {dir,key,plan}=setup()
  const closed=verify||rerun||existsSync(join(dir,'summary.json')),release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    const jobs=plan.tasks.flatMap((_,index)=>Object.keys(options).map(arm=>({index,arm,verify:closed,rerun})))
    console.log(JSON.stringify({key,n:jobs.length}))
    const games=await batch(url,tag,jobs,null,Number(process.env.CAIRN_THREADS||5))
    const rows=plan.tasks.map(({map,seat},index)=>{
      const [a,b]=games.filter(g=>g.index===index)
      assert.deepEqual([a.arm,b.arm,a.view,a.full],['none','small',b.view,b.full])
      return {i:map.i,index:map.index,players:map.players,fog:map.config.fog,seat,first:a.first,x:a.view.x,
        none:a.result,small:b.result,full:a.full}
    })
    const group=f=>Object.fromEntries(Object.entries(Object.groupBy(rows,f)).map(([k,g])=>[k,describe(g)]))
    const summary={key,hash:digest(rows),links:digest(games),all:describe(rows),players:group(t=>t.players),
      stage:group(t=>Math.floor((t.index-64)/6)),fog:group(t=>t.fog)}
    for(const [k,v] of Object.entries({games,rows,summary}))write(dir,k,v,closed)
    console.log(JSON.stringify(summary))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await compare(process.argv.includes('--verify'),process.argv.includes('--rerun'))
