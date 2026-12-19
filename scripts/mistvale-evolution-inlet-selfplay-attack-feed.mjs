// SEARCH only. Freeze six whole maps before exposing any outcomes.
// Each distinct replacement is one label. The ensuing turn is replanned,
// so the label evaluates the intervention and its continuation together.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join,basename} from 'node:path'
import {setPriority,constants} from 'node:os'
import {setTimeout as wait} from 'node:timers/promises'
import {version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {root as active,available} from './mistvale-evolution-inlet-watchtower-active.mjs'
import {root as scan,reference} from './mistvale-evolution-inlet-watchtower-scan.mjs'
import {root as raw,setup,verifyPrefix} from './mistvale-evolution-inlet-watchtower-trial.mjs'
import {styles,action,decide} from './mistvale-evolution-inlet-watchtower-policy.mjs'
import {samples,fit,decisions,report} from './mistvale-evolution-inlet-watchtower-fit.mjs'
import {checked} from './mistvale-evolution-inlet-watchtower-ledger-core.mjs'

const revision=version(['mistvale-evolution-inlet-selfplay-attack-feed.mjs',
  'mistvale-evolution-inlet-watchtower-ledger-core.mjs','mistvale-evolution-inlet-watchtower-active.mjs'])
export const root=join(home,'selfplay-attack-feed',revision)
const eq=assert.deepEqual,has=(d,k)=>existsSync(join(d,k+'.json'))
const id=t=>t.i+'/'+t.seat
const pages=36
const valid=b=>assert.ok(Number.isSafeInteger(b)&&b>=0&&b<pages)
const header=()=>{
  const p=get(active,'plan')
  eq([p.revision,p.split,p.pages],[basename(active),'search',pages])
  return {revision,split:p.split,pages,source:digest(p),active:p.revision,trial:p.source,
    protocol:'First eligible controlled attack. Replace one command, replan the remainder of this turn and return to the original policy. Full terminal outcomes, no equal command cap.',
    weighting:'Per seat 3/players, divided among unique alternatives for labels or all unordered pairs for pairs.'}
}

// A tie may mean two defeats or a trade-off between speed and losses.
// Preserve both raw outcomes so a learner can pick another utility.
export const preference=(b,y)=>+improves(b,y)-Number(improves(y,b))
export function canonical(t){
  const {first,from,results,links,remnant}=t
  if(remnant)eq(first,null)
  const seen=new Map(),routes={}
  for(const k of styles){
    const index=first?.picks[k]??-1
    assert.ok(Number.isSafeInteger(index)&&index>=-1)
    let origin='shoal'
    if(index>=0){
      const a=action(first,k)
      assert.ok(a&&index!==first.index)
      const tag=digest(a)
      origin=seen.get(tag)??k
      seen.set(tag,origin)
    }
    routes[k]=origin
    eq([links[k],results[k]],[links[origin],results[origin]])
  }
  eq(from,routes)
  eq(Object.keys(results).sort(),['shoal',...styles].sort())
  eq(Object.keys(links).sort(),Object.keys(results).sort())
  return [...seen.values()]
}
export function examples(c,t){
  const {i,seat,players,results,from}=t
  const keys=canonical(t),b=results.shoal
  eq(c.sides,players)
  const basis=samples(c,t)
  eq(keys.length,basis.length)
  const labels=keys.map((k,n)=>{
    const y=results[k],aliases=styles.filter(s=>from[s]===k)
    return {i,seat,k,aliases,...basis[n],preference:preference(b,y),b,y}
  })
  const choices=['shoal',...keys],pairs=[]
  const count=choices.length*(choices.length-1)/2
  for(const [j,left] of choices.entries())for(const right of choices.slice(j+1)){
    const a=results[left],b=results[right]
    pairs.push({i,seat,left,right,w:3/players/count,delta:+b.win-Number(a.win),preference:preference(a,b)})
  }
  return {labels,pairs}
}
export function complete(maps,rows){
  eq([maps.length,new Set(maps.map(m=>m.i)).size,new Set(maps.map(m=>m.terrain)).size,rows.length],[6,6,6,18])
  const seats=[]
  for(const m of maps){
    eq(m.seats,Array.from({length:m.players},(_,s)=>s))
    for(const s of m.seats)seats.push(m.i+'/'+s)
  }
  eq(rows.map(id).sort(),seats.sort())
}
function control(M,mask,m,data,t){
  if(!t.first)return false
  const g=open(m.config)
  try{
    g.s.rng=g.s.rng>>>0
    eq([g.s.rng,digest(M.mapOf(g.view()).tiles)],[data.combat,m.terrain])
    if(!available(g,data,t))return true
    // Recompute only from the acting seat's current masked view.
    const v=g.view(),{offset,...event}=t.first
    v.config.seed=0
    eq([v.side,v.seat,v.round],[0,t.seat,event.round])
    const q=mask.wrap(s=>({next:()=>decide(M,s,event.prior)}))(v).next(v)
    eq(q,event)
    return false
  }finally{g.dispose()}
}
function extract(M,mask,{key,p},m,t,s){
  const {i,seat,arm,first,links,results,empty,players,remnant,from}=t
  const q=p.plan.rows.find(r=>id(r)===id(t))
  const parent=reference(p,m,q)
  eq([t.key,i,players,empty,arm,links.shoal,results.shoal],[key,m.i,m.players,q.empty,parent.arm,parent.link,parent.y])
  eq([s.i,s.seat,s.arm,s.empty,s.y,s.link],[i,seat,arm,empty,results.shoal,links.shoal])
  const origin=verified(join(p.src,String(i)),q.folder,m,arm==='base'?null:seat,arm)
  const data=checked(m,seat,origin,links.shoal,results.shoal)
  eq(remnant,control(M,mask,m,data,s))
  eq(first,remnant?null:s.first)
  const name='seat-'+i+'-'+seat
  eq(get(active,name),t)
  if(!remnant){
    const {routes,remnant:ignored,...actual}=t
    eq(get(raw,name),actual)
  }
  const prefix=first?digest(data.trace.slice(0,first.offset)):null
  for(const k of canonical(t)){
    const item=verified(raw,key,m,seat,k),a=action(first,k)
    const other=checked(m,seat,item,links[k],results[k])
    verifyPrefix(data,other,seat,first,a)
    const {offset,...event}=first
    const hits=item.one.orders[seat].filter(e=>e.stage==='command/watchtower')
    eq(hits.map(e=>[e.offset,e.why,e.action,e.event]),[[offset,k,a,event]])
  }
  return {i,seat,terrain:m.terrain,players,arm,empty,remnant,first,prefix,from,results,links}
}
function totals(rows,labels,pairs){
  return {seats:rows.length,remnant:rows.filter(t=>t.remnant).length,decisions:rows.filter(t=>t.first).length,
    alternatives:labels.length,pairs:pairs.length,rescued:labels.filter(t=>t.delta>0).length,
    lost:labels.filter(t=>t.delta<0).length,bothWon:labels.filter(t=>t.b.win&&t.y.win).length,
    bothLost:labels.filter(t=>!t.b.win&&!t.y.win).length,refined:labels.filter(t=>t.won&&t.better).length}
}

function page(M,mask,spec,b,history,previous,chain,plan){
  const input=get(active,'closed-'+b),batch=get(active,'rows-'+b),ticket=get(active,'ticket-'+b)
  eq([input.rows,input.ticket,input.chain],[digest(batch),digest(ticket),b?digest(get(active,'closed-'+(b-1))):plan.source])
  const model=fit(history)
  eq(input.ticket,digest({b,chain:input.chain,model,past:digest(history)}))
  const maps=spec.plan.maps.slice(6*b,6*b+6),source=new Map()
  complete(maps,batch)
  for(const [n,m] of maps.entries()){
    const r=get(scan,'map-'+(6*b+n))
    eq([r.key,r.batch.map(id)],[spec.plan.source,m.seats.map(s=>m.i+'/'+s)])
    for(const t of r.batch)source.set(id(t),t)
  }
  const rows=[],labels=[],pairs=[],basis=[]
  for(const t of batch){
    const m=maps.find(m=>m.i===t.i),s=source.get(id(t))
    const row=extract(M,mask,spec,m,t,s)
    eq(t.routes,{shoal:'shoal',trade:'trade',protect:'protect',...decisions(model,m.config,t.first,t.results.shoal.win)})
    const ex=examples(m.config,row)
    basis.push(...samples(m.config,t))
    rows.push(row);labels.push(...ex.labels);pairs.push(...ex.pairs)
  }
  previous.push(...batch)
  eq([input.labels,input.remnant,input.all],[digest(basis),previous.filter(t=>t.remnant).length,report(previous)])
  history.push(...basis)
  const receipt={b,chain,input:digest(input),rows:digest(rows),labels:digest(labels),pairs:digest(pairs),
    maps:maps.map(m=>m.i),stats:totals(rows,labels,pairs)}
  return {b,rows,labels,pairs,receipt}
}

// Readers never touch a page without both seals. Verify the linked source
// and feed receipts, but leave full native prefix validation to --verify.
export function read(b){
  valid(b)
  const plan=header()
  eq(get(root,'plan'),plan)
  let chain=digest(plan),input=plan.source,receipt
  for(let j=0;j<=b;j++){
    receipt=get(root,'closed-'+j)
    const seal=get(active,'closed-'+j)
    eq([receipt.b,receipt.chain,receipt.input,seal.chain],[j,chain,digest(seal),input])
    chain=digest(receipt);input=receipt.input
  }
  const rows=get(root,'rows-'+b),labels=get(root,'labels-'+b),pairs=get(root,'pairs-'+b)
  eq([receipt.rows,receipt.labels,receipt.pairs,receipt.stats],
    [digest(rows),digest(labels),digest(pairs),totals(rows,labels,pairs)])
  return {b,rows,labels,pairs,receipt}
}
export async function run(mode='run',n){
  assert.ok(['run','follow','verify'].includes(mode))
  if(n!==undefined)valid(n-1)
  const verify=mode==='verify',unlock=verify?()=>{}:lock(root)
  let undo,mask
  try{
    const plan=header(),spec=setup()
    eq([spec.key,spec.plan.split,get(raw,'plan')],[plan.trial,'search',spec.plan])
    save(root,'plan',plan,verify)
    const M=native(),history=[],previous=[],summaries=[]
    undo=installKnownForts(M);mask=protectedView(M)
    const stop=()=>!verify&&existsSync(join(root,'STOP'))
    let chain=digest(plan)
    console.log(root)
    for(let b=0;b<(n??pages);b++){
      if(stop()||verify&&n===undefined&&!has(root,'closed-'+b))break
      while(!has(active,'closed-'+b)){
        assert.ok(!verify,'Missing sealed Active page '+b)
        if(mode!=='follow'||stop())return summaries
        await wait(15000)
      }
      if(stop())break
      const out=page(M,mask,spec,b,history,previous,chain,plan)
      for(const k of ['rows','labels','pairs'])save(root,k+'-'+b,out[k],verify)
      save(root,'closed-'+b,out.receipt,verify)
      const {receipt}=read(b)
      chain=digest(receipt)
      summaries.push(receipt.stats)
      console.log(b,chain,JSON.stringify(receipt.stats))
    }
    if(verify)assert.ok(summaries.length,'No sealed feed pages')
    if(summaries.length===pages)save(root,'summary',{chain,summaries},verify)
    return summaries
  }finally{mask?.close();undo?.();unlock()}
}
if(import.meta.main){
  setPriority(0,constants.priority.PRIORITY_LOW)
  await run(process.argv[2]?.slice(2),process.argv[3]===undefined?undefined:Number(process.argv[3]))
}
