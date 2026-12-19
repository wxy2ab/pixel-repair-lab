// Append-only, outcome-selected SEARCH extension. The old index and the
// producer's logs stay immutable. A page represents all four branches.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {gunzipSync} from 'node:zlib'
import {home,alive,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
import {readIndex as previous,identity,checkMap,replay} from './mistvale-evolution-inlet-advance-retry-index.mjs'

const eq=assert.deepEqual
export const root=join(home,'../inlet-advance-rescue-index')
export const parent='4555800dffd73bca0c9482c3a61d843bc09ce2572caab19c2f63ebe2206ac397'
export const revision='964ba80f569e66d5a258935c9ce2c12e9678a97620aef1e3952b37c1d6934b6e'
export const source='04aa6b362dbd640f7467219241e16bd3de21e1af16aea3ff6805acf7ced2d4d1'
export const producer=join(home,'advance-rescue',revision)
export const spec=Object.freeze({revision:digest(['','-follow'].map(k=>readFileSync(new URL(
  './mistvale-evolution-inlet-advance-rescue-index'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n'))),
  split:'search',usage:'offline-only',cohort:'failure-selected',parent,source,jobs:52,
  evidence:'Orders at command/conversion and command/growth aligned with physical-seat trace offsets. Other economic actions are separate.'})
const economic=a=>a.kind==='economy'?a.op:a.kind==='hireHero'?'hero':a.kind==='recruit'?'troop':null
const stage=t=>['command/conversion','command/growth'].includes(t.stage)
export function evidence(one,seat){
  assert.ok(seat===0||seat===1)
  const orders=one.orders[seat],trace=one.data.trace,marks=new Map()
  for(const e of orders){
    assert.ok(Number.isInteger(e.offset)&&e.offset>=0&&!marks.has(e.offset),'Repeated or invalid order offset')
    eq(trace[e.offset],[seat,e.round,e.action])
    assert.ok(stage(e)||e.stage==='command/clear'&&e.action.kind==='move','Unknown rescue order')
    if(stage(e))assert.ok(economic(e.action),'Expected a resource command')
    marks.set(e.offset,e)
  }
  const economy=[],purchases=[]
  for(const [offset,[actor,round,action]] of trace.entries()){
    const kind=economic(action)
    if(actor!==seat||!kind)continue
    const e=marks.get(offset)
    const row={offset,round,kind,action,stage:e?.stage??null}
    if(e){
      for(const k of ['why','cash','strength'])if(e[k]!==undefined)row[k]=e[k]
      purchases.push(row)
    }
    economy.push(row)
  }
  eq(purchases.length,orders.filter(stage).length)
  return {purchases,economy}
}
export function totals(rows){
  const out={actions:0,conversion:0,growth:0,hero:0,troop:0,build:0,upgrade:0,capital:0,buy:0,sell:0,other:0}
  for(const e of rows){
    out.actions++
    if(e.stage==='command/conversion')out.conversion++
    if(e.stage==='command/growth')out.growth++
    if(['hero','troop','build','upgrade','capital','buy','sell'].includes(e.kind))out[e.kind]++
    else out.other++
  }
  return out
}
export function ref(n,key,seat,arm){
  assert.ok(Number.isInteger(n)&&n>=1&&n<=104&&[0,1].includes(seat))
  assert.match(key,/^[0-9a-f]{64}$/)
  assert.match(arm,/^(?:(?:guild|line)-[56]|(?:foundry|caravan)-(?:guild|line))$/)
  return {dir:'advance-rescue/'+revision+'/case-'+n,key,actor:seat,arm}
}
// Full receipt, trace and metadata checks, no simulation.
export function recorded(r,t,y){
  const {map,i,seat}=r
  checkMap(map)
  eq(i,map.i)
  const a=ref(t.page,t.ref.key,seat,t.arm)
  eq(t.ref,a)
  const path=join(home,a.dir,'games',i+'-'+seat+'-'+t.arm+'.json.gz')
  const item=JSON.parse(gunzipSync(readFileSync(path)))
  const {request,one,receipt,link}=item,{data:d}=one
  eq(request,digest([a.key,i,map.terrain,seat,a.arm]))
  eq([link,digest([request,one,receipt])],[t.link,t.link])
  eq([d.terrain,d.combat,d.repairs,d.hash,receipt.hash,receipt.repairs,receipt.n],
    [map.terrain,map.config.seed,[],y.hash,y.hash,0,d.trace.length])
  const hash=createHash('sha256'),counts=[0,0]
  for(const v of d.trace){
    assert.ok(v[0]===0||v[0]===1)
    counts[v[0]]++
    hash.update(JSON.stringify(v)+'\n')
  }
  const f=d.result
  eq([counts,hash.digest('hex')],[f.commands,y.hash])
  eq(y,{hash:d.hash,win:f.winner===seat,winner:f.winner,timeout:f.reason==='timeout',
    rounds:f.rounds,losses:f.losses[seat],actions:d.trace.length})
  return one
}

const exists=k=>existsSync(join(root,k+'.json'))
export function latest(){
  let n=0
  while(n<104&&exists('page-'+(n+1)))n++
  return n
}
export function pageAt(n){
  assert.ok(Number.isInteger(n)&&n>0&&n<=104)
  const {page,key}=get(root,'page-'+n)
  eq([digest(page),page.n],[key,n])
  return {page,key}
}
export function status(){
  const n=latest(),last=n?pageAt(n):null
  if(exists('plan'))eq(get(root,'plan'),spec)
  const sealed=exists('summary')?get(root,'summary'):null
  const key=last?.key??digest(spec),stats=last?.page.stats??null
  if(sealed)eq([sealed.key,sealed.n,sealed.stats],[key,n,stats])
  return {key,n,stage:last?.page.stage??null,stats,remaining:52-(stats?.rescued??0),
    complete:!!sealed,following:alive(root),producerAlive:alive(producer)}
}
export function readIndex(limit=latest()){
  assert.ok(Number.isSafeInteger(limit)&&limit>=0&&limit<=104)
  eq(get(root,'plan'),spec)
  const old=previous(parent),{records,samples,seat}=old,lookup=new Map(samples.map(t=>[t.id,t]))
  const panels=[],bySeat=new Set()
  let key=digest(spec),chain=source
  const before=old.summary.total
  for(let n=1;n<=limit;n++){
    const item=pageAt(n),p=item.page,{i,seat:k,stage}=p
    eq([p.previous,p.chain,p.results.length],[key,chain,4])
    const r=seat(i,k)
    assert.ok(!r.frontier.length&&!bySeat.has(i+'/'+k+'/'+stage))
    bySeat.add(i+'/'+k+'/'+stage)
    for(const t of p.results){
      const {y,...rest}=t,id=identity(i,k,y.hash),j=r.attempts.length
      const a=lookup.get(id)
      eq([t.attempt,t.weight,t.page],[j,Number(!a),n])
      const attempt={...rest,stream:'rescue',hash:y.hash}
      r.attempts.push(attempt)
      if(a){
        eq(y,a.label)
        a.sources.push(j)
      }else{
        const sample={id,i,seat:k,panel:r.panel,stratum:r.stratum,label:y,
          ref:t.ref,link:t.link,sources:[j],frontier:false,added:true,rescueAdded:true}
        lookup.set(id,sample)
        samples.push(sample);r.traces.push(y)
      }
    }
    const wins=r.traces.filter(y=>y.win)
    r.frontier=wins.filter(y=>!wins.some(t=>improves(y,t))).map(y=>y.hash)
    for(const h of r.frontier)lookup.get(identity(i,k,h)).frontier=true
    r.rescued=!!r.frontier.length
    panels.push(p)
    key=item.key;chain=p.source
  }
  const unresolved=records.filter(r=>!r.frontier.length).map(r=>[r.i,r.seat])
  const total={...before,attempts:records.reduce((s,r)=>s+r.attempts.length,0),unique:samples.length,
    wins:samples.filter(t=>t.label.win).length,solved:records.length-unresolved.length,
    rescued:records.filter(r=>r.rescued).length}
  const stats=panels.at(-1)?.stats??null
  if(stats)eq([stats.attempts,stats.unique,stats.wins,stats.rescued],
    [total.attempts-before.attempts,total.unique-before.unique,total.wins-before.wins,total.solved-before.solved])
  const summary={key,n:limit,stats,total,unresolved,complete:false}
  if(exists('summary')){
    const seal=get(root,'summary')
    if(seal.n===limit){eq(seal,{...summary,complete:true,chain});summary.complete=true}
  }
  function trace(id,sourceIndex=0){
    const t=lookup.get(id)
    assert.ok(t&&Number.isInteger(sourceIndex)&&sourceIndex>=0&&sourceIndex<t.sources.length)
    const r=seat(t.i,t.seat),a=r.attempts[t.sources[sourceIndex]]
    if(a.stream!=='rescue')return replay(r,a)
    const one=recorded(r,a,t.label)
    eq(evidence(one,r.seat),{purchases:a.purchases,economy:a.economy})
    return one
  }
  return {plan:spec,summary,records,samples,seat,trace,panels,pairs:old.pairs}
}
if(import.meta.main)console.log(JSON.stringify(status()))
