// Immutable recovery branches are appended to the latest complete
// purchase snapshot. The live player never imports these offline labels.
import assert from 'node:assert/strict'
import {join,relative} from 'node:path'
import {existsSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {home,get,digest,alive} from './mistvale-evolution-inlet-purse-data.mjs'
import {readIndex,latest} from './mistvale-evolution-inlet-advance-rescue-index.mjs'
import {identity} from './mistvale-evolution-inlet-advance-retry-index.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
const eq=assert.deepEqual,exists=(d,k)=>existsSync(join(d,k+'.json'))
const path=(name,version)=>join(home,'advance-'+name,version)
const raid=path('raid','7a6fb92b3832430cd4cf6f7daf589a830e0ec995a8df5efbe22d862a8dd744d1')
const adapt=path('adapt','ea95dec4420a625587651539323757217f735a134017095814a7dd37ec533cd3')
function extension(dir,accept){
  const plan=get(dir,'plan'),key=digest(plan)
  eq([plan.split,plan.usage],['search','offline-only'])
  let chain=key,totals=null
  for(const [j,job] of plan.jobs.entries()){
    const folder=join(dir,'case-'+(j+1))
    if(!exists(folder,'done'))break
    const p=get(folder,'done')
    eq([p.key,p.chain,p.i,p.seat,p.results.map(r=>r.arm)],[key,chain,job.i,job.seat,job.menu.map(r=>r.arm)])
    for(const r of p.results)accept(p.i,p.seat,r,folder,key)
    chain=digest(p);totals=p.totals
  }
  const done=totals?.seats===plan.jobs.length&&exists(dir,'summary')
  assert.ok(done)
  eq(get(dir,'summary'),{key,chain,totals})
  eq(chain,dir===raid?'8fbdc90fe2492b6edaec0b7e1d2065dae4c471d6d0ac9e61e4e400a8dcbf84dd':
    '2eb0aec313ce49b4ccf4f559f61137d8611a59263b0555822b5672ffc5d3895f')
  return {active:alive(dir),complete:done,limit:plan.jobs.length,totals}
}

function load(record,t,y){
  const {i,seat,map}=record,{arm,ref}=t
  const file=join(home,ref.dir,'games',i+'-'+seat+'-'+arm+'.json.gz')
  const {request,one,receipt,link}=JSON.parse(gunzipSync(readFileSync(file)))
  const {data:d,orders}=one
  eq([request,link,digest([request,one,receipt])],[digest([ref.key,i,map.terrain,seat,arm]),t.link,t.link])
  eq([d.repairs,receipt.repairs,d.combat,d.terrain,receipt.hash,receipt.n],[[],0,map.config.seed,map.terrain,d.hash,d.trace.length])
  const hash=createHash('sha256')
  for(const a of d.trace)hash.update(JSON.stringify(a)+'\n')
  eq(hash.digest('hex'),y.hash)
  for(const e of orders[seat])eq(d.trace[e.offset],[seat,e.round,e.action])
  const r=d.result
  eq({hash:d.hash,win:r.winner===seat,winner:r.winner,timeout:r.reason==='timeout',
    rounds:r.rounds,losses:r.losses[seat],actions:d.trace.length},y)
  return one
}
export function catalogue(n=latest(),verify=false){
  assert.ok(n>=19)
  const db=readIndex(n),seen=new Map(db.samples.map(t=>[t.id,t])),extra=[]
  const original=db.samples.length
  function add(i,seat,{arm,y,link,start,mobile},folder,key){
    const id=identity(i,seat,y.hash),record=db.seat(i,seat)
    const pos=record.attempts.length,ref={dir:relative(home,folder).replaceAll('\\','/'),actor:seat,key,arm}
    const a={stream:'screen',arm,link,ref,start,mobile,hash:y.hash,weight:Number(!seen.has(id))}
    if(verify)load(record,a,y)
    record.attempts.push(a)
    if(seen.has(id)){
      eq(seen.get(id).label,y)
      seen.get(id).sources.push(pos)
      return
    }
    const sample={id,i,seat,label:y,link,ref,sources:[pos],panel:record.panel,stratum:record.stratum,added:true,frontier:false}
    seen.set(id,sample);db.samples.push(sample);record.traces.push(y)
    if(y.win){
      if(!record.frontier.length)extra.push({i,seat,arm,rounds:y.rounds,losses:y.losses})
      record.rescued=true
      const wins=record.traces.filter(t=>t.win)
      record.frontier=wins.filter(t=>!wins.some(p=>improves(t,p))).map(t=>t.hash)
      for(const t of wins)seen.get(identity(i,seat,t.hash)).frontier=record.frontier.includes(t.hash)
    }
  }
  const guard=extension(raid,add),combined=extension(adapt,add)
  const unresolved=db.records.filter(t=>!t.frontier.length).map(t=>[t.i,t.seat])
  const seats=db.records.length,remaining=unresolved.length
  const summary={seats,solved:seats-remaining,remaining,unique:seen.size,extra,guard,combined}
  function trace(id,j=0){
    const sample=seen.get(id)
    assert.ok(sample&&Number.isInteger(j)&&j>=0&&j<sample.sources.length)
    const r=db.seat(sample.i,sample.seat),a=r.attempts[sample.sources[j]]
    return a.stream==='screen'?load(r,a,sample.label):db.trace(id,j)
  }
  return {summary,unresolved,records:db.records,samples:db.samples,seat:db.seat,trace,panels:db.panels,
    n,original,source:db.summary.key}
}
if(import.meta.main)console.log(JSON.stringify(catalogue(undefined,true).summary))
