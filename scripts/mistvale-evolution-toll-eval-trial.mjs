// Native full games for every single seat, including silent/refused proposals.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {weights,driver} from './mistvale-evolution-toll-driver.mjs'
import {survey} from './mistvale-evolution-truce-survey.mjs'
import {get} from './mistvale-evolution-toll-eval-maps.mjs'
import {sources,setup,sealed,game,load,native,check} from './mistvale-evolution-toll-eval-control.mjs'

const url=new URL(import.meta.url),files=[...sources('mistvale-evolution-toll-driver.mjs')].sort()
const revision=version([url.href,...files,...['toll-eval-control','toll-eval-maps','campaign-stats',
  'fork-play','truce-survey'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='toll-trial/'+revision
export function design(block=0){
  const db=setup(block),{records,seal}=sealed(db),training=survey()
  const {attack,win}=training.models[42]
  assert.deepEqual(weights,{attack,win})
  assert.equal(training.plan.end,42)
  if(!block)assert.equal(db.key,'e6db565ecc1f21f3b6253b8abb4eda0b7d07847e286f1ab5472d0fbef099f63e')
  const plan={revision,files,control:seal,block,split:'dev',survey:training.key,head:digest(weights),
    frozen:db.plan.weights,tasks:db.tasks,driver:'toll-driver.driver with truce survey through training batch 42',
    policy:'One physical seat replaced each time; always start from opening, no baseline reuse.',
    audit:'Replay every command. Repeat both arms on changes of winner, changes of timeout, or repairs.',
    endpoint:'All 216 paired seats. Stratify by players and resample whole maps; timeouts are non-wins.'}
  const key=digest(plan),dir=join(db.dir,'../trial',key)
  return {db,records,dir,plan,key}
}

export function compare(base,trial,seat){
  const a=base.data,b=trial.data
  assert.deepEqual([a.terrain,a.combat],[b.terrain,b.combat])
  const events=trial.orders[seat].filter(t=>t.stage==='command/toll')
  const frames=[],used=new Set(),extra=[]
  let prior=0
  for(const {offset,value} of trial.observations){
    const {round,step,forecast}=value
    assert.deepEqual(b.trace[offset].slice(0,2),[seat,round])
    if(!step){
      assert.ok(round>prior)
      for(const x of [forecast.danger,forecast.victory])assert.ok(Number.isFinite(x)&&x>=0&&x<=1)
      assert.ok(!offset||b.trace[offset-1][0]!==seat||b.trace[offset-1][1]!==round)
      frames.push({round,offset,forecast})
      prior=round
      used.clear()
      continue
    }
    const e=events[extra.length]
    assert.ok(e&&round===prior&&!used.has(step.reason)&&used.size<4)
    used.add(step.reason)
    assert.deepEqual([e.offset,e.round,e.reason,e.proposed??e.action],[offset,round,step.reason,step.action])
    assert.deepEqual(b.trace[offset],[seat,round,e.action])
    extra.push({offset,round,reason:e.reason,action:e.action,forecast:frames.at(-1).forecast})
  }
  assert.equal(extra.length,events.length)
  const first=extra[0]
  if(!first){
    assert.deepEqual(a.trace,b.trace)
    assert.deepEqual(a.result,b.result)
    assert.deepEqual(a.repairs,b.repairs)
    assert.deepEqual(base.orders,trial.orders)
  }else{
    const j=first.offset,before=xs=>xs.filter(t=>t.offset<j)
    assert.deepEqual(a.trace[j],[seat,first.round,{kind:'end'}])
    assert.deepEqual(a.trace.slice(0,j),b.trace.slice(0,j))
    assert.deepEqual(before(a.repairs),before(b.repairs))
    for(const [k,xs] of base.orders.entries())assert.deepEqual(before(xs),before(trial.orders[k]))
    assert.notEqual(b.trace[j][2].kind,'end')
    assert.notEqual(a.hash,b.hash)
  }
  return {windows:frames.length,extra,first:first?{...first,prefix:digest(a.trace.slice(0,first.offset))}:null}
}

if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let pin,db
  await batch(url,tag,null,({dir,key,map,parent,anchor,verify,repeat})=>{
    if(!pin){
      const plan=get(dir,'plan'),w=get(parent,'weights')
      assert.deepEqual([plan.revision,plan.head,plan.frozen],[revision,digest(weights),digest(w)])
      assert.equal(plan.control.key,digest(get(parent,'plan')))
      pin=digest(plan)
      db={dir:parent,key:plan.control.key,weights:w}
    }
    assert.equal(pin,key)
    const original=load(db,map),base=original.game
    assert.equal(original.link,anchor)
    const {i,index,terrain,players,config}=map,rows=[]
    let repeated=false
    for(const seat of map.seats){
      const id=i+'-'+seat,file=join(dir,'games',id+'.json.gz')
      const request=digest([key,map,seat,anchor])
      const run=()=>game(M,db.weights,map,seat,driver)
      if(!existsSync(file)){
        assert.ok(!verify,'Missing candidate trajectory')
        const alt=run()
        const receipt=check(M,map,alt,seat)
        compress(file,{request,game:alt,receipt,link:digest([request,alt,receipt])})
      }
      const entry=packed(file),alt=entry.game
      assert.equal(entry.request,request)
      assert.equal(entry.link,digest([request,alt,entry.receipt]))
      assert.deepEqual(check(M,map,alt,seat),entry.receipt)
      const features=compare(base,alt,seat)
      const results={base:terminal(base.data,seat),toll:terminal(alt.data,seat)}
      const repairs=[base.data.repairs.length,alt.data.repairs.length]
      const rerun=results.base.winner!==results.toll.winner||
        results.base.timeout!==results.toll.timeout||repairs.some(Boolean)
      if(rerun){
        const where=join(dir,'repeat')
        if(repeat||!existsSync(join(where,id+'.json'))){
          assert.ok(!verify||repeat,'Missing repeat receipt')
          if(!repeated){
            assert.equal(digest(game(M,db.weights,map)),digest(base))
            repeated=true
          }
          assert.equal(digest(run()),digest(alt))
        }
        write(where,id,{key,request,anchor,link:entry.link},verify)
      }
      rows.push({index,i,seat,players,terrain,mode:config.mode,fog:config.fog,town:config.townLimits?.actions??0,
        anchor,link:entry.link,repairs,rerun,...features,results})
    }
    return rows
  })
}
export function summarize(rows){
  const play=report(rows,['base','toll'])
  const ids=(a,b)=>rows.filter(t=>t.results.base.win===a&&t.results.toll.win===b).map(t=>t.i+'/'+t.seat)
  const changed=rows.filter(t=>t.first).length
  assert.equal(changed,play.all.pairs.tollVsBase.changed)
  return {play,changed,gained:ids(false,true),lost:ids(true,false),repeated:rows.filter(t=>t.rerun).length,
    repairs:rows.filter(t=>t.repairs.some(Boolean)).length}
}
export async function run({block=0,threads=3,verify=false,repeat=false,prepare=false}={}){
  if(repeat)verify=true
  assert.ok([1,2,3,4].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {db,records,dir,key,plan}=design(block)
  const closed=verify||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'head',weights,closed)
    console.log(JSON.stringify({key,control:db.key,block,pid:process.pid,seats:db.tasks.length,threads}))
    if(prepare)return
    const jobs=db.maps.map((map,j)=>({map,dir,key,parent:db.dir,anchor:records[j].link,verify:closed,repeat}))
      .sort((a,b)=>b.map.players-a.map.players||b.map.config.size-a.map.config.size)
    const rows=(await batch(url,tag,jobs,null,threads)).flat()
    const order=new Map(db.maps.map((m,j)=>[m.i,j]))
    rows.sort((a,b)=>order.get(a.i)-order.get(b.i)||a.seat-b.seat)
    assert.deepEqual(rows.map(({index,i,players,seat})=>({index,i,players,seat})),db.tasks)
    const groups=f=>Object.fromEntries(Array.from(Map.groupBy(rows,f),([k,g])=>[k,summarize(g)]))
    const summary={key,hash:digest(rows),all:summarize(rows),batch:groups(t=>t.index),fog:groups(t=>t.fog),
      limits:groups(t=>t.town?'limited':'open'),mode:groups(t=>t.mode)}
    write(dir,'rows',rows,closed)
    write(dir,'summary',summary,closed)
    console.log(JSON.stringify({key,hash:summary.hash,all:summary.all.play.all}))
    return summary
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{block:{type:'string'},threads:{type:'string'},verify:{type:'boolean'},
    repeat:{type:'boolean'},prepare:{type:'boolean'}}})
  await run({...v,block:Number(v.block??0),threads:Number(v.threads??3)})
}
