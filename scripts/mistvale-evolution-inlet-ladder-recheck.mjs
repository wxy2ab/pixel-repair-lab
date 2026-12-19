// Re-score frozen, complete SEARCH pages without running a game. These
// archives cover only the first eligible attack, never a later re-entry
// or a second intervention. Select before consulting any seat outcome.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {setPriority,constants} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {get,digest,save,home} from './mistvale-evolution-inlet-purse-data.mjs'
import {read,root as feed,examples,complete} from './mistvale-evolution-inlet-selfplay-attack-feed.mjs'
import {root as raw} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {root as active} from './mistvale-evolution-inlet-watchtower-active.mjs'
import {fit as watchtower} from './mistvale-evolution-inlet-watchtower-fit.mjs'
import {choose} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {first} from './mistvale-evolution-inlet-ladder-learn.mjs'
import {live} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

const eq=assert.deepEqual
const revision=version([...sources('mistvale-evolution-inlet-ladder-recheck.mjs')])
export const root=join(home,'ladder-recheck')
const last='281c56ed94890ee6ffdf4fdde768f42019e8f7dc102c0aa31579e988be07bf25'
const pages=5,limit=21
const methods=['shoal','trade','protect','watchtower','watchtower21','delta21','ladder']
const unique=xs=>new Set(xs).size
const group=(rows,f,g)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,v])=>[k,g(v)]))
export const phase=event=>!event?'none':event.round<10?'early':event.round<20?'middle':'late'

// Equal cutoff and a delta-only ablation isolate timing and the signed
// Pareto preference from differences in regularization and warm-up.
export function train(history){
  return {watchtower:watchtower(history),ladder:first(history),
    delta21:first(history.map(t=>({...t,preference:0})))}
}
export function select(model,c,event){
  const eligible=event&&event.round<=limit
  const incumbent=choose(model.watchtower,c,event)
  const pick=head=>(eligible&&live(head,c,event))||'shoal'
  return {shoal:'shoal',trade:'trade',protect:'protect',watchtower:incumbent,
    watchtower21:eligible?incumbent:'shoal',delta21:pick(model.delta21),ladder:pick(model.ladder)}
}
function result(t,method){return t.results[t.selected[method]]}
function compare(rows,method,reference){
  const s={changed:0,won:0,timeout:0,gain:0,loss:0,better:0,refined:0,commands:0}
  for(const t of rows){
    const b=result(t,reference),y=result(t,method),different=b.hash!==y.hash
    s.changed+=+different
    s.won+=+y.win
    s.timeout+=+y.timeout
    s.gain+=+(!b.win&&y.win)
    s.loss+=+(b.win&&!y.win)
    s.better+=+improves(b,y)
    s.refined+=+(b.win&&improves(b,y))
    if(different)s.commands+=y.actions
  }
  return s
}
export function report(rows){
  const by=Object.fromEntries(methods.map(k=>[k,compare(rows,k,'shoal')]))
  const paired=Object.fromEntries(methods.filter(k=>k!=='ladder').map(k=>{
    const {changed,gain,loss,refined}=compare(rows,'ladder',k)
    const mapDiff=[...Map.groupBy(rows,t=>t.terrain).values()].map(rs=>{
      const d=compare(rs,'ladder',k)
      return d.gain-d.loss
    })
    return [k,{changed,gain,loss,refined,worse:compare(rows,k,'ladder').refined,
      mapsGained:mapDiff.filter(n=>n>0).length,mapsLost:mapDiff.filter(n=>n<0).length}]
  }))
  return {maps:unique(rows.map(t=>t.terrain)),n:rows.length,eligible:rows.filter(t=>t.round).length,
    by21:rows.filter(t=>t.round&&t.round<=limit).length,by,paired}
}

// One immutable set of weights is used for every seat in a page. Feed
// labels are unpacked for fitting only after its predictions are fixed.
export function scorePage(b,model,maps,rows){
  complete(maps,rows)
  return rows.map(t=>{
    const {i,seat,players,terrain,first:event,from,links,results,remnant}=t
    const m=maps.find(m=>m.i===i)
    eq([players,terrain],[m.players,m.terrain])
    assert.ok(m.config.seed>0&&m.config.seed<0x80000000)
    if(remnant)eq(event,null)
    const routes=select(model,m.config,event)
    const selected=Object.fromEntries(methods.map(k=>{
      const name=routes[k],actual=name==='shoal'?'shoal':from[name]
      eq([results[name],links[name]],[results[actual],links[actual]])
      if(actual!=='shoal')assert.ok(event&&from[actual]===actual&&results[actual].hash!==results.shoal.hash)
      return [k,actual]
    }))
    return {b,i,seat,terrain,players,remnant,phase:phase(event),round:event?.round??null,
      offset:event?.offset??null,prefix:t.prefix,routes,selected,links,results}
  })
}

export function snapshot(){
  const plan=get(feed,'plan'),trial=get(raw,'plan')
  eq([plan.split,trial.split,digest(trial),digest(get(feed,'closed-4'))],['search','search',plan.trial,last])
  const history=[],rows=[],tickets=[],seen=new Set()
  for(let b=0;b<pages;b++){
    const model=train(history)
    eq([model.ladder.n,model.watchtower.samples],[history.length,history.length])
    const maps=trial.maps.slice(b*6,b*6+6),input=read(b)
    for(const m of maps){
      assert.ok(!seen.has(m.terrain))
      seen.add(m.terrain)
    }
    const batch=scorePage(b,model,maps,input.rows)
    const seal=get(active,'closed-'+b),recorded=get(active,'rows-'+b)
    eq([digest(seal),digest(recorded)],[input.receipt.input,seal.rows])
    eq(batch.map(t=>[t.i,t.seat,t.routes.watchtower,t.results,t.links]),
      recorded.map(t=>[t.i,t.seat,t.routes.live,t.results,t.links]))
    rows.push(...batch)
    const cumulative=report(rows)
    for(const k of ['shoal','trade','protect','live'])
      eq(cumulative.by[k==='live'?'watchtower':k],seal.all.by[k])
    tickets.push({b,history:digest(history),samples:history.length,model,
      input:digest(input.receipt),predictions:digest(batch)})
    const labels=input.rows.flatMap(t=>examples(maps.find(m=>m.i===t.i).config,t).labels)
    eq(labels,input.labels)
    history.push(...labels.map(t=>({...t,route:'paired'})))
  }
  eq([seen.size,rows.length,tickets.at(-1).input],[30,90,last])
  const summary={revision,split:'search',source:digest(plan),pages,last,limit,
    protocol:'Score only the first controlled attack in each original Shoal game. Ladder may change it through round 21. No subsequent trigger or ally intervention. Earlier complete pages only.',
    rows:digest(rows),tickets:digest(tickets),all:report(rows),byPlayers:group(rows,t=>t.players,report),
    byPhase:group(rows,t=>t.phase,report),byPage:group(rows,t=>t.b,report)}
  return {summary,rows,tickets}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [mode='--status',key]=process.argv.slice(2),verify=mode==='--verify'
  assert.ok(['--write','--status','--verify'].includes(mode))
  const {summary,rows,tickets}=snapshot()
  const hash=digest(summary),dir=join(root,hash)
  if(key)eq(key,hash)
  if(mode!=='--status'){
    save(dir,'rows',rows,verify)
    save(dir,'tickets',tickets,verify)
    save(dir,'summary',summary,verify)
  }
  console.log(JSON.stringify({hash,all:summary.all}))
}
