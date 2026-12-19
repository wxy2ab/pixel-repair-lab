// Panel 1, original games only. No treatment or observed outcome enters
// the live first response. A missing file is never a negative decision.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {setTimeout as delay} from 'node:timers/promises'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup as control,load as original,sealed as controls,native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get} from './mistvale-evolution-toll-eval-maps.mjs'
import {predict} from './mistvale-evolution-toll-eval-review.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {weights} from './mistvale-evolution-toll-driver.mjs'

const url=new URL(import.meta.url)
const revision=version([url.href,...[...sources('mistvale-evolution-toll-driver.mjs')].sort(),
  ...['toll-eval-review','toll-eval-control','fork-source','concert-alarm'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='toll-scan/'+revision
const path=(dir,map)=>join(dir,'maps',map.i+'.json')
const file=(db,map)=>join(db.dir,'games',map.i+'.json.gz')
export function setup(){
  const db=control(1),dir=join(db.dir,'../scan')
  assert.deepEqual(db.plan,get(db.dir,'plan'))
  assert.deepEqual(db.weights,get(db.dir,'weights'))
  const plan={revision,control:db.key,panel:db.plan.panel,block:1,head:digest(weights),
    check:'predict on every control seat through terminal. Null first proves no toll or return. Public frame digest excludes outcome.'}
  return {db,dir,plan,key:digest(plan)}
}
export function rowOf(map,seat,{first,lord,frames}){
  const {index,i,players}=map
  const views=frames.map(({round,offset,forecast,direct,change})=>({round,offset,forecast,direct,change}))
  return {index,i,players,seat,first,lord:lord??null,frames:views.length,proof:digest(views)}
}
export function validate(item,key,map,base){
  const {i,index,players,seats}=map
  assert.deepEqual([item.key,item.i,item.anchor],[key,i,base.link])
  const {rows}=item
  assert.equal(item.link,digest([key,i,base.link,rows]))
  assert.deepEqual(rows.map(r=>[r.index,r.i,r.players,r.seat]),seats.map(s=>[index,i,players,s]))
  for(const {seat,first,lord,frames,proof} of rows){
    assert.ok(Number.isSafeInteger(frames)&&frames>=0)
    assert.match(proof,/^[a-f0-9]{64}$/)
    if(first===null)continue
    const {round,offset,step}=first
    assert.ok(Number.isSafeInteger(lord)&&frames>0)
    assert.deepEqual(base.game.data.trace[offset],[seat,round,{kind:'end'}])
    assert.equal(step.action.id,lord)
    assert.equal(step.action.kind,({move:'move',heal:'use',shot:'attack',ward:'order'})[step.reason])
  }
  return item
}
export function load(env,map){
  const {db,dir,key}=env
  return validate(get(join(dir,'maps'),String(map.i)),key,map,original(db,map))
}
function project(P,env,map,verify){
  const {db,dir,key}=env,base=original(db,map),anchor=base.link
  const rows=map.seats.map(seat=>rowOf(map,seat,predict(P,base.game.data,map,seat)))
  const item={key,i:map.i,anchor,link:digest([key,map.i,anchor,rows]),rows}
  validate(item,key,map,base)
  write(join(dir,'maps'),String(map.i),item,verify)
  return item.link
}
if(!isMainThread&&workerData===tag){
  const P=masked(native())
  const pause=new Int32Array(new SharedArrayBuffer(4))
  await batch(url,tag,null,({db,dir,key,map,verify,follow})=>{
    const plan=get(dir,'plan')
    assert.deepEqual([digest(plan),plan.revision,plan.control],[key,revision,db.key])
    const env={db,dir,key}
    let misses=0
    while(!existsSync(file(db,map))){
      assert.ok(follow&&!verify&&!existsSync(join(db.dir,'verified.json')),'Missing control game')
      if(!existsSync(join(db.dir,'trainer.pid')))assert.ok(++misses<30,'Control stopped with games missing')
      Atomics.wait(pause,0,0,1200)
    }
    if(!verify&&existsSync(path(dir,map)))return load(env,map).link
    return project(P,env,map,verify)
  })
}
function collect(env,verify){
  const {db,key,dir,plan}=env,{records,seal}=controls(db)
  write(dir,'plan',plan,true)
  const items=db.maps.map((map,j)=>{
    const item=load(env,map)
    assert.equal(item.anchor,records[j].link)
    return item
  })
  const rows=items.flatMap(m=>m.rows)
  assert.deepEqual(rows.map(({index,i,players,seat})=>({index,i,players,seat})),db.tasks)
  const summary={key,seal,maps:items.length,seats:rows.length,links:digest(items.map(m=>m.link)),
    hash:digest(rows),active:rows.filter(t=>t.first).length,frames:rows.reduce((n,t)=>n+t.frames,0)}
  write(dir,'rows',rows,verify)
  write(dir,'summary',summary,verify)
  return {rows,summary}
}
export function sealed(env=setup()){return collect(env,true)}
export async function run({threads=2,verify=false,follow=false}={}){
  assert.ok([1,2,3].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const env=setup(),{db,dir,key,plan}=env
  const closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  const done=()=>existsSync(join(db.dir,'verified.json'))
  try{
    write(dir,'plan',plan,closed)
    const jobs=db.maps.filter(m=>follow||closed||done()||existsSync(file(db,m)))
      .sort((a,b)=>Number(existsSync(file(db,b)))-Number(existsSync(file(db,a)))||
        b.players-a.players||b.config.size-a.config.size)
      .map(map=>({db:{dir:db.dir,key:db.key},dir,key,map,verify:closed,follow}))
    console.log(JSON.stringify({key,threads,pid:process.pid,n:jobs.length}))
    await batch(url,tag,jobs,null,threads)
    if(follow&&!closed)for(let j=0;!done();j++){
      assert.ok(j<120,'Control receipt did not arrive')
      await delay(1000)
    }
    if(!closed&&(!done()||jobs.length<db.maps.length))return
    const {summary}=collect(env,closed)
    console.log(JSON.stringify(summary))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},follow:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
