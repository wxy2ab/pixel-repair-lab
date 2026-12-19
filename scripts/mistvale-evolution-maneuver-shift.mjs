// Paired stress test only. Pick the same observer before seeing replies.
// A checkpoint includes every memory and the exact combat stream. The
// archives supply the comparison arm, never an order to a live player.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {batch} from './mistvale-parallel.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {version,root,packed,compress} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {source} from './mistvale-evolution-intent-transfer.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {core} from './mistvale-evolution-campaign-trials.mjs'
import {approach,staged,local} from './mistvale-evolution-maneuver-stage.mjs'
import {target,frozen} from './mistvale-evolution-maneuver-intent-fit.mjs'
import {intentions} from './mistvale-evolution-maneuver-intent.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'

const url=new URL(import.meta.url),revision=version([url.href,'mistvale-v138-ffa.mjs','mistvale-v136-forks.mjs',
  ...['maneuver-stage','maneuver-intent-fit','maneuver-intent','maneuver-policy','intent-transfer',
    'campaign-trials','adaptive-driver','reactive-format','runtime','known-forts','rank-cache']
    .map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='maneuver-shift/'+revision
const until=30,horizon=4
const view=g=>{const v=g.view();v.config.seed=0;return v}
const active=v=>v.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)
function turn(M,g,drivers,trace,events){
  const k=g.side,start=view(g)
  let orphan=!active(start),driver=orphan?remnant():drivers[k](start)
  if(orphan)g.remnantTurns[k]++
  for(let j=0;;j++){
    assert.ok(j<512)
    const v=j?view(g):start,a=driver.next(v)
    const round=v.round
    if(a.kind==='attack'||a.kind==='skill'&&M.skills[a.skill]?.kind==='attack'){
      const t=g.s.units.find(t=>t.id===a.target)
      assert.ok(t?.side>0)
      events.push({round,offset:trace.length,actor:k,defender:(t.side+k)%drivers.length,from:{id:a.id},to:{id:a.target}})
    }
    trace.push([k,round,a])
    g.act(a)
    if(g.s.phase!=='playing'||a.kind==='end'||g.side!==k)break
    if(!orphan&&!active(g.s)){orphan=true;g.remnantTurns[k]++;driver=remnant()}
  }
}
export function paired(M,policy,model,{game,seat}){
  const {proof,base}=game,g=open(proof.row.config),memory=game.seats.map(()=>({}))
  function strategy(mem,flip,orders){
    return mem.map((memory,k)=>{
      const sel=shared(policy),params={memory,weights:empty()}
      const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,params,sel)
      return flip&&k!==seat?staged(M,{fallback,notify:e=>orders.push({k,...e})},model,'both'):fallback
    })
  }
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,base.combat)
    const drivers=strategy(memory,false),trace=[],events=[],history=[],roots=[]
    while(g.s.phase==='playing'&&g.s.round<=until){
      if(g.side===seat){
        const v=view(g)
        if(!active(v))break
        history.push(sighting(M,v))
        if(history.length>3)history.shift()
        if(v.round>=4){
          const teams=intentions(model,history),near=!!local(M,v)
          if(near||!roots.length&&approach(teams).length){
            const hash=traceHash(trace)
            assert.equal(hash,traceHash(base.trace.slice(0,trace.length)))
            roots.push({state:g.snapshot(),mem:structuredClone(memory),round:v.round,
              cut:trace.length,hash,near,teams})
            if(near)break
          }
        }
      }
      turn(M,g,drivers,trace,events)
    }
    return roots.map(({state,mem,...root})=>{
      g.restore(state)
      const orders=[],drivers=strategy(mem,true,orders),trace=[],events=[]
      assert.equal(g.side,seat)
      while(g.s.phase==='playing'&&g.s.round-root.round-Number(g.side<seat)<horizon)
        turn(M,g,drivers,trace,events)
      const old=base.trace.slice(root.cut)
      const i=old.findIndex(([k,r])=>r-root.round-Number(k<seat)>=horizon)
      const control=old.slice(0,i<0?undefined:i)
      const first=control.findIndex(([k])=>k!==seat)
      if(first>=0)assert.deepEqual(trace.slice(0,first),control.slice(0,first))
      const changed=traceHash(control)!==traceHash(trace)
      if(!orders.length)assert.ok(!changed)
      return {...root,changed,control:traceHash(control),trace,events,orders}
    })
  }finally{g.dispose()}
}
const policy=()=>core().shared
if(workerData===tag){
  const M=runtime(),sel=policy(),model=frozen().model.x
  installKnownForts(M)
  installRankCache(M)
  await batch(url,tag,null,t=>{
    const results=paired(M,sel,model,t),link=digest([t.key,results])
    assert.ok(!existsSync(t.file))
    compress(t.file,{results,link})
    return link
  })
}
export function compare({seat,game},original,t){
  const {round,cut,near,teams,changed}=t,n=game.seats.length
  const events=original.filter(e=>e.offset>=cut&&e.round-round-Number(e.actor<seat)<horizon)
  const classify=es=>teams.map(u=>target(es,seat,(u.side+seat)%n,0,round))
  const a=classify(events),b=classify(t.events)
  const incoming=es=>es.find(e=>e.defender===seat)
  const old=incoming(events),now=incoming(t.events)
  const sameSide=!!old&&!!now&&old.actor===now.actor
  const samePair=sameSide&&old.from.id===now.from.id&&old.to.id===now.to.id
  const keep=(u,i)=>u==='press'&&b[i]==='press'
  return {id:game.seats[seat].id,round,near,changed,a,b,
    any:!!old||!!now,both:!!old&&!!now,sameSide,samePair,top:teams[0].side,
    rankMatch:sameSide&&old.actor===(teams[0].side+seat)%n,
    pressEither:a.filter((u,i)=>u==='press'||b[i]==='press').length,
    pressBoth:a.filter(keep).length}
}
function summarize(rows){
  const count=k=>rows.reduce((s,t)=>s+Number(t[k]),0)
  return {n:rows.length,changed:count('changed'),pressureUnion:count('pressEither'),pressureIntersection:count('pressBoth'),
    incoming:count('any'),incomingBoth:count('both'),sameSide:count('sameSide'),samePair:count('samePair'),rankMatch:count('rankMatch')}
}
export async function run(verify=false){
  const db=source(),idx=[0,0,0,0,0]
  const plan={revision,source:db.key,policy:digest(policy()),model:frozen().seal.key,horizon,until,
    seats:db.games.map(g=>idx[g.seats.length]++%g.seats.length)}
  assert.equal(plan.policy,'c2fc849fd947d4226c5d89ada5ccdccd9fd7429c9b1b042e12be539fb60ded6f')
  const key=digest(plan),dir=join(root,'training/mistvale/evolution/maneuver-shift',key)
  const locked=verify||existsSync(join(dir,'summary.json'))
  write(dir,'plan',plan,locked)
  const tasks=db.games.map((game,j)=>({game,seat:plan.seats[j],key:digest([key,j]),file:join(dir,'plays',j+'.json.gz')}))
  const todo=tasks.filter(t=>!existsSync(t.file))
  console.log(JSON.stringify({dir,todo:todo.length}))
  if(locked)assert.equal(todo.length,0)
  if(todo.length)await batch(url,tag,todo,null,2)
  const events=packed(join(db.dir,'events.json.gz'))
  assert.equal(digest(events),read(join(db.dir,'summary.json')).eventHash)
  const links=[]
  const rows=tasks.flatMap((t,j)=>{
    const {results,link}=packed(t.file)
    assert.equal(link,digest([t.key,results]))
    links.push(link)
    return results.map(r=>compare(t,events[j],r))
  })
  const result={key,links:digest(links),rows:digest(rows),maps:tasks.length}
  for(const [key,near] of [['distant',false],['nearby',true]]){
    const sample=rows.filter(t=>t.near===near)
    result[key]={all:summarize(sample),changed:summarize(sample.filter(t=>t.changed))}
  }
  write(dir,'rows',rows,locked)
  write(dir,'summary',result,locked)
  console.log(JSON.stringify(result))
  return result
}
if(import.meta.main&&isMainThread)await run(process.argv.includes('--verify'))
