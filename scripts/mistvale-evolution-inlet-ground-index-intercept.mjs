// Append a fixed archive of alternatives to a *verified* ground-index
// projection. Replaying receipts does not call the original players.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {readFileSync} from 'node:fs'
import {home,get,save,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {indexSeat} from './mistvale-evolution-inlet-frontier.mjs'
import {difference} from './mistvale-evolution-inlet-pending-wave.mjs'
import {root,project as baseline,summarize,coverage} from './mistvale-evolution-inlet-ground-index.mjs'
import {signals} from './mistvale-evolution-inlet-ground-index-view.mjs'

const eq=assert.deepEqual
const revision=digest(readFileSync(new URL(import.meta.url),'utf8').replaceAll('\r\n','\n'))
const source='6f85ed0689bbc22c33b5c13aa15ee11de014320562c86f7f15c2e37ce271d7c6'
const folder=join(home,'../inlet-ground-intercept',source)
const key='d464b1f2a3920b8069a28d410339385aab811055e433c9826ba16277aac7d6bc'
const sealed='8e91cce1439b4bcd8d9685554f4cd59a54702e4e8f7af34885839c0162b00c38'
const repeat='23371b8375573f948c60668602b1ba54354f93c8019bfab2b1e49a1c893abf55'
const check='e9f209132cbbb7127e80177341a0f28154ed2b1fa06b10d6d0abe3fa43779f5c'

function inspect(r,plan){
  const spec=get(folder,'plan'),prior=get(folder,'prior'),summary=get(folder,'summary')
  eq([digest(spec),spec.revision,spec.split,spec.map,spec.stamp],[key,source,'search',r.map,plan.proof.plans.counter])
  eq([digest(summary),summary.key,summary.prior,summary.results.length],[sealed,key,digest(prior),6])
  eq([prior.length,r.attempts.length,r.traces.length,r.frontier],[30,35,30,[]])
  eq(new Set(prior.map(t=>t.y.hash)),new Set(r.traces.map(t=>t.hash)))
  const links=[]
  for(const {y,aliases} of prior){
    eq(y,r.traces.find(t=>t.hash===y.hash))
    for(const {arm,link} of aliases){
      const a=r.attempts.find(t=>t.link===link)
      eq([a.arm,a.hash],[arm,y.hash])
      links.push(link)
    }
  }
  eq(links.sort(),r.attempts.map(t=>t.link).sort())
  const rerun=get(folder,'repeat-'+repeat)
  const same=summary.results.filter(t=>t.novel&&t.y.win&&t.p.at).map(({arm,p,link,y,signal})=>
    ({arm,q:p.q,link,hash:y.hash,round:signal.round}))
  eq([digest(rerun),rerun,same.length],[check,{key,revision:repeat,same},2])
  eq(spec.variants,summary.results.map(t=>t.p))
  return {spec,rows:summary.results,prior:summary.prior,same}
}

function replay(r,control){
  const {file,key,actor}=control.replay
  const {one,link}=verified(join(home,file,'../..'),key,r.map,actor,control.arm)
  eq([link,actor,one.data.hash],[control.link,r.seat,control.hash])
  return {one,link,start:1}
}

function branch(r,spec,row,parent,seen,same){
  const {i,seat,map}=r,{arm,p,link,hits}=row
  const {one,link:actual,receipt}=verified(folder,key,map,seat,arm),{data,orders,observations}=one
  const {trace}=data,y=terminal(data,seat),novel=!seen.has(y.hash)
  eq([actual,receipt.hash,receipt.n,receipt.repairs,data.combat],[link,y.hash,trace.length,0,spec.combat])
  verifyTrace(data)
  const diff=difference(trace,parent.one.data.trace),start=p.at??p.q.until+1
  assert.ok(diff&&diff.now[0]===seat&&diff.now[1]>=start)
  const os=orders[seat],signal=os.find(e=>e.stage==='command/intercept')
  eq([signal.round,signal.offset],[diff.now[1],diff.offset])
  let last=-1
  for(const event of os){
    assert.ok(event.offset>last)
    eq(trace[event.offset],[seat,event.round,event.action])
    last=event.offset
  }
  for(const e of observations)eq(trace[e.offset][0],seat)
  eq(row,{i,seat,arm,p,signal,diff,y,link,novel,hits,recomputed:y.win})
  eq(row,get(folder,arm))
  seen.add(y.hash)
  const firstTurns=[],actions=[]
  for(const [offset,[k,round,a]] of trace.entries()){
    if(k!==seat)continue
    if(firstTurns.at(-1)?.[0]!==round)firstTurns.push([round,offset])
    if(['hireHero','recruit'].includes(a.kind))actions.push([offset,a.kind])
  }
  const file=relative(home,path(folder,map,seat,arm)).replaceAll('\\','/')
  assert.ok(file.startsWith('../inlet-ground-intercept/'+source+'/games/'))
  return {stream:'ground-intercept',page:'summary',label:arm,arm,link,y,one,q:p,control:parent.link,
    replay:{file,key,actor:seat},novel,diff,firstTurns,actions,notified:os.map(e=>[e.offset,e.stage]),
    observations:observations.map(e=>[e.offset,e.value.stage??null]),observationDigest:digest(observations),
    strategy:'intercept',variant:[p.parent,p.mode,p.at??'live'].join('/'),start,
    signal,hits,recomputed:row.recomputed,liveEquivalent:same.some(t=>t.link===link)}
}

export function project(cut){
  const base=baseline(cut),{records,plan}=base
  const r=records.find(t=>t.i===432537&&t.seat===1)
  const {spec,rows,prior,same}=inspect(r,plan)
  const seen=new Set(r.traces.map(t=>t.hash)),parents=new Map()
  const branches=rows.map((row,j)=>{
    const {p}=row,ref=r.attempts.find(t=>t.link===p.link)
    eq([row.arm,ref.stream,ref.arm,ref.q.q],['intercept-'+j,'ground-counter',p.parent,p.q])
    if(!parents.has(p.link))parents.set(p.link,replay(r,ref))
    return branch(r,spec,row,parents.get(p.link),seen,same)
  })
  const additions=signals([{map:r.map,trials:[...parents.values(),...branches]}],t=>t)
  const frames=new Map(base.signals.map(f=>[f.id,f]))
  for(const f of additions){
    if(frames.has(f.id))eq(f,frames.get(f.id))
    else frames.set(f.id,f)
  }
  const old=r.attempts.map(a=>({...a,y:r.traces.find(t=>t.hash===a.hash)}))
  const {attempts,traces,frontier}=indexSeat([...old,...branches.map(({one,...a})=>a)])
  eq(attempts.slice(0,35),r.attempts)
  eq(traces.slice(0,30),r.traces)
  eq([attempts.length,traces.length,traces.filter(t=>t.win).length],[41,34,2])
  eq(frontier,[same[1].hash])
  for(const a of attempts)eq(a.weight,+a.novel)
  Object.assign(r,{attempts,traces,frontier,rescued:!r.original&&!!frontier.length,coverage:coverage(attempts)})
  const observations=[...frames.values()],report=summarize(records,plan.cut.closed)
  const proof={...plan.proof,intercept:{source,key,prior,sealed,repeat,check}}
  const combined={...plan,revision,baseline:base.summary.key,proof,
    records:digest(records),signals:digest(observations),report:digest(report)}
  const summary={key:digest(combined),cut:plan.cut,frames:observations.length,...report}
  return {plan:combined,records,signals:observations,summary}
}

export function build(verifyKey){
  if(verifyKey!==undefined)assert.match(verifyKey,/^[a-f0-9]{64}$/)
  const cut=verifyKey?get(join(root,verifyKey),'plan').cut:undefined
  const data=project(cut),{key}=data.summary
  if(verifyKey)eq(key,verifyKey)
  for(const [name,x] of Object.entries(data))save(join(root,key),name,x,!!verifyKey)
  return data.summary
}
if(import.meta.main){
  const args=process.argv.slice(2)
  let result
  if(!args.length)result=project().summary
  else if(args.length===1&&args[0]==='--snapshot')result=build()
  else if(args.length===2&&args[0]==='--verify')result=build(args[1])
  else throw Error('Expected --snapshot or --verify <key>')
  const {key,cut,frames,totals,streams,unresolved,flips}=result
  console.log(JSON.stringify({key,cut,frames,totals,streams,unresolved,flips}))
}
