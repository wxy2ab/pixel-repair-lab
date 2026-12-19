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
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {reserve} from './mistvale-evolution-harbor-budget.mjs'
import {choices} from './mistvale-evolution-harbor-bank.mjs'
import {get,home as bank} from './mistvale-evolution-harbor-eval-maps.mjs'
import {duel} from './mistvale-evolution-harbor-eval-duel.mjs'
import {sources,setup,game,load,native,check} from './mistvale-evolution-harbor-eval-control.mjs'
const url=new URL(import.meta.url)
const files=[...new Set(['harbor-clear','harbor-budget','truce-play'].flatMap(n=>[...sources('mistvale-evolution-'+n+'.mjs')]))].sort()
const revision=version([url.href,...files,...['harbor-bank','harbor-eval-control','harbor-eval-maps','harbor-eval-duel',
  'toll-eval-control','campaign-stats','fork-play','detach-eval-control','relief-eval-engine']
  .map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='harbor-four/'+revision
export const schedule=Object.freeze({start:5,fire:6,span:2,gate:8,axis:0,size:2,screen:false})
assert.deepEqual(schedule,choices.salvo)
export const route=({sides,victory,townLimits})=>sides===4&&victory==='leaders'&&!townLimits?.actions
export function driver(M,ctx,{intent},record){
  return reserve(visible(M),ctx,intent,schedule,record)
}
export function design(){
  const groups=[setup(1),setup(2)],extension=duel()
  assert.equal(extension.key,'122fb8cc474283a44507decde7804bbb3546cfcb87a0a6ffeb8f3ba107b80fe9')
  const maps=groups.flatMap(g=>g.maps.filter(t=>route(t.config)))
  const weights=groups[0].weights
  assert.deepEqual(groups[1].weights,weights)
  assert.equal(maps.length,16)
  const batches=Array.from({length:8},(_,j)=>14605+j)
  assert.deepEqual(groups.flatMap(g=>g.plan.batches),batches)
  for(const index of batches)assert.equal(maps.filter(t=>t.index===index).length,2)
  const reserved=get(join(bank,'duel'),'manifest').maps
  const foreign=new Set(reserved.map(m=>m.terrain))
  assert.equal(foreign.size,26*36)
  for(const m of maps){
    assert.equal(m.players,4)
    assert.deepEqual(m.seats,[0,1,2,3])
    assert.ok(!foreign.has(m.terrain))
  }
  assert.equal(new Set(maps.map(m=>m.terrain)).size,16)
  const tasks=maps.flatMap(({index,i,players,seats})=>seats.map(seat=>({index,i,players,seat})))
  const plan={revision,files,batches,panels:groups.map(t=>t.key),bank:groups[0].plan.bank,
    extension:extension.key,split:'dev',stream:0,frozen:digest(weights),schedule,tasks,
    maps:maps.map(t=>({index:t.index,i:t.i,terrain:t.terrain,config:digest(t.config)})),
    controller:'reserve(visible(M),ctx,intent,salvo,record) in just one rotating seat',
    opponent:'checked truce(base) + Shared. Identical independent controllers on every other seat.',
    audit:'All commands replayed. Repeat both native controllers for any change of physical winner, timeout, or order repair.',
    endpoint:'All 16 four-player unrestricted leader maps. Whole-map paired bootstrap. First 8 are an interim read only.'}
  const key=digest(plan),dir=join(bank,'../harbor-four',key)
  return {dir,key,plan,maps,weights}
}

// Compare actual commands independently of bookkeeping. The visibility
// wrapper also reaches the ordinary controller, so measure any earlier
// policy difference separately instead of crediting it to an intervention.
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
    const {proposed,...actual}=e
    assert.deepEqual({...actual,action:proposed??actual.action},{...x,offset,stage:'command/harbor'})
    assert.deepEqual(b.trace[offset],[seat,e.round,e.action])
    assert.ok(typeof e.reason==='string'&&e.reason)
    reasons[e.reason]=(reasons[e.reason]??0)+1
    last=offset
  }
  const first=events[0],opening=first?{offset:first.offset,round:first.round,reason:first.reason,action:first.action}:null
  const j=b.trace.findIndex((t,k)=>!isDeepStrictEqual(t,a.trace[k]))
  if(j<0)assert.deepEqual(a.trace,b.trace)
  else{
    assert.deepEqual(a.trace.slice(0,j),b.trace.slice(0,j))
    assert.deepEqual(b.trace[j].slice(0,2),a.trace[j].slice(0,2))
    assert.equal(b.trace[j][0],seat)
  }
  const difference=j<0?null:{offset:j,seat:b.trace[j][0],round:b.trace[j][1],before:a.trace[j][2],after:b.trace[j][2],
    prefix:digest(a.trace.slice(0,j))}
  assert.equal(!!difference,a.hash!==b.hash)
  return {edits:events.length,reasons,opening,difference,early:!!difference&&(!opening||j<opening.offset)}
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
  await batch(url,tag,null,({dir,key,map,closed,repeat})=>{
    if(!pin){
      plan=get(dir,'plan')
      const weights=get(dir,'weights')
      assert.deepEqual([plan.revision,plan.frozen,plan.schedule],[revision,digest(weights),schedule])
      pin=digest(plan)
      db={dir:join(dir,'control'),key:digest([key,'control']),weights}
    }
    assert.equal(pin,key)
    const active=route(map.config)
    assert.ok(active&&plan.maps.some(t=>t.i===map.i&&t.config===digest(map.config)&&t.terrain===map.terrain))
    const g=open(map.config)
    try{assert.equal(route(g.view().config),active)}finally{g.dispose()}
    const original=control(M,db,map,closed)
    const base=original.game,{i,index,terrain,players,config}=map,rows=[]
    let repeated=false
    for(const seat of map.seats){
      const id=i+'-'+seat,file=join(dir,'games',id+'.json.gz')
      const request=digest([key,map,seat,original.link,active])
      const run=()=>game(M,db.weights,map,seat,driver)
      let alt,link
      {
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
    early:rows.filter(t=>t.early).length,repeated:rows.filter(t=>t.rerun).length,repairs:rows.filter(t=>t.repairs.some(Boolean)).length}
}

export async function run({threads=2,verify=false,repeat=false,prepare=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {dir,key,plan,maps,weights}=design()
  const closed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    write(dir,'weights',weights,closed)
    console.log(JSON.stringify({key,maps:maps.length,seats:plan.tasks.length,threads}))
    if(prepare)return
    const rows=[]
    for(const [block,slice] of [maps.slice(0,8),maps.slice(8)].entries()){
      const jobs=slice.map(map=>({map,dir,key,closed,repeat})).sort((a,b)=>b.map.config.size-a.map.config.size)
      const out=(await batch(url,tag,jobs,null,threads)).flat()
      const order=new Map(maps.map((m,j)=>[m.i,j]))
      out.sort((a,b)=>order.get(a.i)-order.get(b.i)||a.seat-b.seat)
      rows.push(...out)
      assert.deepEqual(rows.map(({i,index,players,seat})=>({i,index,players,seat})),plan.tasks.slice(0,rows.length))
      assert.equal(rows.length,(block+1)*32)
      const groups=f=>Object.fromEntries(Array.from(Map.groupBy(rows,f),([k,g])=>[k,summarize(g)]))
      const summary={key,hash:digest(rows),all:summarize(rows),latest:summarize(out),
        batch:groups(t=>t.index),fog:groups(t=>t.fog),mode:groups(t=>t.mode)}
      const folder=block?dir:join(dir,'interim')
      write(folder,'rows',rows,closed)
      write(folder,'summary',summary,closed)
      const {play,intervened,early,repeated,repairs}=summary.all
      console.log(JSON.stringify({hash:summary.hash,intervened,early,repeated,repairs,...play.all}))
    }
    return {dir,key,rows,summary:get(dir,'summary')}
  }finally{release()}
}
if(isMainThread&&import.meta.main){
  const {values:v}=parseArgs({options:{threads:{type:'string'},verify:{type:'boolean'},
    repeat:{type:'boolean'},prepare:{type:'boolean'}}})
  await run({...v,threads:Number(v.threads??2)})
}
