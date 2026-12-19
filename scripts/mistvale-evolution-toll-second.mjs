// A new independent development panel. Only replay can certify silence:
// until the first appended end-of-turn command the candidate has no other
// way to change play. Castle recovery additionally requires an actual move.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {weights} from './mistvale-evolution-toll-driver.mjs'
import {back} from './mistvale-evolution-toll-back.mjs'
import {hiring} from './mistvale-evolution-toll-recruit.mjs'
import {get} from './mistvale-evolution-toll-eval-maps.mjs'
import {sources,sealed,game,load,native,check} from './mistvale-evolution-toll-eval-control.mjs'
import * as scan from './mistvale-evolution-toll-eval-scan.mjs'
const url=new URL(import.meta.url)
const files=[...sources('mistvale-evolution-toll-back.mjs'),...sources('mistvale-evolution-toll-driver.mjs')]
const revision=version([url.href,...new Set(files),...['toll-eval-control','toll-eval-scan','toll-recruit','campaign-stats',
  'fork-play','known-forts'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='toll-second/'+revision
const policy=(M,ctx,{intent},record)=>back(M,ctx,intent,weights,record)
export function inspect(base,play,seat,first){
  const a=base.data,b=play.data
  assert.equal(a.terrain,b.terrain)
  assert.equal(a.combat,b.combat)
  const events=play.orders[seat].filter(t=>['command/toll','command/toll-return'].includes(t.stage))
  if(!first){
    assert.equal(events.length,0)
    assert.deepEqual(b.trace,a.trace)
    assert.deepEqual(b.result,a.result)
    return {changes:0,returns:0,buys:null}
  }
  const e=events[0]
  assert.deepEqual([e.stage,e.offset,e.round,e.action],['command/toll',first.offset,first.round,first.step.action])
  assert.deepEqual(a.trace[e.offset],[seat,e.round,{kind:'end'}])
  assert.deepEqual(b.trace.slice(0,e.offset),a.trace.slice(0,e.offset))
  let last=null
  const restored=[]
  for(const t of events){
    assert.deepEqual(b.trace[t.offset],[seat,t.round,t.action])
    if(t.stage==='command/toll-return'){
      assert.ok(last!==null&&t.round>last&&t.round<=last+4)
      restored.push(t);last=null
    }else if(t.reason==='move')last=t.round
  }
  assert.deepEqual(restored.map(t=>t.action),play.observations.map(t=>t.value.action))
  const buys=restored.length?hiring(b.trace,seat,restored[0].round):null
  return {changes:events.length,returns:restored.length,buys}
}
if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  await batch(url,tag,null,({dir,key,parent,map,row,anchor,verify})=>{
    const plan=get(dir,'plan'),prior=get(parent,'weights')
    assert.equal(key,digest(plan));assert.equal(plan.revision,revision)
    assert.equal(plan.shared,digest(prior))
    const db={dir:parent,key:plan.control},control=load(db,map)
    assert.equal(control.link,anchor)
    const {seat,i,first}=row,id=i+'-'+seat
    const file=join(dir,'games',id+'.json.gz'),request=digest([key,map,anchor,row])
    const replay=()=>game(M,prior,map,seat,policy)
    if(!existsSync(file)){
      assert.ok(!verify)
      const trial=replay(),receipt=check(M,map,trial,seat)
      inspect(control.game,trial,seat,first)
      compress(file,{request,game:trial,receipt,link:digest([request,trial,receipt])})
    }
    const v=packed(file),trial=v.game
    assert.equal(v.request,request)
    assert.equal(v.link,digest([request,trial,v.receipt]))
    assert.deepEqual(check(M,map,trial,seat),v.receipt)
    const details=inspect(control.game,trial,seat,first)
    const results={base:terminal(control.game.data,seat),back:terminal(trial.data,seat)}
    const repairs=control.game.data.repairs.length+trial.data.repairs.length
    const rerun=repairs>0||results.base.winner!==results.back.winner||results.base.timeout!==results.back.timeout
    if(rerun){
      const name='repeat-'+id
      if(!existsSync(join(dir,name+'.json'))){
        assert.ok(!verify)
        assert.equal(digest(replay()),digest(trial))
        assert.equal(digest(game(M,prior,map)),digest(control.game))
      }
      write(dir,name,{request,link:v.link,anchor},verify)
    }
    return {...row,results,rerun,repairs,anchor,link:v.link,...details}
  })
}
export function summarize(rows){
  const play=report(rows,['base','back'])
  const count=f=>rows.filter(f).length
  const flipped=b=>rows.filter(r=>r.results.base.win!==b&&r.results.back.win===b).map(r=>r.i+'/'+r.seat)
  return {play,changed:count(t=>t.first),returned:count(t=>t.returns),buys:rows.reduce((v,t)=>v+(t.buys??0),0),
    repairs:count(t=>t.repairs),rerun:count(t=>t.rerun),replayed:count(t=>t.link),gained:flipped(true),lost:flipped(false)}
}
export async function run(verify=false,threads=5){
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const env=scan.setup(),{db}=env
  assert.equal(db.key,'cc51f1a19696e067c9c6d433c460ed850497addd4d4d53b14853c249fe835f48')
  const plan={revision,control:db.key,scan:env.key,shared:digest(db.weights),head:digest(weights),seats:db.tasks,
    endpoint:'All 216 development seats. Pair within map. Check one silent seat per map when possible.',
    primary:'toll-back vs masked staged + finish, no change to other seats; no retraining'}
  const key=digest(plan),dir=join(db.dir,'../return',key)
  const release=verify?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,verify)
    const pending=new Set(db.maps),byId=new Map(),start=Date.now()
    const label=t=>t.i+'/'+t.seat
    console.log(JSON.stringify({key,total:db.tasks.length}))
    while(pending.size){
      const jobs=[]
      for(const map of [...pending].sort((a,b)=>b.players-a.players)){
        if(!existsSync(join(env.dir,'maps',map.i+'.json')))continue
        const packet=scan.load(env,map),ref=load(db,map)
        assert.equal(ref.link,packet.anchor)
        assert.deepEqual(packet.rows.map(t=>t.seat),map.seats)
        let silent=false
        for(const row of packet.rows){
          if(row.first||!silent||ref.game.data.repairs.length){
            jobs.push({dir,key,parent:db.dir,map,row,anchor:ref.link,verify})
            if(!row.first)silent=true
          }else{
            const base=terminal(ref.game.data,row.seat)
            byId.set(label(row),{...row,anchor:ref.link,link:null,results:{base,back:base},
              changes:0,returns:0,buys:null,repairs:0,rerun:false})
          }
        }
        pending.delete(map)
      }
      if(!jobs.length){
        assert.ok(!verify&&Date.now()-start<3600000,'Incomplete control scan')
        await delay(4000);continue
      }
      for(const row of await batch(url,tag,jobs,null,threads))byId.set(label(row),row)
      console.log('seats '+byId.size)
    }
    const rows=db.tasks.map(t=>byId.get(label(t)))
    assert.equal(byId.size,216)
    while(!existsSync(join(env.dir,'summary.json'))){
      assert.ok(!verify&&Date.now()-start<3600000,'Missing scan receipt')
      await delay(1000)
    }
    const control=sealed(db)
    const complete=scan.sealed(env)
    assert.equal(complete.rows.length,rows.length)
    const seen=new Map(complete.rows.map(t=>[label(t),t]))
    for(const t of rows)assert.deepEqual(seen.get(label(t)).first,t.first)
    const summary={key,control:control.seal,proof:digest(complete.rows),hash:digest(rows),...summarize(rows)}
    write(dir,'rows',rows,verify);write(dir,'summary',summary,verify)
    console.log(JSON.stringify({...summary,play:summary.play.all}))
  }finally{release()}
}
if(isMainThread&&import.meta.main)await run(process.argv.includes('--verify'),Number(process.env.TOLL_WORKERS||5))
