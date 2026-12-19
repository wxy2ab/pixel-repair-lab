// Visibility correction with locked schedules. Native validation on every
// eligible seat. The legacy diagnostic must reproduce the full archived game.
import assert from 'node:assert/strict'
import {isDeepStrictEqual,parseArgs} from 'node:util'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {version,compress,packed} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {plan as schedule,driver as original} from './mistvale-evolution-harbor-driver.mjs'
import {driver,enabled} from './mistvale-evolution-harbor-select.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {get} from './mistvale-evolution-harbor-eval-maps.mjs'
import {route} from './mistvale-evolution-harbor-eval-duel.mjs'
import {sources,native,check,load,game} from './mistvale-evolution-harbor-eval-control.mjs'
import {compare,summarize,design as prior} from './mistvale-evolution-harbor-eval-trial.mjs'

const url=new URL(import.meta.url),files=[...sources('mistvale-evolution-harbor-select.mjs')].sort()
const revision=version([url.href,...files,...['harbor-eval-control','harbor-eval-maps','harbor-eval-duel',
  'toll-eval-control','harbor-eval-trial','campaign-stats','fork-play'].map(n=>'mistvale-evolution-'+n+'.mjs')])
const tag='harbor-visibility/'+revision
const main='7b9f7b7937cc03d3e1d5513d8dc033c4f1a14a20bc670059b70ef05fc5dbcc36'
const second='a31052f35f82b6034276d67004f26e61cb414d5827757d3a1aa42205e89708d2'
export function design(extra=false){
  const old=prior(extra)
  const source=extra?second:main
  assert.equal(old.key,source)
  const plan={revision,files,extra,source,frozen:old.plan.frozen,schedule,driver:'harbor-select.driver',
    controls:old.plan.control,taskHash:digest(old.plan.tasks),maps:old.plan.active,
    audit:'Locked schedule. Replay all eligible seats from opening. Probe legacy fog checks separately. No opponent changes.'}
  const key=digest(plan),dir=join(old.dir,'../../visible',key)
  return {old,dir,key,plan}
}

// Observe calls into the legacy closure. Additional calculations are never
// returned to the driver. A risky landing is a possible input to inReach,
// not evidence that the selected action changed or that a shot was fired.
export function witness(M,probes){
  const V=visible(M)
  function volley(c,live){
    const raw=M.v12Orders.volley(c,live)
    const safe=V.v12Orders.volley(c,live)
    const {s,line,ranked,range}=c,target=ranked[0].lord
    let tested=0,unknown=0,path=0
    if(s.fog&&target)for(const u of line){
      const r=range.get(u)
      if(u.guard||u.acted||M.distance(u,target)>u.mp+r.reach)continue
      const seen=p=>M.explored(s,p)
      for(const p of [u,...(u.mp?M.moves(live,u.id,true):[])]){
        if(M.distance(p,target)>r.reach)continue
        tested++
        if(!seen(p))unknown++
        else if(p!==u&&p.path?.some(q=>!seen(q)))path++
      }
    }
    probes.push({kind:'volley',fog:!!s.fog,round:s.round,tested,unknown,path,
      raw:raw??null,safe:safe??null,disagreed:!isDeepStrictEqual(raw,safe)})
    return raw
  }
  function inReach(s,u,v,d){
    const raw=M.inReach(s,u,v,d),safe=V.inReach(s,u,v,d)
    probes.push({kind:'inReach',fog:!!s.fog,round:s.round,raw:!!raw,safe:!!safe,disagreed:!!raw!==!!safe})
    return raw
  }
  return Object.create(M,{v12Orders:{value:{...M.v12Orders,volley}},inReach:{value:inReach}})
}

export function inspect(legacy,alt,seat,probes){
  const first=alt.data.trace.findIndex((t,k)=>!isDeepStrictEqual(t,legacy.data.trace[k]))
  let change=null
  if(first<0)assert.deepEqual(legacy.data,alt.data)
  else{
    const [k,r,a]=alt.data.trace[first],prior=legacy.data.trace[first]
    assert.deepEqual([k,r],[seat,prior[1]])
    assert.equal(prior[0],seat)
    change={offset:first,round:r,before:prior[2],after:a}
  }
  assert.equal(!!change,legacy.data.hash!==alt.data.hash)
  assert.ok(probes.every(t=>t.fog||!t.disagreed))
  const risky=probes.filter(t=>t.unknown||t.path)
  return {change,volley:probes.filter(p=>p.kind==='volley').length,inReach:probes.filter(p=>p.kind==='inReach').length,
    risky:risky.length,unknown:risky.reduce((n,p)=>n+p.unknown,0),path:risky.reduce((n,p)=>n+p.path,0),
    divergences:probes.filter(t=>t.disagreed),legacy:terminal(legacy.data,seat)}
}

if(!isMainThread&&workerData===tag){
  const M=native()
  installKnownForts(M)
  let plan,db
  await batch(url,tag,null,({map,dir,key,old,parent,originalRows,closed,repeat})=>{
    if(!plan){
      plan=get(dir,'plan')
      const weights=get(parent,'weights')
      assert.deepEqual([plan.revision,plan.frozen,plan.schedule],[revision,digest(weights),schedule])
      assert.equal(plan.controls.key,digest(get(parent,'plan')))
      assert.equal(plan.source,digest(get(old,'plan')))
      db={dir:plan.extra?join(old,'control'):parent,key:plan.extra?digest([plan.source,'control']):plan.controls.key,weights}
    }
    assert.equal(digest(plan),key)
    const {i,config}=map
    assert.equal(enabled(config),route(config))
    assert.equal(enabled(config),plan.maps.includes(i))
    const control=load(db,map),base=control.game
    assert.deepEqual(check(M,map,base),control.receipt)
    let repeated=false
    const rows=[]
    for(const t of originalRows){
      const {seat,anchor}=t,id=i+'-'+seat
      assert.equal(t.i,i)
      assert.equal(t.active,enabled(config))
      assert.equal(control.link,anchor)
      assert.equal(t.request,digest([plan.source,map,seat,anchor,t.active]))
      assert.deepEqual(t.results.base,terminal(base.data,seat))
      if(!t.active){
        assert.equal(t.link,digest([t.request,'truce(base)',anchor]))
        assert.deepEqual(t.results.base,t.results.harbor)
        rows.push({...t,diagnosis:null})
        continue
      }
      const file=join(dir,'games',id+'.json.gz')
      const legacy=packed(join(old,'games',id+'.json.gz'))
      assert.equal(legacy.request,t.request)
      assert.equal(legacy.link,t.link)
      assert.equal(legacy.link,digest([legacy.request,legacy.game,legacy.receipt]))
      assert.deepEqual(t.results.harbor,terminal(legacy.game.data,seat))
      const request=digest([key,map,seat,anchor,t.link])
      const run=()=>game(M,db.weights,map,seat,driver)
      const observe=()=>{
        const probes=[]
        const one=game(M,db.weights,map,seat,(engine,ctx,spec,record)=>original(witness(engine,probes),ctx,spec,record))
        assert.equal(digest(one),digest(legacy.game),'Probe changed the actual legacy run')
        return probes
      }
      if(!existsSync(file)){
        assert.ok(!closed,'Missing visibility trajectory')
        const one=run(),receipt=check(M,map,one,seat),probes=observe()
        compress(file,{request,game:one,receipt,probes,link:digest([request,one,receipt,probes])})
      }
      const entry=packed(file),alt=entry.game
      assert.equal(entry.request,request)
      assert.equal(entry.link,digest([request,alt,entry.receipt,entry.probes]))
      assert.deepEqual(check(M,map,alt,seat),entry.receipt)
      if(repeat){
        assert.deepEqual(observe(),entry.probes)
        assert.equal(digest(run()),digest(alt))
      }
      const features=compare(base,alt,seat),diagnosis=inspect(legacy.game,alt,seat,entry.probes)
      const results={base:t.results.base,harbor:terminal(alt.data,seat)}
      const repairs=[base.data.repairs.length,alt.data.repairs.length]
      const rerun=!!diagnosis.change||results.base.winner!==results.harbor.winner||
        results.base.timeout!==results.harbor.timeout||repairs.some(Boolean)
      if(rerun){
        const where=join(dir,'repeat')
        if(repeat||!existsSync(join(where,id+'.json'))){
          assert.ok(!closed||repeat,'Missing repeat receipt')
          if(!repeated){
            assert.equal(digest(game(M,db.weights,map)),digest(base))
            repeated=true
          }
          if(!repeat)assert.equal(digest(run()),digest(alt))
        }
        write(where,id,{key,request,anchor,link:entry.link},closed)
      }
      rows.push({...t,request,link:entry.link,repairs,rerun,...features,results,diagnosis})
    }
    return rows
  })
}
export function totals(rows){
  const id=t=>t.i+'/'+t.seat
  const items=rows.filter(t=>t.active)
  const sum=k=>items.reduce((n,t)=>n+t.diagnosis[k],0)
  return {games:items.length,volley:sum('volley'),inReach:sum('inReach'),risky:sum('risky'),
    unknown:sum('unknown'),path:sum('path'),exposed:items.filter(t=>t.diagnosis.risky).map(id),
    divergences:items.filter(t=>t.diagnosis.divergences.length).map(t=>({id:id(t),changes:t.diagnosis.divergences})),
    changed:items.filter(t=>t.diagnosis.change).map(id),
    reversed:items.filter(t=>t.diagnosis.legacy.win!==t.results.harbor.win).map(id)}
}
export async function run({extra=false,threads=2,verify=false,repeat=false,prepare=false}={}){
  assert.ok([1,2].includes(threads))
  assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const {old,dir,key,plan}=design(extra),{db,maps}=old
  const closed=verify||repeat||existsSync(join(dir,'summary.json'))
  const release=closed?()=>{}:lock(dir)
  try{
    write(dir,'plan',plan,closed)
    console.log(JSON.stringify({key,extra,pid:process.pid,seats:old.plan.tasks.length,threads}))
    if(prepare)return
    const source=get(old.dir,'summary'),priorRows=get(old.dir,'rows')
    assert.deepEqual(get(old.dir,'plan'),old.plan)
    assert.equal(source.key,plan.source)
    assert.equal(source.hash,digest(priorRows))
    assert.deepEqual(source.all,summarize(priorRows))
    const ids=xs=>xs.map(({i,index,players,seat})=>({i,index,players,seat}))
    assert.deepEqual(ids(priorRows),old.plan.tasks)
    const jobs=maps.map(map=>({map,dir,key,parent:db.dir,old:old.dir,closed,repeat,
      originalRows:priorRows.filter(t=>t.i===map.i)}))
      .sort((a,b)=>Number(route(b.map.config))-Number(route(a.map.config))||b.map.config.size-a.map.config.size)
    const rows=(await batch(url,tag,jobs,null,threads)).flat()
    const order=new Map(maps.map((m,j)=>[m.i,j]))
    rows.sort((a,b)=>order.get(a.i)-order.get(b.i)||a.seat-b.seat)
    assert.deepEqual(ids(rows),old.plan.tasks)
    const groups=f=>Object.fromEntries(Array.from(Map.groupBy(rows,f),([k,g])=>[k,summarize(g)]))
    const summary={key,hash:digest(rows),source:source.hash,all:summarize(rows),
      enabled:summarize(rows.filter(t=>t.active)),visibility:totals(rows),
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
  if(v.both)for(const extra of [false,true])await run({...opts,extra})
  else await run(opts)
}
