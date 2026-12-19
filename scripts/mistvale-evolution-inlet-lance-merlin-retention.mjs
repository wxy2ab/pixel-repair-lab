// Offline SEARCH replay only. The caller owns receipt verification. This
// module takes no policy decisions and never writes back to the ledger.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {prior,same} from './mistvale-evolution-inlet-lance-merlin-field.mjs'

const eq=assert.deepEqual
const unit=(s,id)=>s.units.find(u=>u.id===id&&u.hp>0)
const surface=u=>!u.z&&!u.guard&&!u.transport&&u.hp>0
function kind(M,a,t,old){
  const rank=M.stats(a),gap=M.distance(a,t)
  if(rank.attacks.some(w=>!w.magic&&w.reach>=gap))return 'direct'
  const last=old?.get(a.id)
  if(gap<=rank.reach||gap>rank.reach+2*rank.mp||
    !rank.attacks.some(w=>!w.magic&&w.reach===rank.reach)||
    last?.side===a.side&&M.distance(last,t)<gap)return null
  return 'future'
}

// Recover the exact source IDs from the pre-command public view. In
// particular, a newly revealed archer is not a forecast made by escort.
function begin(M,v,e,old){
  const {action,round,offset,target,direct,future}=e
  const shield=action.id,t=unit(v,target),w=unit(v,shield)
  assert.ok(t&&w&&t!==w&&!t.side&&!w.side&&action.kind==='move'&&!action.z)
  const pos={...w,x:action.x,y:action.y,z:0}
  const map=M.mapOf(v),{tiles,w:width,h}=map.layers?.[0]??map
  const rows=v.fog?Array.from({length:h},(_,y)=>Array.from({length:width},(_,x)=>
    M.explored(v,{x,y,z:0})?tiles[y][x]:'m')):tiles
  const seen=v.units.filter(u=>surface(u)&&(!v.fog||M.explored(v,u)))
  const lanes={direct:[],future:[]}
  for(const a of seen){
    if(a.side<=0||!M.canScreen(a,t,pos)||!M.sight(v,a,t,rows)||
      seen.some(u=>!u.side&&M.canScreen(a,t,u)))continue
    const k=kind(M,a,t,old)
    if(k==='direct'||k==='future'&&(t.acted||t.mp<M.stats(t).mp))lanes[k].push(a.id)
  }
  eq([lanes.direct.length,lanes.future.length],[direct,future],'Screen sources disagree with the logged proposal')
  assert.ok(direct+future>0)
  return {lanes,pos,original:{x:t.x,y:t.y,z:t.z??0},row:{
    round,offset,shield,target,direct,future,proposed:e.proposed?.kind??null,
    shieldMoved:false,targetMoved:false,nextSeat:null,nextOffset:null,
    directHeld:null,futureHeld:null,retained:null,removedThreats:null,
    shieldAttacks:0,targetAttacks:0,shieldDamage:0,targetDamage:0,
    screened:0,soleScreened:0,screenedHits:0
  }}
}

// The physical hot seat has just rotated, while unit IDs stay constant.
// Retention is measured before the first opposing order, not when the
// shooter eventually fires. Track killed threats separately from movement.
function boundary(M,s,q,k,offset){
  const {lanes,row}=q,t=unit(s,row.target),w=unit(s,row.shield)
  row.nextSeat=k;row.nextOffset=offset
  row.removedThreats=0
  for(const type of ['direct','future']){
    let held=0
    for(const id of lanes[type]){
      const a=unit(s,id)
      if(!a){row.removedThreats++;continue}
      if(!t||!w||!M.canScreen(a,t,w)||!M.sight(s,a,t))continue
      const now=kind(M,a,t)
      if(now&&(type==='future'||now==='direct'))held++
    }
    row[type+'Held']=held
  }
  row.retained=!!(row.directHeld+row.futureHeld)
}

// Count a screen only on a real opponent weapon exchange with at least
// one outgoing strike. A second protector means credit is shared. Neither
// the modifier nor the damage observed here estimates HP saved.
function defense(M,s,row,a){
  if(a.kind!=='attack'||a.target!==row.target)return null
  const shooter=unit(s,a.id),t=unit(s,row.target),w=unit(s,row.shield)
  if(!w||!t||!shooter||!M.canScreen(shooter,t,w))return null
  const shot=M.preview(s,a.id,a.target,a.attack)?.attacker
  if(!shot?.tactics.some(x=>x.label.en==='Screen'))return null
  return {sole:!s.units.some(u=>u!==w&&M.canScreen(shooter,t,u))}
}
function attacks(row,a,events,cover){
  if(a.kind!=='attack'&&a.kind!=='skill')return
  for(const key of ['shield','target']){
    const id=row[key]
    if(a.kind==='attack'&&a.target===id)row[key+'Attacks']++
    const strikes=events.filter(t=>t.id===a.id&&t.target===id&&
      (t.kind==='strike'||t.kind==='skill')&&t.damage!=null)
    for(const t of strikes)row[key+'Damage']+=t.damage
    if(key==='target'&&cover&&strikes.length){
      row.screened++;row.soleScreened+=+cover.sole
      row.screenedHits+=strikes.filter(t=>t.damage>0).length
    }
  }
}

// Only the prefix through the final intervention's opposing cycle is
// needed. Timing uses physical seats so skipped seats and wraps count once.
export function retention({M},m,one,seat,create=open){
  const {trace,combat,terrain}=one.data
  // Older experiments could ask a hybrid unit to screen its own previous
  // position. Such orders did not establish a two-unit formation.
  const orders=one.orders[seat].filter(e=>e.stage==='command/merlin-company'&&e.kind==='shield'&&
    e.action.id!==e.target)
  if(!orders.length)return []
  const at=new Map(),history=new Map(),need=new Set(),rows=[]
  for(const e of orders){
    eq(trace[e.offset],[seat,e.round,e.action])
    assert.ok(!at.has(e.offset))
    at.set(e.offset,e);need.add(e.round-1)
  }
  const n=m.players??m.config.sides,g=create(m.config)
  try{
    g.s.rng=g.s.rng>>>0
    if(combat!=null)eq(g.s.rng,combat)
    if(terrain!=null)eq(m.terrain,terrain)
    let q=null
    for(const [offset,[k,r,a]] of trace.entries()){
      if(q&&(r-q.row.round)*n+k-seat>=n)q=null
      if(!q&&rows.length===orders.length)break
      eq([g.side,g.s.round,g.s.phase],[k,r,'playing'])
      if(k===seat&&need.delete(r))history.set(r,prior(M,g.view()))
      const e=at.get(offset)
      if(e){
        assert.ok(!q,'At most one company insertion per turn')
        q=begin(M,g.view(),e,history.get(r-1))
        rows.push(q.row)
      }
      const reply=q&&k!==seat
      if(reply&&q.row.nextSeat===null)boundary(M,g.s,q,k,offset)
      const cover=reply?defense(M,g.s,q.row,a):null
      const events=g.act(a)
      assert.ok(events)
      if(reply)attacks(q.row,a,events,cover)
      else if(q){
        const w=unit(g.s,q.row.shield),t=unit(g.s,q.row.target)
        if(e)assert.ok(w&&same(w,q.pos))
        if(w&&!same(w,q.pos))q.row.shieldMoved=true
        if(t&&!same(t,q.original))q.row.targetMoved=true
      }
    }
    eq(rows.length,orders.length)
    return rows
  }finally{g.dispose()}
}
