// Frozen paired developer experiment. The pre-registered route is evaluated
// before loading any result. The unchanged branch is literally truce(base).
import assert from 'node:assert/strict'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {plan as schedule,driver} from './mistvale-evolution-harbor-driver.mjs'
import {get} from './mistvale-evolution-harbor-eval-maps.mjs'
import {route,duel} from './mistvale-evolution-harbor-eval-duel.mjs'
import {sources,setup,sealed,game,load,native,check} from './mistvale-evolution-harbor-eval-control.mjs'
const url=new URL(import.meta.url),files=[...sources('mistvale-evolution-harbor-driver.mjs')].sort()
const revision=version([url.href,...files,...['harbor-eval-control','harbor-eval-maps','harbor-eval-duel',
  'toll-eval-control','campaign-stats','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='harbor-trial/'+revision
export function design(extra=false){
  const db=setup(0),{records,seal}=sealed(db),extension=duel()
  assert.equal(db.key,'8ef3314db51c78993d8dba996ffc790e758c0d7b8cb87348b465f5ba4e015c71')
  assert.equal(seal.records,'2c9b6f91b051568f9e04d3644f573690b0eeef82637f7da1db0db3e3cf7fb934')
  assert.equal(extension.key,'122fb8cc474283a44507decde7804bbb3546cfcb87a0a6ffeb8f3ba107b80fe9')
  assert.deepEqual(schedule,{start:2,fire:6,span:2,gate:13,size:2,axis:1})
  const {tasks,maps}=extra?extension:db
  const active=maps.filter(m=>route(m.config)).map(t=>t.i)
  assert.equal(active.length,extra?52:8)
  const plan={revision,files,extra,extension:extension.key,control:seal,split:'dev',active,
    frozen:db.plan.weights,schedule,tasks,
    controller:'harbor-driver.driver for 2-player unrestricted leaders only; identical truce(base) elsewhere.',
    source:extra?'Fresh symmetric controls on extension terrain.':'Sealed controls from panel-0.',
    audit:'Replay every command. Native repeats on any change of physical winner, timeout or repairs.',
    endpoint:'All seats and eligible stratum shown separately. Whole-map bootstrap stratified by player count.'}
  const key=digest(plan),dir=join(extra?extension.dir:join(db.dir,'..'),'trial',key)
  return {db,records,dir,key,plan,maps}
}

export function compare(base,trial,seat){
  const a=base.data,b=trial.data
  assert.deepEqual([a.terrain,a.combat],[b.terrain,b.combat])
  const events=trial.orders[seat].filter(e=>e.stage==='command/harbor')
  assert.equal(events.length,trial.observations.length)
  let last=-1
  const reasons={}
  for(const [j,e] of events.entries()){
    const {offset,value:x}=trial.observations[j]
    assert.ok(offset>last&&e.round>=schedule.start&&e.round<=schedule.fire+schedule.span)
    assert.equal(x.stage,'harbor')
    assert.deepEqual(e,{...x,offset,stage:'command/harbor'})
    assert.deepEqual(b.trace[offset],[seat,e.round,e.action])
    assert.ok(typeof e.reason==='string'&&e.reason)
    reasons[e.reason]=(reasons[e.reason]??0)+1
    last=offset
  }
  if(!events.length){
    assert.deepEqual(a,b)
    assert.deepEqual(base.orders,trial.orders)
    return {edits:0,reasons,opening:null,difference:null}
  }
  const {offset,round,action,reason}=events[0]
  assert.equal(offset,a.trace.findIndex(([k,r])=>seat===k&&r===round))
  assert.deepEqual(a.trace.slice(0,offset),b.trace.slice(0,offset))
  const prefix=xs=>xs.filter(t=>t.offset<offset)
  assert.deepEqual(prefix(a.repairs),prefix(b.repairs))
  for(const [k,items] of base.orders.entries())assert.deepEqual(prefix(items),prefix(trial.orders[k]))
  const opening={offset,round,reason,action,before:a.trace[offset][2],prefix:digest(a.trace.slice(0,offset))}
  const j=b.trace.findIndex((t,k)=>!isDeepStrictEqual(t,a.trace[k]))
  if(j<0)assert.deepEqual(a.trace,b.trace)
  else{
    assert.ok(j>=offset)
    assert.deepEqual(b.trace[j].slice(0,2),a.trace[j].slice(0,2))
  }
  const difference=j<0?null:{offset:j,seat:b.trace[j][0],round:b.trace[j][1],before:a.trace[j][2],after:b.trace[j][2]}
  assert.equal(!!difference,a.hash!==b.hash)
  return {edits:events.length,reasons,opening,difference}
}
function control(M,db,map,closed){
  const file=join(db.dir,'games',map.i+'.json.gz')
  if(!existsSync(file)){
    assert.ok(!closed,'Missing sealed parent')
    const request=digest([db.key,map]),one=game(M,db.weights,map),receipt=check(M,map,one)
    compress(file,{request,game:one,receipt,link:digest([request,one,receipt])})
  }
  const parent=load(db,map)
  assert.deepEqual(check(M,map,parent.game),parent.receipt)
  return parent
}

if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let pin,db,plan
  await batch(url,tag,null,({dir,key,map,parent,anchor,closed,repeat})=>{
    if(!pin){
      plan=get(dir,'plan')
      const weights=get(parent,'weights')
      assert.deepEqual([plan.revision,plan.frozen,plan.schedule],[revision,digest(weights),schedule])
      assert.equal(plan.control.key,digest(get(parent,'plan')))
      pin=digest(plan)
      db={dir:plan.extra?join(dir,'control'):parent,key:plan.extra?digest([key,'control']):plan.control.key,weights}
    }
    assert.equal(pin,key)
    const active=route(map.config)
    assert.equal(active,plan.active.includes(map.i))
    const g=open(map.config)
    try{assert.equal(route(g.view().config),active)}finally{g.dispose()}
    const original=control(M,db,map,closed||!plan.extra)
    if(!plan.extra)assert.equal(original.link,anchor)
    const base=original.game,{i,index,terrain,players,config}=map,rows=[]
    let repeated=false
    for(const seat of map.seats){
      const id=i+'-'+seat,file=join(dir,'games',id+'.json.gz')
      const request=digest([key,map,seat,original.link,active])
      const run=()=>game(M,db.weights,map,seat,driver)
      let alt,link
      if(!active){
        assert.ok(!existsSync(file))
        alt=base
        link=digest([request,'truce(base)',original.link])
      }else{
        if(!existsSync(file)){
          assert.ok(!closed,'Missing candidate trajectory')
          const one=run(),receipt=check(M,map,one,seat)
          compare(base,one,seat)
          compress(file,{request,game:one,receipt,link:digest([request,one,receipt])})
        }
        const entry=packed(file)
        assert.equal(entry.request,request)
        assert.equal(entry.link,digest([request,entry.game,entry.receipt]))
        alt=entry.game;link=entry.link
        assert.deepEqual(check(M,map,alt,seat),entry.receipt)
      }
      const features=compare(base,alt,seat)
      const results={base:terminal(base.data,seat),harbor:terminal(alt.data,seat)}
      const repairs=[base.data.repairs.length,alt.data.repairs.length]
      const rerun=results.base.winner!==results.harbor.winner||
        results.base.timeout!==results.harbor.timeout||repairs.some(Boolean)
      if(rerun){
        const where=join(dir,'repeat')
        if(repeat||!existsSync(join(where,id+'.json'))){
          assert.ok(!closed||repeat,'Missing repeat receipt')
          if(!repeated){
            assert.equal(digest(game(M,db.weights,map)),digest(base))
            repeated=true
          }
          assert.equal(digest(run()),digest(alt))
        }
        write(where,id,{key,request,anchor:original.link,link},closed)
      }
      rows.push({index,i,seat,players,terrain,mode:config.mode,fog:config.fog,town:config.townLimits?.actions??0,
        active,anchor:original.link,request,link,repairs,rerun,...features,results})
    }
    return rows
  })
}
export function summarize(rows){
  const play=report(rows,['base','harbor'])
  const ids=(a,b)=>rows.filter(t=>t.results.base.win===a&&t.results.harbor.win===b).map(t=>t.i+'/'+t.seat)
  const changed=rows.filter(t=>t.difference).length
  assert.equal(changed,play.all.pairs.harborVsBase.changed)
  const active=rows.filter(t=>t.active).length
  for(const row of rows)if(!row.active){
    assert.deepEqual(row.results.base,row.results.harbor)
    assert.equal(row.edits,0)
  }
  return {play,active,changed,intervened:rows.filter(t=>t.edits).length,gained:ids(false,true),lost:ids(true,false),
    repeated:rows.filter(t=>t.rerun).length,repairs:rows.filter(t=>t.repairs.some(Boolean)).length}
}
export async function run({extra=false,threads=2,verify=false,repeat=false,prepare=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {db,records,dir,key,plan,maps}=design(extra)
  const closed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,control:db.key,extra,pid:process.pid,seats:plan.tasks.length,threads}))
    if(prepare)return
    const jobs=maps.map((map,j)=>({map,dir,key,parent:db.dir,anchor:extra?null:records[j].link,closed,repeat}))
      .sort((a,b)=>Number(route(b.map.config))-Number(route(a.map.config))||b.map.config.size-a.map.config.size)
    const rows=(await batch(url,tag,jobs,null,threads)).flat()
    const order=new Map(maps.map((m,j)=>[m.i,j]))
    rows.sort((a,b)=>order.get(a.i)-order.get(b.i)||a.seat-b.seat)
    assert.deepEqual(rows.map(({i,index,players,seat})=>({i,index,players,seat})),plan.tasks)
    const groups=f=>Object.fromEntries(Array.from(Map.groupBy(rows,f),([k,g])=>[k,summarize(g)]))
    const summary={key,hash:digest(rows),all:summarize(rows),enabled:summarize(rows.filter(t=>t.active)),
      batch:groups(t=>t.index),fog:groups(t=>t.fog),limits:groups(t=>t.town?'limited':'open'),mode:groups(t=>t.mode)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify({key,hash:summary.hash,seats:rows.length}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{extra:{type:'boolean'},both:{type:'boolean'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'},prepare:{type:'boolean'}}})
  assert.ok(!v.extra||!v.both)
  const opts={...v,threads:Number(v.threads??2)}
  if(v.both){
    // Freeze both experiments prior to the first candidate game.
    for(const extra of [false,true])await run({...opts,extra,prepare:true})
    if(!v.prepare)for(const extra of [false,true])await run({...opts,extra})
  }else await run(opts)
}
