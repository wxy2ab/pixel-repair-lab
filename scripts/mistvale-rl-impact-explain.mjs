// Offline SEARCH audit only. Replay fixed actions, then restore subsets of
// the hidden state on disposable views. No policy consumes these inputs.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {version,environment} from './mistvale-evolution-jobs.mjs'
import {source,control} from './mistvale-evolution-inlet-lance-control.mjs'
import {runtime,release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {root as input,outcome} from './mistvale-rl-impact-data.mjs'
import {root as truth} from './mistvale-rl-impact-labels.mjs'

const eq=assert.deepEqual
const keys=['dealt','taken','kill','loss']
const fields=['capital','heritage','units']
const names=['public','capital','heritage','capital+heritage','units','capital+units','heritage+units','allThree','withoutMapMask','publicHeritage']
const difference=(a,b)=>keys.some(k=>Math.abs(a[k]-b[k])>1e-10)
const project=odds=>Object.fromEntries(keys.map(k=>[k,odds[k]]))
const find=(s,id)=>s.units.find(u=>u.id===id)
function cities(M,actual,view,side){
  const spawn=M.mapOf(actual).spawns.find(u=>u.type==='leader'&&u.side===side)
  const known=!!(!actual.fog||M.explored(actual,spawn))
  for(const key of ['capitals','heritage']){
    eq(view.eco[key]?.[side]??null,known?actual.eco[key]?.[side]??null:null)
  }
  const own=view.eco.capitals?.[0]?.level??1
  const visible=known?(view.eco.capitals?.[side]?.level??1):null
  const level=actual.eco.capitals?.[side]?.level??1
  eq(own,actual.eco.capitals?.[0]?.level??1)
  return {known,visible,own,level}
}

function preview(M,s,a){
  const u=find(s,a.id),t=find(s,a.target),duel=M.preview(s,a.id,a.target,a.attack)
  assert.ok(duel)
  const odds=project(M.exchangeOdds(u,t,duel))
  assert.ok(keys.every(k=>Number.isFinite(odds[k])))
  return {u,t,duel,odds}
}

// Test only the information already present in the protected snapshot.
// townRace() looks at the first army entry, even for a known heritage.
// Supply a synthetic representative for this disposable projection only.
function publicHeritage(M,s,a,q){
  const side=q.t.side,type=s.eco.heritage?.[side]?.type
  if(!type||M.heritagePlan(s,side).type===type)return q.odds
  const race=['dawnBastion','duskCrypt','groveOak','forgeVault','tideReef','skySpire'].indexOf(type)
  assert.ok(race>=0)
  const representative=M.rosterFor(race).find(type=>M.clanOf({type,side})===race)
  assert.ok(representative)
  const base=M.mapOf(s),armies=base.armies.slice()
  armies[side]=[representative]
  const clone=Object.create(s),layout={...base,armies},prior=M.scenarioMap
  try{
    M.scenarioMap=v=>v===clone?layout:prior(v)
    eq(M.heritagePlan(clone,side).type,type)
    return preview(M,clone,a).odds
  }finally{M.scenarioMap=prior}
}

// Outside mask.wrap only, after the archived public prediction was checked.
// Keep the original state, view and actor untouched.
function restore(s,actual,mask){
  const eco=Object.create(s.eco,{
    capitals:{value:(mask&1?actual:s).eco.capitals},
    heritage:{value:(mask&2?actual:s).eco.heritage}
  })
  return Object.create(s,{eco:{value:eco},units:{value:(mask&4?actual:s).units}})
}

function detail(M,s,{u,t,duel,odds}){
  function person(v){
    const side=v.side
    return {id:v.id,type:v.type,side,hp:v.hp,capital:s.eco.capitals?.[side]??null,
      heritage:s.eco.heritage?.[side]??null,heritagePlan:M.heritagePlan(s,side).type,
      cityBonus:M.cityBonus(s,side),discipline:M.townCombat(s,v),
      crown:M.relicBonus(s,v),effects:M.skillEffects(s,v).list.map(x=>[x.stat,x.power])}
  }
  function weapon(w){
    if(!w)return null
    const {damage,base,chance,strikes,resistance,multiplier,crit,precision,tactics}=w
    return {damage,base,chance,strikes,resistance,multiplier,crit,precision,
      tactics:tactics.map(t=>[t.label.en,t.percent,t.stat??'damage'])}
  }
  return {attacker:person(u),target:person(t),attack:weapon(duel.attacker),
    counter:weapon(duel.defender),first:duel.first?.en??'attacker',odds}
}

function verifyBatch(j){
  const plan=get(input,'plan'),labels=get(truth,'plan')
  eq([plan.split,plan.engine,plan.release,labels.split,labels.input,labels.offlineOnly],
    ['search',environment(),release,'search',digest(plan),true])
  let parent=digest(plan),prev=digest(labels),batch,target
  for(let n=0;n<=j;n++){
    batch=get(input,'case-'+n)
    target=get(truth,'case-'+n)
    eq([batch.j,batch.chain,target.j,target.prev],[n,parent,n,prev])
    parent=digest(batch)
    eq([target.parent,target.labels.length],[parent,batch.rows.length])
    prev=digest(target)
  }
  return {batch,target,parent,prev}
}

function summarize(rows){
  const stats={}
  for(const [n,name] of names.entries()){
    const r=stats[name]={different:0,abs:{},max:{}}
    for(const k of keys){
      r.abs[k]=0
      r.max[k]=0
    }
    for(const {forecast,label} of rows){
      if(difference(forecast[n],label))r.different++
      for(const k of keys){
        const d=Math.abs(forecast[n][k]-label[k])
        r.abs[k]+=d
        r.max[k]=Math.max(r.max[k],d)
      }
    }
    for(const k of keys)r.abs[k]/=rows.length
  }
  const dependency={},without={}
  for(const {forecast,label} of rows){
    if(!difference(forecast[0],label))continue
    // Leave one factor out of a fully restored board. Thresholds can
    // couple effects, so isolated counts should not be summed.
    const active=fields.filter((k,n)=>difference(forecast[7^(1<<n)],forecast[7]))
    if(difference(forecast[0],forecast[8]))active.push('map')
    const key=active.join('+')||'interactionOrResidual'
    dependency[key]=(dependency[key]??0)+1
    for(const k of active)without[k]=(without[k]??0)+1
  }
  return {n:rows.length,dependency,without,stats}
}

export function explain({M,mask},j){
  assert.ok(j===14||j===17)
  const {batch,target,parent,prev}=verifyBatch(j)
  const src=source(j),{m}=src,{data}=control(src)
  eq([src.stamp,m.terrain,m.i,m.players,data.hash,traceHash(data.trace),data.repairs],
    [batch.source,batch.terrain,468000+j,4,batch.trace,batch.trace,[]])
  const g=open(m.config),rows=[]
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles)],[data.combat,m.terrain])
    let last,orphan
    for(const [i,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round,g.s.phase],[k,r,'playing'])
      const tick=4*r+k
      if(last!==tick){orphan=false;last=tick}
      if(!orphan&&!g.s.units.some(u=>!u.side&&u.type==='leader'&&u.hp>0)){
        g.remnantTurns[k]++
        orphan=true
      }
      const t=batch.rows[rows.length]
      if(t?.i!==i){assert.ok(g.act(a));continue}
      const label=target.labels[rows.length]
      eq([t.a,t.tick,t.k,t.r,label.i,orphan],[a,tick,k,r,i,false])
      const v=g.view()
      v.config.seed=0
      const p=mask.wrap(view=>({next(){
        const s=M.v4Visible(view),q=preview(M,s,a)
        eq(q.odds,project(t.x))
        return {s,exposure:detail(M,s,q),corrected:publicHeritage(M,s,a,q)}
      }}))(v).next(v)
      const actual=g.s,q=preview(M,actual,a)
      eq(q.odds,project(label))
      eq([q.u.hp,q.t.hp],t.context.slice(8,10))
      const city=cities(M,actual,p.s,q.t.side)
      const forecast=names.map((_,n)=>n===0?p.exposure.odds:n===9?p.corrected:preview(M,restore(p.s,actual,n),a).odds)
      const row={i,k,r,a,...city,forecast,label:q.odds}
      if(difference(forecast[8],p.exposure.odds)){
        const raw=preview(M,p.s,a)
        eq(raw.odds,forecast[8])
        row.unmasked=detail(M,p.s,raw)
      }
      if(difference(forecast[0],q.odds)||difference(forecast[7],q.odds)){
        row.public=p.exposure
        row.full=detail(M,actual,q)
      }
      // The actual exchange must still reproduce the sealed trajectory.
      eq(outcome(g.act(a),a),t.y)
      rows.push(row)
    }
    eq([g.result(),rows.length],[data.result,batch.rows.length])
    const summary=summarize(rows)
    return {j,source:src.stamp,trace:data.hash,parent,prev,summary,rows}
  }finally{g.dispose()}
}

if(import.meta.main){
  const rt=runtime()
  try{
    const maps=[14,17].map(j=>explain(rt,j))
    const report={split:'search',offlineOnly:true,engine:environment(),release,
      revision:version(['mistvale-rl-impact-explain.mjs']),fields,names,
      protocol:'Native archived exchanges only. Public is the observed forecast. publicHeritage repairs the already visible heritage type on a masked copy. Other interventions use the unmasked map with hidden factors restored as indicated. abs is mean absolute error.',
      maps,summary:summarize(maps.flatMap(m=>m.rows))}
    const stamp=digest(report)
    if(process.argv.includes('--save')){
      const path=join(home,'../rl','impact-explain-'+stamp)
      save(path,'report',report)
      console.log(path)
    }
    console.log(JSON.stringify({stamp,maps:maps.map(({j,summary})=>[j,summary.n,summary.dependency]),summary:report.summary}))
  }finally{rt.close()}
}
