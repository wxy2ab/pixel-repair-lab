// Lightweight reader. Neither opening this catalogue nor verifying a
// recorded trajectory imports the game, controls an AI, or writes files.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {join} from 'node:path'
import {home,get,digest} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
export const root=join(home,'../inlet-advance-retry-index')
export const revisions=Object.freeze({
  'outlook-flow':'594f7577c794399dcc6482905b2fc90fe284961c6f4dcae5d11bcf15ffcdd967',
  'outlook-confirm':'7f7592d4d0f950248df2a5df778861395795227d3dbcc97b4ad5191cd6e8c95d',
  'outlook-revisit':'e9b98264c665741ede68c101b2773bb51500d5e99718744a7dff42f00947df99',
  'outlook-retry':'18dd97363300e98ca1a1cb158e7eaa54f651138db5725bb308c512abb4c85411',
  'advance-pilot':'1b100db2da5bede6eec54ae62c4caa447b113816299c4f0ce4b3b85e6326499b'
})
export function identity(i,seat,hash){
  assert.ok(Number.isSafeInteger(i)&&i>=0&&[0,1].includes(seat))
  assert.match(hash,/^[a-f0-9]{64}$/)
  return i+'/'+seat+'/'+hash
}
export function checkMap(m){
  eq([m.config.sides,m.players,m.seats,m.config.victory,m.index],[2,2,[0,1],'leaders',Math.floor(m.i/36)])
  assert.ok(m.index>=12017&&m.index<=12024&&m.config.townLimits.actions>0&&
    Number.isInteger(m.config.seed)&&m.config.seed>0&&m.config.seed<0x80000000,'Expected a SEARCH map')
}
export function gameFile({map,i,seat},{ref}){
  checkMap(map)
  eq([i,seat===0||seat===1],[map.i,true])
  const [type,revision,...rest]=ref.dir.split('/')
  assert.ok(Object.hasOwn(revisions,type)&&revision===revisions[type],'Unrecognized SEARCH archive')
  const suffix=rest.join('/')
  if(type==='advance-pilot')assert.match(suffix,/^case-\d+$/)
  else if(type==='outlook-retry')assert.match(suffix,/^seat-\d+$/)
  else if(type==='outlook-revisit')assert.match(suffix,/^block-[1-6]\/route-\d+$/)
  else assert.match(suffix,/^block-[1-6]\/\d+(?:\/seat-[01])?$/)
  assert.match(ref.arm,/^[a-z0-9-]+$/)
  assert.ok(ref.actor===seat||ref.actor===null&&ref.arm==='base')
  return join(home,ref.dir,'games',[i,ref.actor??'all',ref.arm].join('-')+'.json.gz')
}
export function replay(record,t){
  const {map,seat}=record,{ref,link,hash}=t
  const item=JSON.parse(gunzipSync(readFileSync(gameFile(record,t))))
  const {request,one,receipt}=item,{data:d}=one
  eq(request,digest([ref.key,map.i,map.terrain,ref.actor,ref.arm]))
  eq([item.link,digest([request,one,receipt])],[link,link])
  eq([d.terrain,d.combat,d.hash,d.repairs,receipt.hash,receipt.n,receipt.repairs],
    [map.terrain,map.config.seed,hash,[],hash,d.trace.length,0])
  const counts=[0,0],h=createHash('sha256')
  for(const action of d.trace){
    assert.ok(action[0]===0||action[0]===1)
    counts[action[0]]++
    h.update(JSON.stringify(action)+'\n')
  }
  eq(h.digest('hex'),hash)
  const r=d.result
  eq(counts,r.commands)
  eq({hash,win:r.winner===seat,winner:r.winner,timeout:r.reason==='timeout',
    rounds:r.rounds,losses:r.losses[seat],actions:d.trace.length},record.traces.find(y=>y.hash===hash))
  for(const e of one.orders[seat])eq(d.trace[e.offset],[seat,e.round,e.action])
  return one
}
export function readIndex(key){
  const plan=get(root,'plan'),summary=get(root,'summary'),{key:stamp,...stats}=summary
  if(key!==undefined)eq(stamp,key)
  const records=get(root,'records'),samples=get(root,'samples'),pairs=get(root,'pairs')
  eq([plan.split,plan.usage,plan.revisions,stamp,plan.stats,plan.records,plan.samples,plan.pairs],
    ['search','offline-only',revisions,digest(plan),digest(stats),digest(records),digest(samples),digest(pairs)])
  const bySeat=new Map(),byId=new Map()
  for(const r of records){
    checkMap(r.map)
    eq(r.i,r.map.i)
    bySeat.set(r.i+'/'+r.seat,r)
  }
  eq(bySeat.size,192)
  for(const t of samples){
    eq(t.id,identity(t.i,t.seat,t.label.hash))
    const r=bySeat.get(t.i+'/'+t.seat)
    eq(t.sources,r.attempts.flatMap((a,j)=>a.hash===t.label.hash?[j]:[]))
    eq(t.label,r.traces.find(y=>y.hash===t.label.hash))
    eq(t.sources.map(j=>r.attempts[j].weight),t.sources.map((_,j)=>Number(j===0)))
    byId.set(t.id,t)
  }
  eq([byId.size,samples.length],[samples.length,stats.total.unique])
  function seat(i,k){
    const r=bySeat.get(i+'/'+k)
    assert.ok(r,'Seat outside catalogue')
    return r
  }
  function trace(id,source=0){
    const t=byId.get(id)
    assert.ok(t&&Number.isInteger(source)&&source>=0&&source<t.sources.length)
    const r=seat(t.i,t.seat)
    return replay(r,r.attempts[t.sources[source]])
  }
  return {plan,summary,records,samples,pairs,seat,trace}
}
if(import.meta.main)console.log(JSON.stringify(readIndex().summary))
