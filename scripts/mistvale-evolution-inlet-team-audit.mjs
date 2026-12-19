// Replay only closed SEARCH records. The engine gets the archived commands,
// never a driver. Outcome attribution stays separate from public observations.
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {visible} from './mistvale-evolution-harbor-clear.mjs'
import {masked} from './mistvale-evolution-relief-mask.mjs'
import {battery,firstRound} from './mistvale-evolution-inlet-salvo-policy.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {root as pilot,plans} from './mistvale-evolution-inlet-uncovered-team.mjs'
import {root as flow,select} from './mistvale-evolution-inlet-team-flow.mjs'
import {stages} from './mistvale-evolution-inlet-polish.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'

const out=join(home,'..','inlet-team-audit')
const revision=digest(readFileSync(new URL(import.meta.url),'utf8'))
const same=assert.deepEqual
const count=(a,p)=>a.filter(p).length
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0)
const grouped=(a,f,reduce)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,t])=>[k,reduce(t)]))
const ground=u=>u.hp>0&&!u.z&&!u.guard&&!u.transport
const form=(P,s)=>battery(P,s).map(p=>({
  leader:p.leader,urgent:p.urgent,ready:p.shots.length,boost:p.anchor!=null,
  expectedPairKill:p.damage>=p.shots[0].t.hp,firstKill:p.shots[0].f.kill
}))
// Same feature boundary as the original controller. No map ID, seed,
// archive offsets, combat stream or future opponent actions are inputs.
export function situation(P,live){
  const s=P.v4Visible(live)
  const own=s.units.filter(u=>!u.side&&ground(u))
  const foes=s.units.filter(u=>u.side&&ground(u)&&(!s.fog||P.explored(s,u)))
  const chief=own.find(u=>u.type==='leader')
  const ready=own.filter(u=>!u.acted&&u!==chief)
  const near=(u,t)=>P.distance(u,t)<=P.stats(u).reach+P.stats(u).mp
  const combos=form(P,s)
  return {round:s.round,own:own.length,ready:ready.length,visible:foes.length,
    danger:chief?count(foes,t=>near(t,chief)):null,
    visibleLords:count(foes,t=>t.type==='leader'),
    alliesNearLord:Math.max(0,...foes.filter(t=>t.type==='leader')
      .map(t=>count(ready,u=>P.distance(u,t)<=P.stats(u).reach+u.mp))),
    battery:combos.length,boosts:count(combos,p=>p.boost),top:combos[0]??null}
}

export function evidence(base,data,seat,orders){
  same([data.terrain,data.combat,data.repairs],[base.terrain,base.combat,[]])
  let last=-1
  for(const o of orders){
    assert.ok(Number.isSafeInteger(o.offset)&&o.offset>last)
    same(data.trace[o.offset],[seat,o.round,o.action])
    last=o.offset
  }
  const diff=data.trace.findIndex((t,j)=>JSON.stringify(t)!==JSON.stringify(base.trace[j]))
  if(diff<0){
    same([data.trace,data.hash,data.result],[base.trace,base.hash,base.result])
    return {first:orders[0]?.offset??null,diff:null,kind:orders.length?'unchanged':'inactive'}
  }
  assert.ok(orders.length>0&&orders[0].offset<=diff)
  same(data.trace[diff].slice(0,2),base.trace[diff].slice(0,2))
  assert.equal(data.trace[diff][0],seat)
  return {first:orders[0].offset,diff,kind:orders.some(o=>o.offset===diff)?'direct':'fallback'}
}

// A joint attack requires two *different* attackers on the same target
// during this seat's turn. Include a fallback finisher without labelling
// its action as an intervention. Do not infer shots from announced plans.
export function involvement(orders,shots){
  const joint=[]
  for(const group of Map.groupBy(shots,t=>t.round+'/'+t.target).values()){
    const controlled=group.filter(t=>t.by)
    if(!controlled.length||new Set(group.map(t=>t.id)).size<2)continue
    joint.push({round:group[0].round,target:group[0].target,lord:group[0].lord,
      distinct:new Set(group.map(t=>t.id)).size,controlled:new Set(controlled.map(t=>t.id)).size,
      killed:group.some(t=>t.killed),controllerKill:controlled.some(t=>t.killed)})
  }
  const moves=orders.filter(t=>t.action.kind==='move'),fire=shots.filter(t=>t.by)
  return {commands:orders.length,turns:new Set(orders.map(t=>t.round)).size,
    modules:grouped(orders,t=>t.why,x=>x.length),
    moves:moves.length,moveFire:count(moves,m=>shots.some(t=>t.id===m.action.id&&t.round===m.round&&t.offset>m.offset)),
    charges:count(orders,t=>t.action.kind==='order'&&t.action.order==='charge'),
    attacks:fire.length,lordShots:count(fire,t=>t.lord),lordKills:count(fire,t=>t.lord&&t.killed),
    joint:joint.length,directJoint:count(joint,t=>t.controlled>=2),jointKills:count(joint,t=>t.killed),
    combinedLordKills:count(joint,t=>t.lord&&t.killed),jointEvents:joint}
}

function replay(P,mask,map,seat,data,orders,survey){
  const g=open(map.config),by=new Map(orders.map(o=>[o.offset,o.why]))
  const take=mask.wrap(v=>({next:()=>situation(P,v)})),frames=[],shots=[]
  try{
    same([g.s.rng>>>0,digest(P.mapOf(g.view()).tiles)],[data.combat,map.terrain])
    let last
    for(const [offset,[k,r,a]] of data.trace.entries()){
      same([g.side,g.s.round],[k,r])
      if(k===seat&&survey&&last!==r){
        const live=g.view()
        live.config.seed=0
        const x=take(live).next(live)
        frames.push({offset,x})
        last=r
      }
      const target=k===seat&&a.kind==='attack'?g.s.units.find(u=>u.id===a.target):null
      const hp=target?.hp,lord=target?.type==='leader'
      assert.ok(g.act(a))
      if(target){
        const left=g.s.units.find(u=>u.id===a.target)?.hp??0
        shots.push({offset,round:r,id:a.id,target:a.target,lord,hp,left,killed:left<=0,by:by.get(offset)})
      }
    }
    same(g.result(),data.result)
    return {frames,shots}
  }finally{g.dispose()}
}
function panel(P,mask,stage,i,seat,items){
  const map=stage.plan.maps.find(m=>m.i===i),j=stage.rows.findIndex(t=>t.i===i&&t.seat===seat)
  assert.equal(stage.rows[j].group,'leaders/limited/'+map.players)
  const {one,link}=artifact(stage,j,'base'),base=one.data,y=terminal(base,seat)
  same([link,y,y.win,base.repairs],[stage.rows[j].links.base,stage.rows[j].results.base,false,[]])
  const {frames}=replay(P,mask,map,seat,base,[],true)
  const known=new Set(Object.values(stage.rows[j].results).map(t=>t.hash))
  const seen=new Map(),runs=[]
  for(const {t,item} of items){
    const {data,orders}=item.one,active=orders[seat]
    same([t.i,t.seat,t.link,t.after],[i,seat,item.link,terminal(data,seat)])
    same(orders.map((ts,s)=>s===seat?[]:ts),map.seats.map(()=>[]))
    const prefix=evidence(base,data,seat,active)
    const {shots}=replay(P,mask,map,seat,data,active,false)
    const r=involvement(active,shots)
    const second=seen.get(data.hash)
    runs.push({arm:t.arm,label:t.label,link:t.link,y:t.after,outAt:data.result.outAt[seat],
      sameAs:second??null,alreadyInOpenings:known.has(data.hash),prefix,...r})
    if(!second)seen.set(data.hash,t.arm)
  }
  const first=Math.min(...runs.map(t=>t.prefix.first??Infinity))
  const start=frames.find(t=>t.offset===first)
  if(Number.isFinite(first))assert.ok(start,'Team should start at its turn boundary')
  const early=frames.filter(t=>t.x.round<firstRound&&t.x.battery>0)
  return {i,seat,players:map.players,fog:map.config.fog,base:{link,y,outAt:base.result.outAt[seat]},
    start:start??null,early:early.map(t=>t.x),runs}
}
export function totals(runs){
  const by=grouped(runs,t=>t.prefix.kind,x=>x.length)
  return {attempts:runs.length,won:count(runs,t=>t.y.win),timeout:count(runs,t=>t.y.timeout),
    out:count(runs,t=>t.outAt!=null),outEarly:count(runs,t=>t.outAt!=null&&t.outAt<firstRound),
    ...Object.fromEntries(['inactive','unchanged','direct','fallback'].map(k=>[k,by[k]??0])),
    sameAsEarlierArm:count(runs,t=>!!t.sameAs),openingRepeat:count(runs,t=>t.alreadyInOpenings),
    joint:count(runs,t=>t.joint>0),directJoint:count(runs,t=>t.directJoint>0),
    jointKill:count(runs,t=>t.jointKills>0),charges:sum(runs,t=>t.charges),
    lordShots:sum(runs,t=>t.lordShots),lordKills:sum(runs,t=>t.lordKills)}
}
export function summary(panels){
  const runs=panels.flatMap(t=>t.runs)
  const distinct=runs.filter(t=>!t.sameAs)
  const pairs=panels.filter(t=>['focus','paired'].every(a=>t.runs.some(r=>r.arm===a)))
  const trials=pairs.map(p=>{
    const [a,b]=['focus','paired'].map(arm=>p.runs.find(t=>t.arm===arm))
    return {i:p.i,seat:p.seat,same:a.y.hash===b.y.hash,
      outcome:a.y.win?b.y.win?'both':'focus':b.y.win?'paired':'neither'}
  })
  return {seats:panels.length,rescued:count(panels,t=>t.runs.some(r=>r.y.win)),
    all:totals(runs),distinct:totals(distinct),byArm:grouped(runs,t=>t.arm,totals),
    pairs:{seats:pairs.length,same:count(trials,t=>t.same),outcomes:grouped(trials,t=>t.outcome,v=>v.length)},
    baseBeforeGate:{round:firstRound,out:count(panels,p=>p.base.outAt!=null&&p.base.outAt<firstRound),
      opportunity:count(panels,p=>p.early.length>0),charge:count(panels,p=>p.early.some(t=>t.boosts>0)),
      outWithOpportunity:count(panels,p=>p.early.length&&p.base.outAt!=null&&p.base.outAt<firstRound)},
    noTrigger:panels.filter(p=>!p.start).map(p=>[p.i,p.seat]),
    wins:panels.flatMap(p=>p.runs.filter(t=>t.y.win).map(t=>({i:p.i,seat:p.seat,arm:t.arm,rounds:t.y.rounds,
      diff:t.prefix.diff,joint:t.joint,modules:t.modules,charges:t.charges,lordKills:t.lordKills})))}
}
export function audit(limit){
  const plan=get(flow,'plan'),seed=get(pilot,'plan')
  same([plan.split,seed.split,seed.plans],['search','search',plans])
  assert.ok(flow.endsWith(plan.revision)&&pilot.endsWith(seed.revision))
  const files=readdirSync(flow).filter(f=>/^visit-\d+\.json$/.test(f))
  const n=limit??files.length
  assert.ok(Number.isSafeInteger(n)&&n>=0&&n<=files.length&&files.length<=plan.jobs.length)
  for(let j=1;j<=files.length;j++)assert.ok(files.includes('visit-'+j+'.json'))
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),P=masked(visible(M))
  const initial=[],fresh=[],history=[],ids=new Set(),cache=new Map()
  function stage(index){
    if(!cache.has(index))cache.set(index,stages(index,index)[0])
    return cache.get(index)
  }
  try{
    let chain=digest(seed)
    for(const [j,job] of seed.jobs.entries()){
      const page=get(pilot,'map-'+(j+1)),dir=join(pilot,String(job.i)),meta=get(dir,'plan')
      const source=stage(job.index),map=source.plan.maps.find(t=>t.i===job.i)
      const trials=page.labels.map(k=>get(dir,k))
      same([page.i,page.chain,meta.chain,meta.split,page.key,page.hash,meta.map,meta.source],
        [job.i,chain,chain,'search',digest(meta),digest(trials),map,source.grid])
      same(trials.map(t=>[t.arm,t.seat]),Object.keys(plans).flatMap(a=>meta.seats.map(s=>[a,s])))
      for(const seat of map.seats){
        const items=trials.filter(t=>t.seat===seat).map(t=>({t,item:verified(dir,page.key,map,seat,t.label)}))
        initial.push(panel(P,mask,source,job.i,seat,items))
      }
      ids.add(job.i)
      chain=digest(page)
    }
    same([plan.pilot,get(pilot,'summary')],[chain,{chain,n:seed.jobs.length}])
    chain=digest(plan)
    for(const job of plan.jobs.slice(0,n)){
      const {i,seat,index}=job,selection=select(history,job)
      assert.ok(!ids.has(i))
      ids.add(i)
      const page=get(flow,'visit-'+(history.length+1)),dir=join(flow,String(i))
      const meta=get(dir,'plan'),source=stage(index),map=source.plan.maps.find(t=>t.i===i)
      same(meta,{chain,job,selection,split:'search'})
      same([page.chain,page.key,page.job,page.trials.map(t=>t.arm),job.grid,job.players],
        [chain,digest(meta),job,selection.arms,source.grid,map.players])
      const items=page.trials.map(t=>({t,item:verified(dir,page.key,map,seat,t.arm)}))
      const row=panel(P,mask,source,i,seat,items)
      fresh.push({...row,family:selection.family})
      const hits=row.runs.slice(0,2).some(t=>t.y.win),repeated=row.runs[0].y.hash===row.runs[1].y.hash
      history.push({job,selection,hits,repeated})
      same([page.stats.maps,page.stats.attempts,page.stats.pair,page.stats.rescued],
        [fresh.length,3*fresh.length,count(history,t=>t.hits),count(fresh,t=>t.runs.some(r=>r.y.win))])
      chain=digest(page)
    }
    const spec={revision,split:'search',pilot:plan.pilot,flow:plan.revision,n,chain}
    const body={initial,fresh}
    return {spec,body,report:{key:digest(spec),hash:digest(body),pilot:summary(initial),additional:summary(fresh)}}
  }finally{mask.close();undo()}
}
if(import.meta.main){
  const args=process.argv.slice(2),write=args.includes('--save'),verify=args.includes('--verify')
  const options=args.filter(a=>!['--save','--verify'].includes(a))
  assert.ok(!(write&&verify)&&options.length<=1&&(!options.length||/^\d+$/.test(options[0])))
  const {spec,body,report}=audit(options.length?Number(options[0]):undefined)
  if(write||verify){
    const dir=join(out,report.key)
    for(const [name,x] of Object.entries({plan:spec,panels:body,summary:report}))save(dir,name,x,verify)
  }
  console.log(JSON.stringify({key:report.key,original:report.pilot.all,additional:report.additional.all,
    additionalWins:report.additional.wins,pairs:report.additional.pairs,early:report.additional.baseBeforeGate}))
}
