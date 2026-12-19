// Read sealed whole SEARCH blocks without importing the game runtime.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {home,alive,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const eq=assert.deepEqual
export const root=join(home,'../inlet-bastion-index')
export const dirs=Object.freeze({
  flow:join(home,'advance-flow','3c93f83631098a8131f3455a865642ccb1f5e74025c36c0fce166d84ce2cb87b'),
  cover:join(home,'advance-cover','bf848d756c3ee0d37afa28e246541dc843b3639eff0631bf82e28e2c68fbfec1'),
  revisit:join(home,'../inlet-advance-revisit','a6b99110beb23ae559379dc9e6d51e7ab27218fb419b4ba0a804dca311ba2c8f')
})
export const chains=Object.freeze({
  flow:'5b090d4e7e1f813e772ab0d9a1024336b310d1f17d7f418dd84fa7a6de4c1b70',
  cover:'439e657d2ef04385d1771a42b07cbdeae06b6041971ed7735e0a05b7a6c3b5af',
  revisit:'c07873c988f28b1aec5af0b4f1700e99b3c439de17a1e44d5e169be408a20916'
})
const revision=digest(['','-follow'].map(k=>readFileSync(new URL(
  './mistvale-evolution-inlet-bastion-index'+k+'.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')))
export const spec={split:'search',usage:'offline-only',revision,chains,blocks:6,
  bank:'6f907dc3ea00350f61682b952493b21209c0754ef248f9b36352e6c1b5e07a33',
  selection:{flow:'public-wave',cover:'all-seats-round-4',revisit:'winning-flow-trajectories'}}
const count=(rows,f)=>rows.filter(f).length
const idOf=(r,h)=>r.i+'/'+r.seat+'/'+h
const exists=(d,k)=>existsSync(join(d,k+'.json'))
export function latest(d=root){
  let b=0
  while(b<6&&exists(d,(d===root?'block-':'closed-')+(b+1)))b++
  return b
}
export function checkMap(m){
  eq([m.players,m.seats,m.index,m.config.victory,m.config.sides],[2,[0,1],Math.floor(m.i/36),'leaders',2])
  assert.ok(Number.isSafeInteger(m.i)&&m.index>=12025&&m.index<=12028&&m.config.townLimits.actions>0&&
    Number.isInteger(m.config.seed)&&m.config.seed>0&&m.config.seed<0x80000000,'Expected an Advance SEARCH duel')
  assert.match(m.terrain,/^[0-9a-f]{64}$/)
}
export function replayPath({map,i,seat,b},t){
  checkMap(map)
  eq(i,map.i)
  assert.ok([0,1].includes(seat)&&Number.isInteger(b)&&b>=1&&b<=6)
  const {stream,key,arm,actor,route}=t.ref
  assert.ok(Object.hasOwn(dirs,stream))
  assert.match(key,/^[a-f0-9]{64}$/)
  const dir=join(dirs[stream],'block-'+b)
  let folder
  if(stream==='revisit'){
    assert.ok(Number.isSafeInteger(route)&&route>0&&actor===seat)
    assert.match(arm,/^try-[1-9]\d*$/)
    folder=join(dir,'route-'+route)
  }else{
    if(stream==='flow')assert.match(arm,/^(?:base|previous|(?:later-)?(?:together|sprint))$/)
    else assert.match(arm,/^(?:guard|evade)-(?:early|late)$/)
    eq(actor,arm==='base'?null:seat)
    folder=join(dir,String(i),actor===null?'':'seat-'+seat)
  }
  return join(folder,'games',[i,actor??'all',arm].join('-')+'.json.gz')
}
// This is the immutable receipt written by runOne. Rehash every command
// and reconcile the physical seat's orders, without executing the game.
export function replay(r,t){
  const {request,link,one,receipt}=JSON.parse(gunzipSync(readFileSync(replayPath(r,t))))
  const {map,seat}=r,{arm,key,actor}=t.ref,{data:d}=one
  eq(request,digest([key,r.i,map.terrain,actor,arm]))
  eq([link,digest([request,one,receipt])],[t.link,t.link])
  eq([d.terrain,d.combat,d.hash,d.repairs,receipt.hash,receipt.repairs,receipt.n],
    [map.terrain,map.config.seed,t.hash,[],t.hash,0,d.trace.length])
  const h=createHash('sha256'),counts=[0,0]
  for(const a of d.trace){
    assert.ok([0,1].includes(a[0])&&Number.isSafeInteger(a[1]))
    counts[a[0]]++
    h.update(JSON.stringify(a)+'\n')
  }
  const f=d.result
  eq([h.digest('hex'),counts],[t.hash,f.commands])
  eq(r.traces.find(y=>y.hash===t.hash),{hash:t.hash,winner:f.winner,win:f.winner===seat,
    timeout:f.reason==='timeout',rounds:f.rounds,losses:f.losses[seat],actions:d.trace.length})
  for(const e of one.orders[seat])eq(d.trace[e.offset],[seat,e.round,e.action])
  return one
}
export function samplesFor(records){
  const samples=[]
  for(const r of records){
    const {i,seat,b,attempts,traces}=r
    checkMap(r.map)
    eq([i,attempts[0].ref.arm],[r.map.i,'base'])
    const hashes=[...new Set(attempts.map(t=>t.hash))]
    eq(hashes,traces.map(t=>t.hash))
    const wins=traces.filter(y=>y.win),base=traces[0]
    eq([r.original,r.rescued,r.improved,r.frontier],[base.win,!base.win&&!!wins.length,
      base.win&&wins.some(y=>improves(base,y)),wins.filter(y=>!wins.some(z=>improves(y,z))).map(y=>y.hash)])
    for(const label of traces){
      const {hash}=label,sources=attempts.flatMap((a,j)=>a.hash===hash?[j]:[])
      const first=attempts[sources[0]]
      eq(sources.map(j=>attempts[j].weight),sources.map((_,j)=>Number(j===0)))
      samples.push({id:idOf(r,hash),i,seat,b,ref:first.ref,link:first.link,sources,label,
        frontier:r.frontier.includes(hash),paired:sources.some(j=>attempts[j].ref.stream!=='revisit')})
    }
  }
  eq(new Set(samples.map(t=>t.id)).size,samples.length)
  return samples
}
export function statistics(records,samples,pairs,routes){
  const unresolved=records.filter(r=>!r.frontier.length).map(t=>[t.i,t.seat])
  const attempts=records.flatMap(t=>t.attempts)
  const total={maps:new Set(records.map(r=>r.i)).size,seats:records.length,attempts:attempts.length,
    files:new Set(attempts.map(t=>t.link)).size,unique:samples.length,wins:count(samples,t=>t.label.win),
    original:count(records,r=>r.original),solved:records.length-unresolved.length,
    rescued:count(records,r=>r.rescued),improved:count(records,r=>r.improved)}
  const byStream={}
  for(const name of Object.keys(dirs)){
    const ts=attempts.filter(t=>t.ref.stream===name)
    byStream[name]={attempts:ts.length,added:count(ts,t=>t.weight),
      addedWins:count(samples,t=>t.ref.stream===name&&t.label.win)}
  }
  const paired={cover:count(pairs,p=>p.stream==='cover'),wave:count(pairs,p=>p.stream==='flow'),
    rescuedByFlow:count(records,r=>r.flow.rescued),additionalCoverRescues:count(records,r=>!r.flow.solved&&r.rescued),
    improvedByFlow:count(records,r=>r.flow.improved),additionalCoverImprovements:count(records,r=>r.paired.improved&&!r.flow.improved)}
  const revisit={routes:routes.length,tried:count(routes,t=>t.attempts.length),
    improvedRoutes:count(routes,t=>t.hits>0),multiple:count(routes,t=>t.hits>1),
    accepted:count(attempts,a=>a.accepted),seats:count(records,r=>r.attempts.some(t=>t.accepted)),
    additionalOriginalImprovements:count(records,r=>r.improved&&!r.paired.improved),
    betterThanPairedFrontier:count(records,r=>r.traces.some(y=>r.paired.frontier.some(
      h=>improves(r.traces.find(t=>t.hash===h),y))))}
  eq(total.rescued,paired.rescuedByFlow+paired.additionalCoverRescues)
  eq(total.improved,paired.improvedByFlow+paired.additionalCoverImprovements+revisit.additionalOriginalImprovements)
  return {total,byStream,paired,revisit,unresolved}
}
export function pageAt(b){
  assert.ok(Number.isInteger(b)&&b>=1&&b<=6)
  const {page,key}=get(root,'block-'+b)
  eq([page.b,key],[b,digest(page)])
  return {page,key}
}
export function status(){
  const n=latest(),t=n?pageAt(n):null
  const upstream=Object.fromEntries(Object.entries(dirs).map(([k,d])=>[k,latest(d)]))
  const key=t?.key??digest(spec),complete=n===6&&exists(root,'summary')
  if(exists(root,'plan'))eq(get(root,'plan'),spec)
  if(complete)eq(get(root,'summary').key,key)
  return {n,key,upstream,complete,following:alive(root),stats:t?.page.stats??null}
}
export function readIndex(n=latest(),expectedKey){
  assert.ok(Number.isInteger(n)&&n>=1&&n<=6)
  eq(get(root,'plan'),spec)
  let key=digest(spec),prior=chains,stats
  const records=[],pairs=[],routes=[],samples=[],blocks=[],bySeat=new Map()
  for(let b=1;b<=n;b++){
    const t=pageAt(b),p=t.page
    eq([p.previous,p.start,p.records.length],[key,prior,16])
    eq(p.samples,samplesFor(p.records))
    for(const [j,r] of p.records.entries()){
      eq([r.b,r.seat,r.map.slot],[b,j%2,Math.floor(j/2)])
      if(j%2)eq(r.map,p.records[j-1].map)
      bySeat.set(r.i+'/'+r.seat,r)
    }
    records.push(...p.records);pairs.push(...p.pairs);routes.push(...p.routes);samples.push(...p.samples)
    stats=statistics(records,samples,pairs,routes)
    eq(stats,p.stats)
    eq([bySeat.size,new Set(records.map(t=>t.map.terrain)).size,new Set(records.map(t=>t.map.config.seed)).size],
      [b*16,b*8,b*8])
    blocks.push({b,key:t.key,chains:p.end,stats})
    prior=p.end;key=t.key
  }
  if(expectedKey!==undefined)eq(key,expectedKey)
  const complete=n===6&&exists(root,'summary'),summary={n,key,chains:prior,complete,...stats}
  if(complete)eq(get(root,'summary'),summary)
  const lookup=new Map(samples.map(t=>[t.id,t]))
  function seat(i,s){
    const r=bySeat.get(i+'/'+s)
    assert.ok(r,'Outside indexed SEARCH blocks')
    return r
  }
  function trace(id,sourceIndex=0){
    const t=lookup.get(id)
    assert.ok(t&&Number.isSafeInteger(sourceIndex)&&sourceIndex>=0&&sourceIndex<t.sources.length)
    const r=seat(t.i,t.seat)
    return replay(r,r.attempts[t.sources[sourceIndex]])
  }
  return {plan:spec,summary,blocks,records,samples,pairs,routes,seat,trace}
}
if(import.meta.main)console.log(JSON.stringify(status()))
