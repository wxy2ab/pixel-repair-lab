// How well did the frozen prediction work at the actual commitment?
// This is different from stability when the player's deployment changed.
// Diagnostic only. Neither the future attacks nor the labels reach a driver.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {home,sequence,data} from './mistvale-evolution-tempo-data.mjs'
import {out} from './mistvale-evolution-beacon-forecast.mjs'
import {forecast} from './mistvale-evolution-tempo-signals.mjs'
import {root,snapshot} from './mistvale-evolution-tempo-cycle.mjs'
import {audit} from './mistvale-evolution-tempo-audit.mjs'
import {start,search} from './mistvale-evolution-tempo-search.mjs'
const source='fa3a622a0a450a85ff0d272b50dba191372fe05db5cdfa9a8d7ef0a9c087d528'
const revision=version([import.meta.url,...['tempo-direction','tempo-cycle','tempo-search','tempo-signals','tempo-audit',
  'beacon-forecast','sentry-area-shared'].map(t=>'mistvale-evolution-'+t+'.mjs')])
const lookup=(p,n)=>read(join(p,n+'.json'))
const labels=['press','elsewhere','probe','quiet']
function samples(index,rows){
  const folder=join(home,'..','tempo-direction',source,String(index))
  const seal=lookup(folder,'seal'),events=lookup(folder,'rows')
  assert.deepEqual([seal.revision,seal.index,seal.hash],[source,index,digest(events)])
  let selection
  if(index===14){
    const a=lookup(join(home,'..','sentry-area/9225e6aed2f354167a6833016d83c72f3a784de5e416825a1a877d33d8726099/shared/7242641d8cd9daba5817628134f2f62af8f3887a0082b94f11226593c6fa6434'),'events')
    assert.equal(digest(a.rows),a.hash)
    assert.equal(a.summary,seal.seal)
    selection=a.rows
  }else{
    const dir=join(out,String(index)),r=lookup(dir,'summary')
    selection=lookup(dir,'rows')
    assert.equal(digest(r),seal.seal)
    assert.equal(digest(selection),r.hash)
  }
  assert.equal(selection.length,events.length)
  return events.map((t,j)=>{
    const {i,seat,terrain,players}=t,entry=selection[j]
    assert.deepEqual([i,seat,terrain,t.decision.round],[entry.i,entry.seat,entry.terrain,entry.round])
    const id=i+'/'+seat,{request:s,results}=rows.find(q=>q.request.id===id)
    assert.deepEqual([s.base.hash,results.muster.hash],t.source)
    const {round,press,probe,elsewhere}=s.deploy
    assert.equal(round,entry.round)
    const p={press,probe,elsewhere,quiet:1-press-probe-elsewhere}
    for(const k of labels)assert.ok(p[k]>=-1e-6&&p[k]<=1)
    const g=t.groups.find(x=>x.actor===entry.actor)
    assert.ok(g&&labels.includes(g.a.label)&&labels.includes(g.b.label))
    return {index,id,terrain,players,p,actor:g.actor,a:g.a.label,b:g.b.label,
      base:s.base.win,muster:results.muster.win}
  })
}
const top=p=>labels.reduce((a,b)=>p[a]>=p[b]?a:b)
export function auc(rows){
  const yes=rows.filter(t=>t.hit),no=rows.filter(t=>!t.hit)
  if(!yes.length||!no.length)return null
  let correct=0
  for(const a of yes)for(const b of no)correct+=a.p===b.p?.5:Number(a.p>b.p)
  return correct/(yes.length*no.length)
}
export function measure(rows,reference,line){
  const ref=Object.fromEntries([2,3,4].map(n=>{
    const same=reference.filter(t=>t.players===n)
    return [n,Object.fromEntries(labels.map(k=>[k,(same.filter(t=>t[line]===k).length+1)/(same.length+4)]))]
  }))
  const metrics=get=>{
    const a=rows.map(t=>({truth:t[line],hit:t[line]==='press',p:get(t).press,vote:top(get(t))}))
    const sum=f=>a.reduce((n,t)=>n+f(t),0)
    return {correct:sum(t=>+(t.vote===t.truth)),predicted:sum(t=>t.p),expected:sum(t=>+t.hit),
      brier:sum(t=>(t.p-Number(t.hit))**2)/a.length,auc:auc(a)}
  }
  return {n:rows.length,reference:metrics(t=>ref[t.players]),public:metrics(t=>t.p)}
}
// Delete the coarse direction features while keeping public unit roles,
// terrain, same training records, cost model and all other factors fixed.
export function ablate(model){
  const m=structuredClone(model)
  for(const t of [m.tables['muster/0'],m.tables['muster/1'],...Object.values(m.policy.muster)])
    for(const k of Object.keys(t))if(/^(intent|formation|other)\//.test(k))delete t[k]
  return m
}
async function evaluate(n,rows,model){
  const starts=start(rows),labels=new Map(rows.map(t=>[t.request.id,t.results]))
  let base=0,wins=0,changed=0
  const scores=[]
  for(const {request:s,results} of rows){
    const use=s.deploy&&forecast(model.policy,'muster',s.deploy).gain>0
    changed+=Number(!!use)
    base+=+s.base.win
    wins+=+(use?results.muster:s.base).win
  }
  for(const budget of [10000,25000,50000]){
    const run=await search(starts,model,'tempo',budget,false,(id,arm,left)=>{
      const result=labels.get(id)[arm]
      return result.actions<=left?{result,actions:result.actions}:{actions:left}
    })
    scores.push({...audit(rows,starts,run),order:run.log.map(t=>[t.id,t.arm])})
  }
  return {n,base,wins,changed,scores}
}
export async function run(verify=false){
  const all=[],entries=[],links=[]
  for(const index of [10,11,13,14]){
    const n=sequence.indexOf(index),{rows,hash}=data(n)
    const group=samples(index,rows)
    links.push(hash)
    if(index<=11){all.push(...group);continue}
    const before=n===5?lookup(root,'initial').models.tempo:snapshot(n-1).next.tempo
    const full=await evaluate(n,rows,before),limited=await evaluate(n,rows,ablate(before))
    const sealed=snapshot(n).summary
    assert.equal(full.wins,sealed.policy.tempo.deployment.wins)
    for(const {order,...r} of full.scores)assert.deepEqual(r,sealed.scores.find(t=>
      t.mode==='tempo'&&!t.refine&&t.budget===r.budget))
    const ref=all.filter(t=>t.index===10||t.index===11)
    entries.push({index,a:measure(group,ref,'a'),b:measure(group,ref,'b'),full,limited})
    all.push(...group)
  }
  const plan={revision,source,links,baseline:[10,11],test:[13,14]}
  const dir=join(home,'pressure',digest(plan))
  for(const [k,v] of Object.entries({plan,rows:all,summary:{hash:digest(all),entries}}))write(dir,k,v,verify)
  console.log(dir)
  for(const {index,a,b,full,limited} of entries)console.log(JSON.stringify({index,a,b,
    compare:[full,limited].map(t=>[t.changed,t.wins,...t.scores.map(r=>[r.maps,r.improved])])}))
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'}}})
  await run(v.verify)
}
