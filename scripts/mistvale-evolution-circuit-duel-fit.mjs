// Freeze using only four complete paired search blocks. The two following
// blocks are excluded from every fit and decision about the rule family.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {root,version} from './mistvale-evolution-jobs.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {setup,ledger} from './mistvale-evolution-council-response.mjs'
import {consult} from './mistvale-evolution-council-policy.mjs'
import {location} from './mistvale-evolution-council-cycle.mjs'
import {select} from './mistvale-evolution-council-fit.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'

export const home=join(root,'training/mistvale/evolution/circuit-duel')
const revision=version([import.meta.url,...['council-policy','council-games','council-response','council-fit',
  'council-cycle','routing-games'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const fitBlocks=[4,5,6,7],holdBlocks=[8,9]
const count=(rows,f)=>rows.filter(f).length
const sum=(rows,f)=>rows.reduce((s,t)=>s+Number(f(t)),0)
const fields=['contact','city','eliminate','fog','visible','strict','choke','cover','ground','spread',
  'lines','support','shield','reach','heal','cooperation','lead','movement','advance','pressure']
export const policies={
  shared:{adopt:false,alert:false},staged:{adopt:true,alert:false},response:{adopt:true,alert:true},
  deploy:{adopt:{trees:[['contact',.5,1,-1]],cut:0},alert:false}
}
// Only the first decision is available for changing the initial driver.
// The response arm may additionally accept the later alert. No preselection
// of a player by map/seat, future intervention result or completed game length.
export function pick(model,first){
  if(!first||first.players!==2||!consult(model.adopt,first))return 'shared'
  return model.alert?'response':'staged'
}
export function groups(rows){
  const ids=new Set(),out=[]
  for(const [terrain,a] of Map.groupBy(rows,t=>t.terrain)){
    assert.equal(a.length,2,'Incomplete or duplicated duel')
    assert.deepEqual(a.map(t=>t.seat).sort(),[0,1])
    const {index,i}=a[0]
    assert.ok(!ids.has(i)&&a.every(t=>t.index===index&&t.i===i&&t.players===2),'Map split between batches')
    ids.add(i)
    out.push({terrain,index,i,rows:a})
  }
  return out
}
export function split(rows,index){
  groups(rows)
  const past=rows.filter(t=>t.index!==index),test=rows.filter(t=>t.index===index)
  assert.ok(past.length&&test.length)
  return {past,test}
}
export function source(indices){
  assert.ok([fitBlocks,[8],[9]].some(idx=>digest(idx)===digest(indices)))
  const db=setup(indices),book=ledger(db),response=read(join(db.dir,'rows.json'))
  assert.equal(book.summary.hash,digest(response))
  const base=new Map(),links=[]
  for(const k of indices){
    const {book:b}=readPanel('search',k)
    links.push(b.hash)
    for(const t of b.rows)base.set(t.i+'/'+t.seat,t)
  }
  const out=book.rows.flatMap((t,j)=>{
    if(t.players!==2)return []
    const {terrain,index,i,seat,players,stage,round,rule,results,decisions}=t
    const b=base.get(i+'/'+seat),r=response[j]
    assert.deepEqual([b.terrain,b.shared.hash,b.link,r.i,r.seat,r.parent],
      [terrain,results.shared.hash,t.base,i,seat,t.link])
    if(!decisions[0])assert.equal(results.staged.hash,results.shared.hash)
    if(!decisions[1])assert.equal(results.staged.hash,results.response.hash)
    if(decisions[0]){
      assert.equal(decisions[0].kind,'adopt')
      assert.equal(decisions[0].fields.players,2)
      assert.equal(decisions[0].fields.contact,Number(stage!=='deploy'))
      assert.ok(fields.every(k=>Number.isFinite(decisions[0].fields[k])))
    }
    return [{terrain,index,i,seat,players,stage,round,rule,mode:b.mode,link:r.link,
      fields:decisions[0]?.fields??null,results:{base:b.base,...results}}]
  })
  assert.equal(groups(out).length,indices.length*12)
  return {db,book,rows:out,receipt:{indices,key:db.key,links,hash:digest(book.summary),subset:digest(out)}}
}
export function choose(rows,models){
  return rows.map(({terrain,index,i,players,seat,fields,results})=>{
    const picks=Object.fromEntries(Object.entries(models).map(([name,m])=>[name,pick(m,fields)]))
    const wins={base:+results.base.win,oracle:+Object.values(results).slice(1).some(t=>t.win),
      oraclePlusBase:+Object.values(results).some(t=>t.win)}
    for(const [k,v]of Object.entries(picks))wins[k]=+results[v].win
    return {terrain,index,i,players,seat,picks,wins}
  })
}
// Keep both seats together, including in the sign test. Equal-map
// differences are ties even when the policy switches the winning side.
function signTest(a,b){
  const n=a+b
  if(!n)return 1
  let c=1,s=1
  for(let k=1;k<=Math.min(a,b);k++){c*= (n+1-k)/k;s+=c}
  return Math.min(1,2*s/2**n)
}
export function metrics(rows,key,base='shared'){
  const maps=groups(rows)
  const delta=({wins})=>wins[key]-wins[base]
  const nets=maps.map(t=>sum(t.rows,delta))
  const better=count(nets,t=>t>0),worse=count(nets,t=>t<0)
  const wins=sum(rows,t=>t.wins[key]),old=sum(rows,t=>t.wins[base])
  const changes=count(rows,t=>t.picks[key]&&t.picks[key]!=='shared')
  return {seats:rows.length,maps:maps.length,wins,old,net:wins-old,changes,
    gained:count(rows,t=>delta(t)>0),lost:count(rows,t=>delta(t)<0),
    better,worse,ties:nets.length-better-worse,signP:signTest(better,worse),
    swept:count(maps,t=>t.rows.every(r=>r.wins[key])),
    winless:count(maps,t=>t.rows.every(r=>!r.wins[key]))}
}
function stats(rows){
  const compare=items=>Object.fromEntries(Object.keys(items[0].wins).map(k=>[k,metrics(items,k)]))
  return {all:compare(rows),perBlock:Object.fromEntries([...Map.groupBy(rows,t=>t.index)].map(([k,a])=>[k,compare(a)]))}
}
// A single public threshold. Each side must represent at least 12
// different training maps. Safety objective charges a lost win twice.
export function fit(rows,penalty=1){
  groups(rows)
  const active=rows.filter(t=>t.fields)
  const value=t=>t.results.staged.win===t.results.shared.win?0:t.results.staged.win?1:-penalty
  const starting=sum(active,value)
  let best={score:Math.max(0,starting),model:starting>0?policies.staged:policies.shared}
  for(const k of fields){
    const levels=[...new Set(active.map(t=>t.fields[k]))].sort((a,b)=>a-b)
    const thresholds=levels.length===2?[(levels[0]+levels[1])/2]:
      [0,...[.25,.5,.75].map(v=>levels[Math.floor(v*levels.length)])]
    for(const cut of new Set(thresholds)){
      if(!Number.isFinite(cut))continue
      const left=active.filter(t=>t.fields[k]<=cut),right=active.filter(t=>t.fields[k]>cut)
      if([left,right].some(a=>new Set(a.map(t=>t.terrain)).size<12))continue
      const l=sum(left,value),r=sum(right,value),score=Math.max(l,r)
      if(score<=best.score)continue
      best={score,model:{adopt:{trees:[[k,cut,l>r?1:-1,l>r?-1:1]],cut:0},alert:false}}
    }
  }
  return best.model
}
export function models(rows){
  return {...policies,threshold:fit(rows),conservative:fit(rows,2)}
}
export function train(rows){
  assert.deepEqual([...new Set(rows.map(t=>t.index))],fitBlocks)
  const folds=fitBlocks.map(k=>{
    const {past,test}=split(rows,k)
    const model=models(past)
    return {k,model,records:choose(test,model)}
  })
  const records=folds.flatMap(t=>t.records),summary=stats(records),results=summary.all
  // First compare the two fixed noninterrupting rules. Require a three-win
  // out-of-fold gain over this reference to pay for a fitted threshold.
  const leader=['shared','staged','deploy'].sort((a,b)=>results[b].wins-results[a].wins||
    results[a].lost-results[b].lost)[0]
  const learned=['threshold','conservative'].sort((a,b)=>results[b].wins-results[a].wins||
    results[a].lost-results[b].lost)[0]
  const winner=results[learned].wins>=results[leader].wins+3?learned:leader
  const candidates=models(rows)
  return {folds,summary,winner,candidates}
}
function compareCycle(index,records,book,db){
  const dir=join(location,String(index)),load=k=>read(join(dir,k+'.json'))
  const {key,...summary}=load('summary'),prior=load('frozen'),plan=load('plan')
  const logged=load('decisions')
  assert.equal(key,digest(summary))
  assert.equal(summary.predictions,digest(logged))
  assert.equal(plan.test,db.key)
  assert.equal(summary.plan,digest(plan))
  assert.equal(plan.candidate,digest(prior))
  assert.equal(summary.outcomes,digest(book.summary))
  const matches=new Map(records.map(t=>[t.i+'/'+t.seat,t]))
  for(const [j,r] of book.rows.entries())if(r.players===2){
    const entry=logged[j]
    const choice=select(prior.policy,r.decisions)
    assert.deepEqual([entry.index,entry.i,entry.seat,entry.picks.previous,entry.wins.previous],
      [index,r.i,r.seat,choice,Number(r.results[choice].win)])
    const target=matches.get(r.i+'/'+r.seat)
    target.picks.cycle=choice
    target.wins.cycle=entry.wins.previous
  }
  return key
}
export function freeze(verify=false){
  const {receipt,rows}=source(fitBlocks)
  const fitted=train(rows)
  const plan={revision,receipt,prior:[0,1,2,3],fitBlocks,holdBlocks,opponent:'v1312',approved:false,
    fields,selection:fitted.winner,training:digest(fitted),candidates:fitted.candidates}
  const key=digest(plan),dir=join(home,key)
  const locked=verify||existsSync(join(dir,'seal.json'))
  write(dir,'plan',plan,locked)
  write(dir,'fit',fitted,locked)
  write(dir,'rows',rows,locked)
  write(dir,'seal',{key},locked)
  return {key,dir,plan,rows,fitted}
}
export function forward(verify=false){
  const {key,dir,plan,rows,fitted}=freeze(true)
  const inputs=holdBlocks.map(k=>source([k]))
  const hold=inputs.flatMap(t=>t.rows)
  assert.equal(groups([...rows,...hold]).length,72)
  const records=choose(hold,{...plan.candidates,selected:plan.candidates[plan.selection]})
  const cycles=inputs.map(({book,db},j)=>compareCycle(holdBlocks[j],records,book,db))
  const summary={key,receipts:inputs.map(t=>t.receipt),cycles,rows:digest(hold),records:digest(records),
    selection:plan.selection,stats:stats(records),vsCycle:metrics(records,'selected','cycle'),
    vsStaged:metrics(records,'selected','staged'),stageVsCycle:metrics(records,'staged','cycle')}
  const locked=verify||existsSync(join(dir,'forward-summary.json'))
  write(dir,'forward-rows',hold,locked)
  write(dir,'forward-records',records,locked)
  write(dir,'forward-summary',summary,locked)
  return {key,dir,plan,rows,fitted,summary,hold,records}
}
if(import.meta.main){
  const {values:v}=parseArgs({options:{verify:{type:'boolean'},forward:{type:'boolean'}}})
  const result=v.forward?forward(!!v.verify):freeze(!!v.verify)
  const {key,plan,fitted,summary}=result
  console.log(JSON.stringify({key,selection:plan.selection,candidates:plan.candidates,
    results:(summary?.stats??fitted.summary).all}))
}
