// Freeze contact policies and the offline ordering together. Calibration
// and diagnostic maps always contain every seat including no-ops.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as wait} from 'node:timers/promises'
import {lock} from './train-mistvale-v13-auto.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as feed,read,ready,started} from './mistvale-evolution-inlet-ford-feed.mjs'
import {fit,kinds,tune,ranker,order,common,charge,playback} from './mistvale-evolution-inlet-ford-learn.mjs'
import {options,action,candidates} from './mistvale-evolution-inlet-ford-policy.mjs'
import {choose,empty,update,retry,strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {compare} from './mistvale-evolution-inlet-hex-review.mjs'
const revision=version([...sources('mistvale-evolution-inlet-ford-fit.mjs')])
export const root=join(home,'ford-fit',revision)
const eq=assert.deepEqual
export function panel(lo,hi){
  const all=[],seen=new Set()
  for(let b=lo;b<=hi;b++){
    const rs=read(b)
    for(const [g,rows] of Map.groupBy(rs,t=>t.terrain)){
      assert.ok(!seen.has(g));seen.add(g)
      eq(rows.map(t=>t.seat),Array.from({length:rows[0].players},(_,i)=>i))
      for(const t of rows){
        if(!t.x)assert.ok(Object.values(t.results).every(y=>y.hash===t.results.base.hash))
        else if(!candidates(t.x).includes('early'))eq(t.results.early,t.results.focus)
        all.push(t)
      }
    }
  }
  return all
}
export function learn(train,cal){
  const history=empty(),heads={},ordering={},audit={}
  for(const rows of Map.groupBy(train,t=>t.i).values())update(history,rows.map(t=>({
    ...t,contact:t.x?{x:t.x}:null})))
  for(const kind of kinds){
    const model=fit(train,kind)
    const ratings=tune(model,cal)
    heads[kind]={...model,rule:ratings[0].rule}
    ordering[kind]=ranker(train,kind)
    audit[kind]={n:model.models.focus.mean.length,ratings}
  }
  return {models:{heads,ordering,history},audit}
}
export function score(models,t,num){
  const {x,z,i,seat,players,terrain,results}=t,b=results.base
  const routes={base:'base',table:choose(models.history,x)}
  const first={},full={},predictions={}
  const run=(k,q)=>{
    const r=charge(b,q,playback(t)),a=q[0]
    first[k]=r.log[0]?.status==='hit'?a:null
    full[k]=r
  }
  const arms=candidates(x)
  const prefer=k=>arms.includes(k)?[k,...arms.filter(a=>a!==k)]:arms
  run('table',prefer(retry(models.history,x,b.win,num)))
  run('fixed',arms)
  for(const kind of kinds){
    const model=models.heads[kind],pred=options(model,x,z)
    predictions[kind]=pred
    routes[kind]=action(pred,common)
    routes[kind+'Tuned']=action(pred,model.rule)
    const plain=order(models.ordering[kind],t,null)
    run(kind,plain)
    if(kind==='move')run('guided',order(models.ordering[kind],t,pred))
  }
  return {i,seat,players,terrain,results,routes,full,first,contact:!!x,predictions}
}
export function totals(rs){
  const policies={},search={}
  for(const k of Object.keys(rs[0].routes)){
    let wins=0,lost=0,saved=0,changed=0,timeouts=0,active=0,polished=0
    for(const t of rs){
      const b=t.results.base,y=t.results[t.routes[k]]
      active+=+(t.routes[k]!=='base')
      wins+=+y.win;lost+=+(b.win&&!y.win);saved+=+(!b.win&&y.win)
      changed+=+(b.hash!==y.hash);timeouts+=+y.timeout
      polished+=+(b.win&&strict(b,y))
    }
    policies[k]={wins,lost,saved,polished,changed,timeouts,active}
  }
  for(const k of Object.keys(rs[0].full)){
    let spent=0,hit=0,rescue=0,polish=0,first=0
    for(const t of rs){
      const r=t.full[k],b=t.results.base
      assert.ok(r.spent<=2*b.actions)
      spent+=r.spent;first+=+!!t.first[k]
      if(r.hit){
        hit++
        if(b.win)polish++
        else rescue++
        assert.ok(strict(b,t.results[r.hit]))
      }
    }
    search[k]={first,hit,rescue,polish,spent}
  }
  const count=f=>rs.filter(f).length
  return {n:rs.length,maps:new Set(rs.map(t=>t.i)).size,active:count(t=>t.contact),
    possible:count(t=>Object.values(t.results).some(y=>strict(t.results.base,y)&&y.actions<=2*t.results.base.actions)),
    cap:rs.reduce((n,t)=>n+2*t.results.base.actions,0),policies,search}
}
export function report(rows){
  const search=(one)=>rows.map(t=>{
    const routes={},results={}
    for(const [k,r] of Object.entries(t.full)){
      routes[k]=k;results[k]={win:!!(one?t.first[k]:r.hit),timeout:false}
    }
    return {i:t.i,seat:t.seat,routes,results}
  })
  return {all:totals(rows),byPlayers:Object.fromEntries([...Map.groupBy(rows,t=>t.players)].map(([n,v])=>[n,totals(v)])),
    moveVsHold:compare(rows,'move','hold'),moveVsOld:compare(rows,'move','old'),
    vsBase:compare(rows,'moveTuned','base'),vsTable:compare(rows,'moveTuned','table'),
    first:compare(search(true),'guided','table'),full:compare(search(false),'guided','table')}
}
export function parameters(){
  const ticket=get(root,'ticket'),m=get(root,'weights'),p=get(root,'plan')
  eq([p.revision,ticket.plan,ticket.deploy],[revision,digest(p),digest(m)])
  return m
}
export function locked(){
  const ticket=get(root,'ticket'),models=get(root,'models')
  eq(ticket.model,digest(models))
  eq(models.heads.move,parameters())
  return models
}
export async function run(mode){
  const verify=mode==='verify'
  assert.ok(verify||mode==='run'||mode==='follow')
  const release=verify?()=>{}:lock(root)
  try{
    console.log(root)
    const awaitPanel=async b=>{
      while(!ready(b)){
        if(mode!=='follow')throw Error('Incomplete feed '+b)
        if(existsSync(join(root,'STOP')))return false
        if(!alive(feed))throw Error('Recheck Ford feed process')
        await wait(5000)
      }
      return true
    }
    if(!await awaitPanel(24))return
    const train=panel(1,18),cal=panel(19,24)
    const plan={revision,source:digest(get(feed,'plan')),split:'search',train:[1,18],cal:[19,24],test:[25,33],
      history:digest(train),calibration:digest(cal),common,deploy:'moveTuned',
      protocol:'All seats of each terrain together. Compare direct, stationary and reachable features with common thresholds. Offline limit 2x charged actions.'}
    save(root,'plan',plan,verify)
    const {models,audit}=learn(train,cal)
    save(root,'audit',audit,verify);save(root,'models',models,verify);save(root,'weights',models.heads.move,verify)
    const known=existsSync(join(root,'ticket.json'))
    const tags=known?get(root,'ticket').tags:[34,35,36].map(b=>started(b)?'retrospective':'forward')
    const ticket={plan:digest(plan),audit:digest(audit),model:digest(models),deploy:digest(models.heads.move),tags}
    save(root,'ticket',ticket,known||verify)
    eq(digest(locked()),digest(models))
    console.log(JSON.stringify({ticket,tuning:kinds.map(k=>audit[k].ratings[0])}))
    if(!await awaitPanel(33))return
    const test=panel(25,33),history=new Set([...train,...cal].map(t=>t.terrain))
    eq([train.length,cal.length,test.length,history.size],[486,162,243,216])
    assert.ok(test.every(t=>!history.has(t.terrain)))
    const rows=test.map((t,j)=>score(models,t,j)),stats=report(rows)
    save(root,'test',rows,verify)
    save(root,'summary',{ticket:digest(ticket),source:digest(test),rows:digest(rows),stats},verify)
    console.log(JSON.stringify({all:stats.all,vsBase:stats.vsBase.all,moveVsOld:stats.moveVsOld.all}))
  }finally{release()}
}
if(import.meta.main)await run(process.argv[2]?.replace(/^--/,'')??'run')
