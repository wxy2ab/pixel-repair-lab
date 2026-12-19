// One opportunity per physical seat. Never simulate a match or choose
// from a later attack. Snapshot only an uninterrupted sealed SEARCH prefix.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {constants,setPriority} from 'node:os'
import {version} from './mistvale-evolution-jobs.mjs'
import {sources} from './mistvale-evolution-toll-eval-control.mjs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {root as feed,read,complete,examples,canonical} from './mistvale-evolution-inlet-selfplay-attack-feed.mjs'
import {root as trial} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {root as active} from './mistvale-evolution-inlet-watchtower-active.mjs'
import {fit as oldFit} from './mistvale-evolution-inlet-watchtower-fit.mjs'
import {choose} from './mistvale-evolution-inlet-watchtower-choice.mjs'
import {first} from './mistvale-evolution-inlet-ladder-learn.mjs'
import {live} from './mistvale-evolution-inlet-selfplay-policy.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {fit,select,rule} from './mistvale-evolution-inlet-rung-risk-policy.mjs'

const revision=version([...sources('mistvale-evolution-inlet-rung-risk.mjs')])
export const root=join(home,'rung-risk')
const eq=assert.deepEqual
const methods=['shoal','watchtower','watchtower21','ladder','flip','split','risk']
const count=(rows,f)=>rows.filter(f).length
const group=(rows,f,g)=>Object.fromEntries([...Map.groupBy(rows,f)].map(([k,v])=>[k,g(v)]))
const result=(t,name)=>t.results[t.routes[name]]
const visited=5 // This prefix was inspected in the earlier Ladder study.

export function freeze(history){
  const prior=history.flat()
  return {old:oldFit(prior),ladder:first(prior),policy:fit(history)}
}
export function decide(models,c,event){
  const {routes,estimates}=select(models.policy,c,event)
  const eligible=event&&event.round<=rule.limit
  const old=choose(models.old,c,event)
  return {estimates,routes:{shoal:'shoal',watchtower:old,watchtower21:eligible?old:'shoal',
    ladder:eligible?live(models.ladder,c,event)??'shoal':'shoal',...routes}}
}
export function checkMaps(maps,rows,seen){
  complete(maps,rows)
  for(const m of maps){
    assert.ok(Number.isSafeInteger(m.config.seed)&&m.config.seed>0&&m.config.seed<0x80000000)
    for(const name of ['i/'+m.i,'terrain/'+m.terrain,'seed/'+m.config.seed]){
      assert.ok(!seen.has(name),'Repeated SEARCH map')
      seen.add(name)
    }
  }
}
function record(b,models,m,t){
  const {i,seat,terrain,players,first:event,prefix,remnant,results,links}=t
  eq([m.i,m.terrain,m.players],[i,terrain,players])
  const {estimates,routes}=decide(models,m.config,event)
  const distinct=canonical(t)
  // Each policy must name the original or an executed, non-alias arm.
  for(const k of Object.values(routes))assert.ok(k==='shoal'||distinct.includes(k))
  eq(new Set(['shoal',...distinct].map(k=>results[k].hash)).size,1+distinct.length)
  return {b,i,seat,terrain,players,remnant,prefix,round:event?.round??null,
    offset:event?.offset??null,estimates,routes,links,results}
}
function compare(rows,method,base){
  const s={changed:0,won:0,gain:0,loss:0,refined:0,worse:0,bothLostChanged:0,timeouts:0}
  const outcomes=new Map()
  for(const t of rows){
    const before=result(t,base),y=result(t,method),changed=before.hash!==y.hash
    s.changed+=+changed;s.won+=+y.win;s.timeouts+=+y.timeout
    s.gain+=+(!before.win&&y.win);s.loss+=+(before.win&&!y.win)
    s.refined+=+(before.win&&improves(before,y))
    s.worse+=+(y.win&&improves(y,before))
    s.bothLostChanged+=+(changed&&!before.win&&!y.win)
    outcomes.set(t.terrain,(outcomes.get(t.terrain)??0)+Number(y.win)-Number(before.win))
  }
  const margins=[...outcomes.values()]
  return {...s,net:s.gain-s.loss,improved:s.gain+s.refined,
    mapsUp:count(margins,n=>n>0),mapsDown:count(margins,n=>n<0)}
}
export function report(rows){
  const by=Object.fromEntries(methods.map(k=>[k,compare(rows,k,'shoal')]))
  const riskAgainst=Object.fromEntries(['watchtower','ladder','split'].map(k=>[k,compare(rows,'risk',k)]))
  const abstained=rows.filter(t=>t.routes.split!=='shoal'&&t.routes.risk==='shoal')
  return {maps:new Set(rows.map(t=>t.terrain)).size,seats:rows.length,first:count(rows,t=>t.round),
    by21:count(rows,t=>t.round&&t.round<=rule.limit),by,riskAgainst,
    declined:abstained.length,declinedOutcome:compare(abstained,'split','shoal')}
}
const breakdown=rows=>({all:report(rows),byPlayers:group(rows,t=>t.players,report)})
function available(){
  let n=0
  while(n<36&&existsSync(join(feed,'closed-'+n+'.json')))n++
  return n
}

// Probability diagnostics on the same opportunities as the new player.
// Weight aliases once, and compare to smoothed previous-page frequencies.
function frequencies(history){
  const flips=[1,1,1,1],quality=[1,1,1]
  for(const t of history.flat()){
    const k=t.delta>0?0:t.delta<0?1:t.won?2:3
    flips[k]+=t.w
    if(k===2)quality[t.preference>0?0:t.preference<0?1:2]+=t.w
  }
  const normalize=a=>a.map(v=>v/a.reduce((n,z)=>n+z,0))
  return {flips:normalize(flips),quality:normalize(quality)}
}
function brier(rows,tickets){
  const losses={flips:[],quality:[]}
  for(const t of rows){
    const b=t.results.shoal,prior=tickets[t.b].prior
    const w=3/t.players/Math.max(1,Object.keys(t.estimates).length)
    for(const [k,p] of Object.entries(t.estimates)){
      const y=t.results[k]
      const add=(type,v,j)=>{
        const loss=a=>a.reduce((n,z,i)=>n+(z-Number(i===j))**2,0)
        losses[type].push({w,model:loss(v),prior:loss(prior[type])})
      }
      add('flips',[p.gain,p.loss,p.bothWon,p.bothLost],b.win?y.win?2:1:y.win?0:3)
      if(b.win&&y.win)add('quality',[p.better,p.worse,p.tied],improves(b,y)?0:improves(y,b)?1:2)
    }
  }
  return Object.fromEntries(Object.entries(losses).map(([k,rs])=>{
    const weight=rs.reduce((n,t)=>n+t.w,0)
    const mean=field=>weight?rs.reduce((n,t)=>n+t.w*t[field],0)/weight:null
    return [k,{n:rs.length,model:mean('model'),prior:mean('prior')}]
  }))
}
export function snapshot(n=available()){
  const source=get(feed,'plan'),raw=get(trial,'plan')
  eq([source.split,raw.split,digest(raw)],['search','search',source.trial])
  assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=source.pages)
  const seen=new Set(),history=[],rows=[],tickets=[]
  for(let b=0;b<n;b++){
    // The player, its stability fits and reference frequencies are frozen
    // before even opening the next page of archived outcomes.
    const models=freeze(history),prior=frequencies(history),past=digest(history)
    const data=read(b),maps=raw.maps.slice(b*6,b*6+6)
    checkMaps(maps,data.rows,seen)
    const board=t=>maps.find(m=>m.i===t.i)
    const batch=data.rows.map(t=>record(b,models,board(t),t))
    const receipt=get(active,'closed-'+b),old=get(active,'rows-'+b)
    eq([digest(receipt),digest(old)],[data.receipt.input,receipt.rows])
    eq(batch.map(t=>[t.i,t.seat,t.routes.watchtower,t.results,t.links]),
      old.map(t=>[t.i,t.seat,t.routes.live,t.results,t.links]))
    rows.push(...batch)
    const labels=data.rows.flatMap(t=>examples(board(t).config,t).labels)
    eq(labels,data.labels)
    tickets.push({b,past,prior,models,input:digest(data.receipt),rows:digest(batch)})
    // No map IDs, route names, hidden map parameters or terminal objects
    // are fed to the heads. Preserve failures, ties and regressions.
    history.push(labels.map(({v,w,won,delta,preference,better})=>({v,w,won,delta,preference,better,route:'paired'})))
  }
  const tail=rows.filter(t=>t.b>=visited)
  const summary={revision,split:'search',source:digest(source),pages:n,through:tickets.at(-1).input,
    protocol:'First controlled attack only. Historical Shoal continuations, round 21 cutoff except original Watchtower. Train on complete earlier pages, never the current map.',
    rule,rows:digest(rows),tickets:digest(tickets),labels:history.flat().length,
    ...breakdown(rows),byPage:group(rows,t=>t.b,report),brier:brier(rows,tickets),
    afterPriorStudy:{skip:visited,...breakdown(tail),brier:brier(tail,tickets)}}
  return {rows,tickets,summary}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  const [mode='--status',key]=process.argv.slice(2)
  const verify=mode==='--verify'
  assert.ok(['--status','--write','--verify'].includes(mode))
  if(verify)assert.match(key,/^[0-9a-f]{64}$/)
  const {rows,tickets,summary}=snapshot(verify?get(join(root,key),'summary').pages:undefined)
  const hash=digest(summary),dir=join(root,hash)
  if(verify)eq(hash,key)
  if(mode!=='--status'){
    save(dir,'rows',rows,verify);save(dir,'tickets',tickets,verify);save(dir,'summary',summary,verify)
  }
  console.log(JSON.stringify({hash,pages:summary.pages,labels:summary.labels,results:summary.all.by,brier:summary.brier}))
}
