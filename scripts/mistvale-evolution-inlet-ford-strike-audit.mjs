// Label only sealed SEARCH command receipts. Nothing in this file is
// imported by a player. Replaying uses no model or randomized selection.
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {open} from './mistvale-v138-ffa.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {digest,save,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {root,schedule,summarize,arms} from './mistvale-evolution-inlet-ford-strike.mjs'
const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-ford-strike-audit.mjs')])
export const output=join(root,'audit-'+revision)
export function load(allowPartial=false){
  const {plan,jobs}=schedule(),key=digest(plan),rows=[]
  eq(get(root,'plan'),plan)
  let chain=key
  for(const {map} of jobs)for(const seat of map.seats){
    const dir=join(root,String(map.i)),leaf='seat-'+seat
    if(allowPartial&&!existsSync(join(dir,leaf+'.json')))return {plan,key,rows,jobs}
    const row=get(dir,leaf)
    eq([row.chain,row.i,row.seat],[chain,map.i,seat])
    chain=digest(row);rows.push(row)
  }
  if(!allowPartial||existsSync(join(root,'summary.json'))){
    const full=get(root,'summary')
    eq(get(root,'rows'),rows)
    eq([full.key,full.hash,full.chain,full.stats],[key,digest(rows),chain,summarize(rows)])
  }
  return {plan,key,rows,jobs}
}
export function readTrial(m,key,seat,arm,t,baseline){
  const {one,link,receipt}=verified(join(root,''+m.i),key,m,seat,arm)
  const {data:d,orders,observations}=one
  eq([link,receipt.hash,traceHash(d.trace),receipt.repairs,d.repairs,d.combat,d.terrain,terminal(d,seat)],
    [t.link,d.hash,d.hash,0,[],baseline.combat,m.terrain,t.y])
  eq([orders[seat].length,observations[0]?.value??null],[t.orders,t.launch])
  if(!t.orders)eq(d.trace,baseline.trace)
  else{
    const offset=observations[0].offset
    eq(d.trace.slice(0,offset),baseline.trace.slice(0,offset))
    for(const [i,a] of orders[seat].entries()){
      eq(a.offset,offset+i)
      eq(d.trace[a.offset],[seat,a.round,a.action])
    }
    if(t.diff)assert.ok(t.diff.offset>=offset)
  }
  return one
}
export function outcome(map,seat,one){
  const {data:d,observations}=one
  const {offset,value:{choice:p}}=observations[0]
  const g=open(map.config),events=[]
  try{
    eq(g.s.rng>>>0,d.combat)
    let attack=null,died=false,eliminated=false,stop='terminal',opposed=false,incoming=0
    const attacks=[]
    for(const [j,[k,r,a]] of d.trace.entries()){
      eq([g.side,g.s.round],[k,r])
      if(opposed&&k===seat){stop='own turn';break}
      if(j===offset)eq([k,a],[seat,{kind:'move',id:p.id,x:p.x,y:p.y,z:0}])
      if(j===offset+1)eq([k,a],[seat,{kind:'attack',id:p.id,target:p.target,attack:p.attack}])
      if(j>offset+1&&k!==seat)opposed=true
      const effect=g.act(a)
      assert.ok(effect)
      if(j<offset+1)continue
      const death=effect.some(e=>e.kind==='death'&&e.id===p.id)
      if(j===offset+1){
        const strikes=effect.filter(e=>e.kind==='strike')
        assert.ok(strikes.length>0)
        const damage=id=>strikes.filter(e=>e.target===id).reduce((s,e)=>s+e.damage,0)
        attack={dealt:damage(p.target),taken:damage(p.id),kill:effect.some(e=>e.kind==='death'&&e.id===p.target),
          death}
      }else if(k!==seat){
        const directed=a.kind==='attack'&&a.target===p.id
        if(directed)attacks.push(a.id)
        for(const e of effect)if(e.target===p.id&&e.damage>0&&['strike','skill'].includes(e.kind))incoming+=e.damage
      }
      if(death||!g.s.units.some(u=>u.id===p.id)){
        died=death;eliminated=!death;stop=death?'death':'rout'
        events.push({j,k,r,kind:a.kind})
        break
      }
    }
    assert.ok(attack)
    return {offset,id:p.id,target:p.target,attack,immediate:attack.dealt-attack.taken,
      incoming,attacks,died,eliminated,opposed,stop,events}
  }finally{g.dispose()}
}
export function classify(b,y){
  if(!b.win)return y.win?'saved':'notRecovered'
  if(!y.win)return 'lost'
  if(improves(b,y))return 'polish'
  if(improves(y,b))return 'worse'
  if(b.rounds===y.rounds&&b.losses===y.losses)return 'equal'
  return 'tradeoff'
}
// Post-hoc trace of the competition between attacking a non-lord and
// finishing or protecting a lord. Separated from the controller inputs.
export function journal(map,data,offset){
  const g=open(map.config),entries=[]
  try{
    for(const [j,[seat,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[seat,r])
      const lords=()=>g.s.units.filter(u=>u.type==='leader').map(u=>
        ({id:u.id,seat:(g.side+u.side)%2,x:u.x,y:u.y,hp:u.hp}))
      const before=j<offset?null:lords()
      const events=g.act(a)
      assert.ok(events)
      if(j<offset)continue
      const after=lords()
      const hits=events.filter(e=>e.kind==='death'||e.kind==='strike'||e.kind==='skill')
        .map(e=>({kind:e.kind,id:e.id,target:e.target??null,damage:e.damage??0}))
      if(j<offset+2||hits.length||digest(before)!==digest(after))
        entries.push({j,r,seat,a,before,after,hits})
    }
    eq(g.result(),data.result)
    return entries
  }finally{g.dispose()}
}
export function count(records){
  const fired=records.filter(t=>t.result),count=f=>fired.filter(f).length
  return {n:records.length,fired:fired.length,changed:count(t=>t.changed),
    noDamage:count(t=>t.result.attack.dealt===0),
    nonPositive:count(t=>t.result.immediate<=0),
    lossOnExchange:count(t=>t.result.attack.death),
    replied:count(t=>t.result.attacks.length),
    died:count(t=>t.result.died),routed:count(t=>t.result.eliminated),
    goodExchangeLost:count(t=>t.result.immediate>0&&t.category==='lost'),
    paidWithoutImprovement:count(t=>t.changed&&!['polish','saved'].includes(t.category)),
    gotBetter:count(t=>['polish','saved'].includes(t.category)),
    categories:Object.fromEntries([...Map.groupBy(fired,t=>t.category)].map(([k,v])=>[k,v.length]))}
}
export function analyze(verify){
  const {key,plan,rows,jobs}=load(),all=[],novel=[],cases=[],journals=[]
  for(const [j,row] of rows.entries()){
    const {map,group,j:task}=jobs[Math.floor(j/2)],{i,seat,base}=row
    const ref=artifact(group,task,'base')
    eq([row.source,base],[ref.link,terminal(ref.one.data,seat)])
    const prior=get(group.dir,'rows')
    eq(digest(prior),plan.sources.find(t=>t.index===group.plan.index).hash)
    const old=prior.find(t=>t.i===i&&t.seat===seat)
    eq([old.links.base,old.results.base],[row.source,base])
    const seen=new Map(),records=[]
    for(const arm of arms){
      const t=row[arm],one=readTrial(map,key,seat,arm,t,ref.one.data)
      const hash=t.y.hash,changed=hash!==base.hash,category=classify(base,t.y)
      const cache=hash+'/'+(one.observations[0]?.offset??-1)
      let result=null
      if(t.orders===2){
        if(!seen.has(cache))seen.set(cache,outcome(map,seat,one))
        result=seen.get(cache)
        eq([result.id,result.target],[t.launch.choice.id,t.launch.choice.target])
      }
      const record={i,seat,arm,hash,changed,category,result,win:t.y.win,
        newPath:!Object.values(old.results).some(b=>b.hash===hash),link:t.link}
      if(arm==='brace'&&result){
        const q=t.launch.choice
        if(['lost','polish','saved'].includes(category))journals.push({i,seat,category,
          base:journal(map,ref.one.data,result.offset),brace:journal(map,one.data,result.offset)})
        record.risk=q.risk
        record.prior=q.prior
        record.projected=q.threats.map(t=>t.id)
        record.unforeseen=result.attacks.filter(id=>!record.projected.includes(id))
      }
      all.push(record);records.push(record)
    }
    const priorWins=Object.values(old.results).filter(t=>t.win)
    const wins=records.filter(t=>t.win&&t.newPath)
    const recovered=wins.some(t=>t.category==='saved')
    const better=wins.filter(t=>t.category==='polish')
    const frontier=wins.filter(t=>priorWins.length&&!priorWins.some(y=>{
      const b=row[t.arm].y
      return y.rounds<=b.rounds&&y.losses<=b.losses
    }))
    const strongest=frontier.filter(t=>priorWins.every(y=>improves(y,row[t.arm].y)))
    if(wins.length)novel.push({i,seat,known:priorWins.length>0,recovered,polish:better.length>0,
      newFrontier:frontier.map(t=>t.arm),beatsAll:strongest.map(t=>t.arm)})
    if(records.some(t=>['saved','lost','polish'].includes(t.category)))cases.push({i,seat,base,
      outcomes:records.map(t=>({arm:t.arm,category:t.category,y:row[t.arm].y}))})
  }
  const unique=[...new Map(all.filter(t=>t.changed).map(t=>[[t.i,t.seat,t.hash].join('/'),t])).values()]
  const active=all.filter(t=>t.arm==='brace'&&t.result)
  const stats={arms:Object.fromEntries(arms.map(a=>[a,count(all.filter(t=>t.arm===a))])),
    distinctChanged:count(unique),uniqueNew:unique.filter(t=>t.newPath).length,
    newWins:unique.filter(t=>t.newPath&&t.win).length,
    beyondGrid:novel.filter(t=>!t.known).length,newFrontiers:novel.filter(t=>t.newFrontier.length).length,
    dominates:novel.filter(t=>t.beatsAll.length).length,
    visibleReply:{launches:active.length,projected:active.filter(t=>t.projected.length).length,
      actual:active.filter(t=>t.result.attacks.length).length,
      unexpected:active.filter(t=>t.unforeseen.length).length}}
  const summary={revision,key,rows:digest(rows),all:digest(all),novel:digest(novel),cases:digest(cases),journals:digest(journals),stats}
  for(const [k,t] of Object.entries({all,novel,cases,journals,summary}))save(output,k,t,verify)
  console.log(output,digest(summary),JSON.stringify(stats))
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
  const cmd=process.argv[2]
  assert.ok(['--run','--verify','--status'].includes(cmd))
  if(cmd==='--status')console.log(JSON.stringify(summarize(load(true).rows)))
  else analyze(cmd==='--verify')
}
