// One historical trajectory per map. A row is a decision opportunity, not an
// independent experiment. The referee labels are never input to the policy.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {collect} from './mistvale-evolution-inlet-lance-sentry-audit.mjs'
import {home,grid,get} from './mistvale-evolution-inlet-purse-data.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'

const eq=assert.deepEqual
const pair=f=>[f(0),f(1)]
const count=(a,p)=>a.filter(p).length
const mean=(a,f)=>a.length?+(a.reduce((n,t)=>n+f(t),0)/a.length).toFixed(2):null
const split=(a,f,stat)=>Object.fromEntries([...Map.groupBy(a,f)].map(([k,v])=>[k,stat(v)]))
const score=a=>({maps:a.length,wins:pair(s=>count(a,t=>t.w===s)),timeout:count(a,t=>t.w===null)})
const scope=(r,s)=>2*r+s // physical action order, no round-based ties
const first=(t,k,field='i')=>{
  const [a,b]=t.seats.map(x=>x.events[k]?.[field]??Infinity)
  return a===b?(a===Infinity?'absent':'same'):a<b?0:1
}
function events(a,k){
  return {trace:split(a,t=>first(t,k),score),round:split(a,t=>first(t,k,'r'),score),
    byR8:pair(s=>count(a,t=>t.seats[s].events[k]?.r<=8)),
    beforeAttackRound:pair(s=>count(a,t=>t.seats[s].events[k]?.r<t.seats[first(t,'attack')].events.attack.r))}
}

// Keep the exact upstream sample and timestamp definitions. Reopen only the
// authenticated control trace to inspect command subsequences within one turn.
function traces(){
  const root=join(home,'ferry-panel','725cfde93f8430c39d321e5aba18d84747cfd45bccd29583611d5088e6a2b419')
  const maps=get(root,'plan').maps,rows=get(root,'rows'),cache=new Map()
  return ({i,cohort})=>{
    if(cohort==='Shoal'){
      const j=i-468000
      assert.ok(j>=0&&j<132&&j%3===0)
      const src=source(j)
      eq([src.m.i,src.m.config.victory],[i,'leaders'])
      return {config:src.m.config,trace:control(src).data.trace}
    }
    eq(cohort,'Ferry')
    const j=maps.findIndex(m=>m.i===i),m=maps[j],index=String(m.index)
    if(!cache.has(index)){
      const {grid:key}=get(grid,'batch-'+index)
      cache.set(index,get(join(grid,index,key),'plan'))
    }
    const p=cache.get(index)
    eq(p.config.split,'search')
    const item=verified(join(home,'resume',p.parent,index,p.stamp.key),p.stamp.key,m,null,'base')
    eq([item.link,item.link],[rows[2*j].link,rows[2*j+1].link])
    return {config:m.config,trace:item.one.data.trace}
  }
}

export function combo(t,trace){
  const s=first(t,'attack'),{r,i}=t.seats[s].events.attack,[seat,round,a]=trace[i]
  eq([seat,round,a.kind,a.target],[s,r,'attack',1+6*(1-s)])
  const actions=trace.slice(0,i).filter(([k,n])=>k===s&&n===r).map(x=>x[2])
  const move=x=>x.kind==='move'&&x.id===a.id
  const wind=x=>x.kind==='use'&&x.item==='tailwind'
  const dew=x=>x.kind==='use'&&x.item==='elixir'
  const topUp=x=>wind(x)||dew(x)&&x.id===a.id
  const chain=actions.slice(actions.findIndex(move)+1,actions.findLastIndex(move)).filter(topUp)
  const multiple=count(actions,move)>=2
  return {s,r,i,attacker:a.id,wind:actions.some(wind),dew:actions.some(dew),
    charge:actions.some(x=>x.kind==='order'&&x.order==='charge'),
    march:actions.some(x=>x.kind==='order'&&x.order==='march'),
    multiple,linked:multiple&&chain.length>0,refills:multiple?chain.length:0,
    crafted:actions.some(x=>x.kind==='economy'&&x.op==='craft'&&['tailwind','elixir'].includes(x.type))}
}

export function opportunities(t,s){
  const shooter=first(t,'attack')
  assert.ok([0,1].includes(shooter))
  const x=t.seats[s],stop=scope(t.seats[shooter].events.attack.r,shooter)
  // The last opportunity to guard for seat 1 is on round R-1 before seat
  // 0 fires on R. Seat 0 can guard on R itself before seat 1 fires on R.
  return x.entry.flatMap((v,r)=>{
    const delta=stop-scope(r,s)
    if(!v||delta<0)return []
    const alert=delta===1
    if(alert)assert.ok(x.end[r])
    return [{i:t.i,s,r,v,after:x.end[r],alert,shot:delta===0,w:t.w}]
  })
}
function rates(rows){
  return {turns:rows.length,maps:new Set(rows.map(u=>u.i)).size,
    firstAgainst:count(rows,u=>u.alert),firstBySelf:count(rows,u=>u.shot),
    firstAgainstThenLoss:count(rows,u=>u.alert&&u.w===1-u.s),
    firstAgainstThenTimeout:count(rows,u=>u.alert&&u.w===null)}
}
function outcome(t){
  const data=t.filter(u=>u.alert)
  return {...rates(t),meanEscortBeforeAttack:mean(data,u=>u.v.escort),
    meanWarningBeforeAttack:mean(data,u=>u.v.threat)}
}
function warnings(rows){
  const classify=u=>u.v.threat>=2?'many':u.v.threat?'one':u.v.escort<=1?'thin':'covered'
  const many=rows.filter(u=>u.v.threat>=2)
  const endGroup=a=>split(a,u=>u.after?u.after.threat>=2?'still':'below':'noEnd',rates)
  return {all:rates(rows),groups:split(rows,classify,outcome),
    early:split(rows.filter(u=>u.r>=4&&u.r<=8),classify,rates),
    preAttack:split(rows.filter(u=>u.alert),u=>u.v.threat?'visibleThreat':'outside',outcome),
    afterMany:endGroup(many),firstMany:endGroup([...Map.groupBy(many,u=>u.i).values()].map(v=>v[0]))}
}

const fields=['army','escort','frontline','heal','cluster','exposed','away','visible','threat','nearby','range','moving','distance']
function snapshots(a,r,phase){
  const paired=a.filter(t=>t.seats.every(x=>x[phase][r]))
  return {r,maps:paired.length,...Object.fromEntries(fields.map(k=>[k,pair(s=>{
    const values=paired.map(t=>t.seats[s][phase][r][k]).filter(Number.isFinite)
    return mean(values,x=>x)
  })]))}
}
function before(a,s){
  const records=a.map(t=>{const x=t.seats[s],attack=t.seats[1-s].events.attack
    const entry=x.entry.findIndex(v=>v?.threat>0)
    return {attack,entry,warn:attack?x.entry[attack.r-s]?.threat:null}})
  return {entryByR8:count(records,t=>t.entry>0&&t.entry<=8),attacked:count(records,t=>t.attack),
    everWarnedBefore:count(records,t=>t.attack&&t.entry>0&&t.entry<=t.attack.r-s),
    warnedLast:count(records,t=>t.warn>0)}
}
function strikes(a){
  return {...score(a),...Object.fromEntries(['wind','dew','charge','march','multiple','linked','crafted']
    .map(k=>[k,count(a,t=>t.combo[k])])),twoPlusRefills:count(a,t=>t.combo.refills>=2)}
}
function hits(t,trace){
  const attack=first(t,'attack'),damager=first(t,'hit')
  const hit=t.seats[damager].events.hit
  const [turn,r,action]=trace[hit.i]
  eq([turn,r],[hit.s,hit.r])
  const priorRound=r<t.seats[attack].events.attack.r
  return {agrees:attack===damager,priorRound,counter:priorRound&&turn===1-damager&&
    action.kind==='attack'&&action.id===1+6*turn}
}
// Public launch clock, not a claim that a specific controller branch ran.
// See games/mistvale/expeditions.js:582 and games/mistvale/v13-economy.js:86.
export function launch({size,townLimits}){
  const w=17+4*(size+Math.max(0,size-2)),cap=townLimits?.actions??0
  return (cap===1?9:cap===2?7:6)+Number(w>33)
}
function earlyClock(a){
  const rows=a.flatMap(t=>{
    const r=launch(t.config)-1,u=opportunities(t,1).find(v=>v.r===r)
    if(!u)return []
    // This matched-seat field is descriptive only. The other seat's private
    // entry must never be read by a deployed policy or classifier.
    const firstThin=t.seats[0].entry[r].escort<=1
    return [{...u,cap:t.config.townLimits?.actions??0,firstThin}]
  })
  const zero=rows.filter(u=>!u.v.threat)
  const group=u=>u.v.escort<=1?'thin':'covered'
  return {overall:rates(rows),caps:split(rows,u=>u.cap,rates),noWarning:split(zero,group,rates),
    noWarningByCap:split(zero,u=>u.cap,b=>split(b,group,rates)),
    pairedRetrospective:split(rows,u=>(u.firstThin?'thin':'covered')+'-'+group(u),rates)}
}
function summary(a){
  return {...score(a),events:Object.fromEntries(['attack','hit','fire','exit','order','ward','charge','march','wind']
    .map(k=>[k,events(a,k)])),before:pair(s=>before(a,s)),
    positions:Object.fromEntries(['entry','end'].map(p=>[p,[4,5,6,7,8].map(r=>snapshots(a,r,p))])),
    hitDetails:{agrees:count(a,t=>t.hit.agrees),priorRound:count(a,t=>t.hit.priorRound),
      priorCounter:count(a,t=>t.hit.counter)},
    warnings:pair(s=>warnings(a.flatMap(t=>opportunities(t,s)))),launchMinusOne:earlyClock(a),
    combos:pair(s=>{
      const q=a.filter(t=>t.combo.s===s)
      const zero=q.filter(t=>t.seats[1-s].entry[t.combo.r-(1-s)]?.threat===0)
      return {all:strikes(q),zero:strikes(zero),zeroIDs:zero.map(t=>t.i)}
    })}
}
export function report(data,read=traces()){
  const full=data.map(t=>{
    const {trace,config}=read(t)
    return {...t,config,combo:combo(t,trace),hit:hits(t,trace)}
  })
  const out=split(full,t=>t.cohort,summary)
  eq([out.Ferry.maps,out.Shoal.maps,new Set(full.map(t=>t.i)).size],[84,22,106])
  return out
}
if(import.meta.main){
  eq(process.argv.slice(2),[])
  console.log(JSON.stringify(report(collect()),null,2))
}
