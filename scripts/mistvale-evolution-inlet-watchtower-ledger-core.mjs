// Only seats that lost every original opening belong in this ledger.
// Count a replay once per seat even if several strategies emitted it.
import assert from 'node:assert/strict'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'

const eq=assert.deepEqual
export const id=t=>t.i+'/'+t.seat
const hex=/^[0-9a-f]{64}$/
const old=['coverage','jetty']
const current=['project','trial']

export function checked(m,seat,item,link,y){
  const {one:{data},receipt}=item
  assert.ok(Number.isInteger(m.config.seed)&&m.config.seed>0&&m.config.seed<0x80000000&&m.seats.includes(seat))
  assert.match(link,hex)
  eq([item.link??item.seal,data.terrain,data.combat,data.repairs,receipt.repairs,receipt.hash,receipt.n],
    [link,m.terrain,m.config.seed,[],0,data.hash,data.trace.length])
  eq(terminal(data,seat),y)
  return data
}

export function target(m,seat,scope,base){
  assert.ok(['fixed','extra'].includes(scope)&&m.seats.includes(seat)&&base.win===false)
  return {i:m.i,terrain:m.terrain,players:m.players,seat,scope,base,wins:[]}
}
export function win(row,m,seat,y,proof){
  eq([row.i,row.terrain,row.players,row.seat,y.winner,y.timeout,y.win],[m.i,m.terrain,m.players,seat,seat,false,true])
  assert.ok(old.includes(proof.source)||current.includes(proof.source))
  assert.match(proof.link,hex)
  assert.match(y.hash,hex)
  let w=row.wins.find(q=>q.y.hash===y.hash)
  if(!w){w={y,proofs:[]};row.wins.push(w)}
  eq(w.y,y)
  if(!w.proofs.some(t=>digest(t)===digest(proof)))w.proofs.push(proof)
}

export function stats(rows){
  const seats=new Set(),terrains=new Map(),ids=new Map()
  for(const t of rows){
    assert.ok(!seats.has(id(t)))
    seats.add(id(t))
    eq(terrains.get(t.i)??t.terrain,t.terrain)
    eq(ids.get(t.terrain)??t.i,t.i)
    terrains.set(t.i,t.terrain)
    ids.set(t.terrain,t.i)
  }
  const has=(t,sources)=>t.wins.some(w=>w.proofs.some(p=>sources.includes(p.source)))
  const previous=rows.filter(t=>has(t,old)),recent=rows.filter(t=>has(t,current))
  const solved=rows.filter(t=>t.wins.length),pending=rows.filter(t=>!t.wins.length)
  const maps=rs=>new Set(rs.map(t=>t.i)).size
  const added=recent.filter(t=>!has(t,old)).map(id)
  eq(previous.length+added.length,solved.length)
  const traces=solved.flatMap(t=>t.wins),proofs=traces.flatMap(w=>w.proofs)
  return {seats:seats.size,maps:terrains.size,previous:previous.length,
    project:rows.filter(t=>has(t,['project'])).length,trial:rows.filter(t=>has(t,['trial'])).length,
    watchtower:recent.length,alsoPrevious:recent.filter(t=>has(t,old)).map(id),added,
    solved:solved.length,pending:pending.length,mapsWithWin:maps(solved),mapsWithPending:maps(pending),
    mapsFullySolved:terrains.size-maps(pending),proofs:proofs.length,traces:traces.length}
}
