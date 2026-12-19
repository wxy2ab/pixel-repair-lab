// Train on all available end-of-turn windows with a fixed total weight
// per physical board. Hosts call readRisk(players) once per model load.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {alive,digest,get,home,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {measure} from './mistvale-evolution-inlet-bastion-alert.mjs'
import {solve} from './mistvale-evolution-inlet-bastion-stable.mjs'
import {bank,root as old} from './mistvale-evolution-inlet-corridor-fit.mjs'
import {readLate,root as lateFolder} from './mistvale-evolution-inlet-hex-late.mjs'
import {risk,vector,families} from './mistvale-evolution-inlet-hex-vector.mjs'

const eq=assert.deepEqual
const revision=digest(['hex-risk','hex-vector','hex-late','bastion-stable','bastion-alert','corridor-fit',
  'pivot-train','purse-data'].map(k=>readFileSync(new URL('./mistvale-evolution-inlet-'+k+'.mjs',import.meta.url),'utf8')
    .replaceAll('\r\n','\n')))
export const root=join(home,'../inlet-hex-risk',revision)
const labels=['hurt','killed'],pools=['duel','multi'],splits=['train','cal','test']
const candidates=['frozen',...families,'groupPath','groupSurge']
const protocol={revision,split:'search',usage:'retrospective',
  early:'08e223c2bf2c717a9982a4d66ff89d9cc7884371cdaa86e9c6988f119280db75',
  late:'714ec6a5fe8f74e451b999d66c8a083031ac61f0d9ed434de890308a1d39d385',
  oldTicket:'cd3801fd7d2937457ebde22c7e9d94caa144bcde864ee269c075ef139ae02e66',
  train:[184,200],cal:[201,204],test:[205,210],windows:[[7,14],[15,22]],
  totalWeightPerMap:24,labels,pools,candidates,
  selection:'Separately by label and duel/multi. Minimum calibration mean per-window logLoss (7 decimals). First in list wins ties.',
  threshold:'Per pool and label, calibration score at rank ceil(n/10), descending. Alert on >= including ties.',
  reference:'Frozen 7-14 approach extrapolates using actual rounds. Original cutoffs shown separately as legacy.'}
export function pool(n){
  assert.ok([2,3,4].includes(n))
  return n===2?'duel':'multi'
}
function baseline(){
  const ticket=get(old,'ticket'),heads=get(old,'heads'),plan=get(old,'plan')
  eq([digest(ticket),ticket.heads,ticket.plan,ticket.primary,plan.split,plan.source,plan.train,plan.cal,plan.test],
    [protocol.oldTicket,digest(heads),digest(plan),{hurt:'approach',killed:'approach'},'search',
      protocol.early,protocol.train,protocol.cal,protocol.test])
  return {heads:Object.fromEntries(labels.map(k=>[k,heads[k].approach])),
    cuts:Object.fromEntries(labels.map(k=>[k,ticket.evaluation[k].approach.threshold]))}
}
export function merge(a,b){
  eq(a.length,b.length)
  return a.map((g,j)=>{
    const t=b[j],{i,terrain,players}=g
    eq([i,terrain,players],[t.i,t.terrain,t.players])
    assert.ok(g.points.length)
    const points=[...g.points,...t.points]
    const keys=new Set(),ids=new Map()
    for(const [q,p] of points.entries()){
      const [lo,hi]=protocol.windows[+(q>=g.points.length)]
      eq([p.i,p.x.base.round,p.x.base.players],[i,p.round,players])
      assert.ok(p.round>=lo&&p.round<=hi&&p.seat>=0&&p.seat<players)
      assert.ok(p.damage>=0&&[0,1].includes(p.killed))
      assert.ok(q===0||p.offset>points[q-1].offset)
      if(ids.has(p.seat))eq(ids.get(p.seat),p.id)
      ids.set(p.seat,p.id)
      keys.add(p.seat+'/'+p.round)
    }
    eq(keys.size,points.length)
    return {i,terrain,players,points}
  })
}
const y=(p,label)=>label==='hurt'?+(p.damage>0):p.killed
function estimate(groups,kind,label){
  const rows=groups.flatMap(g=>g.points.map(t=>({v:vector(kind,t.x),y:y(t,label),mass:protocol.totalWeightPerMap/g.points.length})))
  const {w,path}=solve(rows)
  assert.ok(path.every((t,i)=>Number.isFinite(t.loss)&&(!i||t.loss<path[i-1].loss)))
  return {model:{kind,w},path}
}
function fit(train,oldHeads){
  const models={},paths={}
  for(const label of labels){
    const m=models[label]={frozen:oldHeads[label]},p=paths[label]={}
    const add=(key,kind,xs)=>{
      const {model,path}=estimate(xs,kind,label)
      m[key]=model;p[key]=path
    }
    for(const kind of families)add(kind,kind,train)
    for(const group of pools){
      const xs=train.filter(t=>pool(t.players)===group)
      add(group+'Path','path',xs)
      add(group+'Surge','surge',xs)
    }
    console.log('Fitted',label)
  }
  return {models,paths}
}
const select=(m,k,group)=>m[k.replace(/^group/,group)]
function predict(groups,m,label){
  return groups.flatMap(g=>g.points.map(t=>{
    const group=pool(g.players)
    return {i:g.i,players:g.players,seat:t.seat,round:t.round,hits:y(t,label),
      scores:Object.fromEntries(candidates.map(k=>[k,risk(select(m,k,group),t.x)]))}
  }))
}
const rounded=x=>+x.toFixed(7)
export function summarize(rows,k,cut){
  if(!rows.length)return {n:0}
  const ref=measure(rows,k)
  const threshold=cut??rows.map(t=>t.scores[k]).sort((a,b)=>b-a)[ref.quota-1]
  assert.ok(Number.isFinite(threshold)&&threshold>=0&&threshold<=1)
  const alerts=rows.filter(t=>t.scores[k]>=threshold),caught=alerts.filter(t=>t.hits).length
  return {...ref,maps:new Set(rows.map(t=>t.i)).size,threshold,alerts:alerts.length,caught,
    precision:alerts.length?rounded(caught/alerts.length):null,recall:ref.events?rounded(caught/ref.events):null}
}
function metrics(rows,cuts,legacy){
  const out={legacy:summarize(rows,'frozen',legacy)}
  for(const k of candidates)out[k]=summarize(rows,k,cuts?.[k].threshold)
  return out
}
export function best(metrics){
  assert.ok(candidates.every(k=>Number.isFinite(metrics[k]?.logLoss)))
  return candidates.reduce((a,b)=>metrics[b].logLoss<metrics[a].logLoss?b:a)
}
function calibration(cal,models,cuts){
  const evaluation={},primary={},scores={}
  for(const label of labels){
    const estimates=scores[label]=predict(cal,models[label],label)
    primary[label]={};evaluation[label]={}
    for(const group of pools){
      const rows=estimates.filter(t=>pool(t.players)===group)
      const all=metrics(rows,null,cuts[label])
      primary[label][group]=best(all)
      evaluation[label][group]=all
    }
  }
  return {evaluation,primary,scores}
}
function assess(groups,models,ticket,cuts){
  const result={},scores={}
  for(const label of labels){
    const estimates=scores[label]=predict(groups,models[label],label)
    const out=result[label]={}
    for(const n of [...pools,2,3,4]){
      const grouped=pools.includes(n),group=grouped?n:pool(n)
      const filtered=estimates.filter(t=>grouped?pool(t.players)===n:t.players===n)
      const selected=ticket.primary[label][group],cut=ticket.evaluation[label][group]
      const summaries=out[n]={}
      for(const part of ['all','early','late']){
        const rows=part==='all'?filtered:filtered.filter(t=>(t.round<=14)===(part==='early'))
        const report=metrics(rows,cut,cuts[label])
        summaries[part]={selected,chosen:report[selected],...report}
      }
    }
  }
  return {result,scores}
}
function deploy(models,ticket,group){
  const h=label=>ticket.primary[label][group]
  const model=label=>select(models[label],h(label),group)
  const cut=label=>ticket.evaluation[label][group][h(label)].threshold
  return {killed:model('killed'),hurt:model('hurt'),threshold:cut('killed'),damage:cut('hurt')}
}
export function readRisk(n){
  const group=pool(n),s=get(root,'summary'),p=get(root,'plan'),t=get(root,'ticket')
  const models=get(root,'models'),release=get(root,'release')
  eq([p.protocol,digest(p),digest(models),digest(t),digest(release),s.primary],
    [digest(protocol),t.plan,t.models,s.ticket,s.release,t.primary])
  eq(release[group],deploy(models,t,group))
  return release[group]
}
function inputDates(){
  const late=get(lateFolder,'plan')
  eq([late.revision,late.split,late.source,late.window,late.from,late.to,late.trainEnd,late.selectEnd],
    [protocol.late,'search',protocol.early,[15,22],184,210,200,204])
  return digest(late)
}
export function status(){
  let pages=0
  while(pages<27&&existsSync(join(lateFolder,'batch-'+(184+pages)+'.json')))pages++
  return {root,running:alive(root),pages,sealed:existsSync(join(lateFolder,'summary.json')),
    ticket:existsSync(join(root,'ticket.json')),done:existsSync(join(root,'summary.json'))}
}
async function waitForLate(){
  let seen=-1,stale=0
  for(;;){
    const t=status()
    if(t.pages!==seen||t.sealed){
      seen=t.pages
      console.log(JSON.stringify({pages:seen,sealed:t.sealed}))
    }
    if(existsSync(join(root,'STOP')))return false
    if(t.sealed)return true
    stale=alive(lateFolder)?0:stale+1
    if(stale>=7)throw Error('Late producer stopped before seal. Resume hex-late, then --follow.')
    await sleep(15000)
  }
}
function validateSplits(a,b){
  const whole=splits.flatMap(k=>a[k])
  eq([new Set(whole.map(g=>g.i)).size,new Set(whole.map(g=>g.terrain)).size],[324,324])
  for(const [j,k] of splits.entries()){
    eq(a[k].length,[204,48,72][j])
    eq(a[k].map(g=>[g.i,g.terrain,g.players]),b[k].map(g=>[g.i,g.terrain,g.players]))
  }
}
export async function run(mode='--run'){
  assert.ok(['--run','--verify','--follow'].includes(mode))
  const verify=mode==='--verify'
  const {lock}=await import('./train-mistvale-v13-auto.mjs')
  const releaseLock=lock(root)
  try{
    const write=(key,x)=>save(root,key,x,verify)
    console.log(root)
    write('protocol',protocol)
    const latePlan=inputDates(),reference=baseline()
    if(mode==='--follow'&&!await waitForLate())return
    assert.ok(status().sealed,'Wait for all 27 sealed pages with --follow')
    const early=bank(),late=readLate()
    eq(early.source,protocol.early)
    validateSplits(early,late)
    const plan={protocol:digest(protocol),split:'search',latePlan,late:late.source,
      partitions:Object.fromEntries(splits.map(k=>[k,digest(early[k].map(g=>[g.i,g.terrain,g.players]))]))}
    write('plan',plan)
    const train=merge(early.train,late.train),cal=merge(early.cal,late.cal)
    const {models,paths}=fit(train,reference.heads)
    write('models',models);write('paths',paths)
    const {evaluation,primary,scores}=calibration(cal,models,reference.cuts)
    write('calibration',scores)
    const ticket={plan:digest(plan),models:digest(models),paths:digest(paths),scores:digest(scores),evaluation,primary}
    write('ticket',ticket)
    const release=Object.fromEntries(pools.map(k=>[k,deploy(models,ticket,k)]))
    write('release',release)
    console.log(JSON.stringify(primary))
    // Holdout predictions and all reporting happen after the selection ticket.
    const test=merge(early.test,late.test)
    const held=assess(test,models,ticket,reference.cuts)
    write('events',held.scores)
    const calibrationParts=assess(cal,models,ticket,reference.cuts).result
    write('calibration-parts',calibrationParts)
    const summary={ticket:digest(ticket),release:digest(release),events:digest(held.scores),
      calibrationParts:digest(calibrationParts),primary,
      maps:[train.length,cal.length,test.length],windows:[train,cal,test].map(a=>a.reduce((s,g)=>s+g.points.length,0)),
      report:held.result}
    write('summary',summary)
    for(const n of [2,3,4])eq(readRisk(n),release[pool(n)])
    console.log(JSON.stringify({key:digest(summary),windows:summary.windows,primary}))
    return summary
  }finally{releaseLock()}
}
if(import.meta.main){
  if(process.argv[2]==='--status')console.log(status())
  else await run(process.argv[2])
}
