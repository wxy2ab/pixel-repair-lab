// Two fixed, unseen development panels. Reuse the verified timing trace
// until the first purchasable alternative. A different purchase always
// starts a fresh match, including opponent decisions and timing votes.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {parseArgs} from 'node:util'
import {isMainThread,workerData} from 'node:worker_threads'
import {digest,read} from './mistvale-v13-auto-jobs.mjs'
import {packed,compress,version} from './mistvale-evolution-jobs.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {batch} from './mistvale-parallel.mjs'
import {open} from './mistvale-v138-ffa.mjs'
import {runtime} from './mistvale-evolution-runtime.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {installRankCache} from './mistvale-evolution-rank-cache.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {match,check} from './mistvale-evolution-rendezvous-play.mjs'
import {write} from './mistvale-evolution-reactive-fit.mjs'
import {readPanel} from './mistvale-evolution-routing-games.mjs'
import {trials as entry} from './mistvale-evolution-entry-live.mjs'
import {trained} from './mistvale-evolution-joint-fit.mjs'
import {loadModel} from './mistvale-evolution-joint-games.mjs'
import {preferred} from './mistvale-evolution-joint-compare.mjs'
import {frozen as timing} from './mistvale-evolution-entry-fit.mjs'
import {approval,roster,vanguard} from './mistvale-evolution-vanguard.mjs'
import {frozen} from './mistvale-evolution-vanguard-fit.mjs'
import {corrected} from './mistvale-evolution-vanguard-balance.mjs'
import {rank,selector,dir} from './mistvale-evolution-vanguard-search.mjs'
import {report} from './mistvale-evolution-campaign-stats.mjs'

const module=new URL(import.meta.url)
const revision=version([import.meta.url,...['entry-live','vanguard','vanguard-fit','vanguard-balance',
  'vanguard-search','joint-compare','rendezvous-play','campaign-stats','duty-trial'].map(k=>'mistvale-evolution-'+k+'.mjs')])
const tag='vanguard-arena/'+revision+'/'
const names=['base','shared','entry','direct','balanced','fixed','retry']
function weights(){
  const a=frozen(),b=corrected(),s=selector(),student=trained()
  assert.deepEqual(a.plan.maps,b.plan.maps)
  const used=new Set([...a.plan.maps,...student.plan.terrains])
  const keys={revision,direct:a.key,balanced:b.key,retry:s.key}
  return {keys,used,home:join(dir,'dev',digest(keys)),direct:a.model,balanced:b.model,retry:s.model,
    routes:loadModel().model,brain:student.brain,gate:timing().gate}
}
export function offerAt(M,{row:{config,seat}},data){
  const g=open(config),seen=new Set()
  try{
    g.s.rng>>>=0
    const view=()=>{const v=g.view();v.config.seed=0;return v}
    const stop=data.events[0]?.offset??Infinity
    for(const [offset,[k,round,original]] of data.trace.entries()){
      if(round>7||offset>=stop)break
      assert.equal(k,g.side)
      if(!seen.has(k)){M.wildUnits(view());seen.add(k)}
      if(k===seat&&original.kind==='recruit'){
        const v=view()
        assert.equal(round,v.round)
        const q=roster(M,v,original)
        if(q)return {...q,round,offset,original}
      }
      g.act(original)
    }
    return null
  }finally{g.dispose()}
}
export function picks(w,state){
  const x=state.offer?.x
  return {direct:!!x&&approval(w.direct,x),balanced:!!x&&approval(w.balanced,x),
    fixed:rank(state,null),retry:rank(state,w.retry)}
}
function needsDraft(p){return p.direct||p.balanced||p.fixed===2||p.retry===2}
function trial(M,t,w,repeat){
  const offer=offerAt(M,t.proof,t.control)
  const p=picks(w,{...t.state,offer})
  let draft=null
  if(needsDraft(p)){
    const choose=shared(t.policy)
    const approve=x=>{
      assert.deepEqual(x,offer.x)
      return repeat&&(p.direct||p.balanced)?approval(w[p.direct?'direct':'balanced'],x):true
    }
    draft=match(M,t.proof,ctx=>vanguard(M,{...ctx,fallback:v=>ctx.fallback(v,choose)},w.routes,w.brain,w.gate,approve))
  }
  return {offer,draft}
}
function inspect(t,{offer,draft},w){
  const {row,state,base}=t,{control:shared,trial:entry}=row.results
  const p=picks(w,{...state,offer})
  assert.equal(!!draft,needsDraft(p))
  assert.equal(!!p.fixed,!!p.retry)
  if(offer){
    const {round,offset,original}=offer
    assert.deepEqual(t.control.trace[offset],[row.seat,round,original])
    assert.ok(round<=7&&offset<(t.control.events[0]?.offset??Infinity))
  }
  if(draft){
    assert.deepEqual(draft.events[0],{...offer,opening:true,stage:'vanguard'})
    assert.equal(draft.events.filter(t=>t.opening).length,1)
  }
  const result=draft?check(t,draft):null
  const recover=k=>preferred(entry,[entry,shared,result][k])
  const results={base:t.original,shared,entry,direct:p.direct?result:entry,balanced:p.balanced?result:entry,
    fixed:recover(p.fixed),retry:recover(p.retry)}
  if(!state.timing)assert.equal(entry.hash,base.hash)
  return {i:row.i,seat:row.seat,terrain:row.terrain,players:row.players,j:t.j,
    offer:offer&&[offer.round,offer.before.type,offer.after.type],picks:p,results}
}
if(workerData?.startsWith?.(tag)){
  const repeat=workerData.endsWith('/repeat'),M=runtime(),w=weights()
  installKnownForts(M)
  if(!repeat)installRankCache(M)
  await batch(module,workerData,null,t=>{
    const data=trial(M,t,w,repeat)
    inspect(t,data,w)
    const link=digest([t.key,data])
    if(repeat)assert.equal(packed(t.file).link,link)
    else{assert.ok(!existsSync(t.file));compress(t.file,{link,data})}
    return link
  })
}
function setup(index,w){
  assert.ok([24,25].includes(index))
  const db=entry.readTrial('dev-'+index,'entry')
  const {book}=readPanel('dev',index)
  assert.equal(book.hash,db.plan.source)
  const plan={index,keys:w.keys,control:db.summary.hash,source:book.hash}
  const key=digest(plan),folder=join(w.home,'dev-'+index)
  const jobs=db.jobs.map((job,j)=>{
    const {row,data}=entry.unpack(job)
    assert.deepEqual(row,db.rows[j])
    assert.ok(!w.used.has(row.terrain))
    const first=data.events[0]
    const timing=first?{choice:first.choice,round:first.round}:null
    if(first)assert.ok([1,2].includes(first.choice))
    const state={loss:row.results.trial,timing}
    return {...job,control:data,row,original:book.rows[j].base,policy:db.policy,state,
      key:digest([key,job.key,row.link]),file:join(folder,'games',j+'.json.gz')}
  })
  return {key,folder,jobs,plan}
}
function unpack(t,w){
  const {link,data}=packed(t.file)
  assert.equal(link,digest([t.key,data]))
  return {...inspect(t,data,w),link}
}
export function totals(rows){
  const stats=report(rows,names),pairs=stats.all.pairs
  const n=f=>rows.filter(f).length
  const count=k=>n(t=>t.picks[k])
  assert.equal(count('fixed'),count('retry'))
  const brief={n:rows.length,wins:names.map(k=>stats.all.arms[k].wins),players:[2,3,4].map(p=>
    names.map(k=>stats.byPlayers[p].arms[k].wins)),offers:n(t=>t.offer),
    used:['direct','balanced','retry'].map(count),reranked:n(t=>t.picks.retry!==t.picks.fixed),
    direct:pairs.directVsEntry,balanced:pairs.balancedVsEntry,retry:pairs.retryVsFixed}
  return {hash:digest(rows),names,brief,stats}
}
export async function run(index,{threads=3,repeat=false,verify=false}={}){
  assert.ok(Number.isSafeInteger(threads)&&threads>0&&threads<=8)
  if(repeat)assert.doesNotMatch([process.env.NODE_OPTIONS,...process.execArgv].join(' '),/mistvale-v13-fast/)
  const w=weights(),{folder,plan,key,jobs}=setup(index,w)
  const locked=verify||repeat||existsSync(join(folder,'summary.json'))
  const release=locked?()=>{}:lock(folder)
  try{
    write(folder,'plan',plan,locked)
    const todo=jobs.filter(t=>{
      if(locked)assert.ok(existsSync(t.file))
      if(!existsSync(t.file))return true
      if(!repeat)return false
      const {results:r}=unpack(t,w)
      return ['direct','balanced','fixed','retry'].some(k=>r[k].win!==r.entry.win)
    })
    console.log(JSON.stringify({index,folder,todo:todo.length,repeat}))
    if(todo.length)await batch(module,tag+key+(repeat?'/repeat':'/run'),todo,null,threads)
    const rows=jobs.map(t=>unpack(t,w)),summary={key,...totals(rows)}
    write(folder,'rows',rows,locked)
    write(folder,'summary',summary,locked)
    console.log(JSON.stringify(summary.brief))
    return {folder,summary,rows}
  }finally{release()}
}
export function aggregate(verify=false){
  const {home,keys}=weights(),sources=[]
  const rows=[24,25].flatMap(index=>{
    const file=t=>read(join(home,'dev-'+index,t+'.json'))
    const {key,hash}=file('summary'),r=file('rows'),plan=file('plan')
    assert.equal(index,plan.index)
    assert.deepEqual(plan.keys,keys)
    assert.equal(key,digest(plan))
    assert.equal(hash,digest(r))
    sources.push([key,hash])
    return r
  })
  assert.equal(new Set(rows.map(t=>t.terrain)).size,72)
  const summary={keys,sources,...totals(rows)}
  write(home,'summary',summary,verify)
  console.log(JSON.stringify({home,...summary.brief}))
  return {summary,home}
}
if(import.meta.main&&isMainThread){
  const {values:v}=parseArgs({options:{index:{type:'string'},threads:{type:'string'},
    verify:{type:'boolean'},repeat:{type:'boolean'},aggregate:{type:'boolean'}}})
  if(v.aggregate)aggregate(v.verify)
  else for(const k of (v.index??'24').split(','))await run(Number(k),{...v,threads:Number(v.threads??3)})
}
