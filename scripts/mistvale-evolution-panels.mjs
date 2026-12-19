import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {rng} from './mistvale-v138-maps.mjs'

// Derive a reproducible default from the entire source-model digest.
// The existing V13 schedule accepts 1..2^31-2. The high bit belongs to
// the separate development and final benchmarks.
export function forkSeed(origin){
  assert.match(origin,/^[a-f0-9]{64}$/i,'Expected a SHA-256 model digest')
  const hash=createHash('sha256').update('mistvale-evolution-fork/').update(Buffer.from(origin,'hex')).digest()
  return 1+hash.readUInt32BE(0)%2147483646
}

const tight=c=>c.fog==='all'&&c.victory==='eliminate'&&
  ['actions','trade','build','train','craft'].every(k=>c.townLimits?.[k]===1)

export function opponents(jobs,stage){
  assert.ok(Number.isSafeInteger(stage)&&stage>=0)
  const ordered=jobs.toSorted((a,b)=>a.i-b.i)
  for(const [k,{i,seat,config:{sides}}] of ordered.entries()){
    assert.ok(Number.isSafeInteger(i)&&i>=0&&i!==ordered[k-1]?.i,'Expected unique job indices')
    assert.ok([2,3,4].includes(sides)&&Number.isInteger(seat)&&seat>=0&&seat<sides,'Invalid arena seat')
  }
  const random=rng(['evolution-opponents',stage,ordered[0]?.config.seed])
  // Shuffling before a stable partition randomizes each stratum. Alternating
  // across the boundary balances both strata and their shared physical seat.
  const groups=Map.groupBy(ordered,t=>t.config.sides+'/'+t.seat)
  const blocks=[...groups.values()].map(rows=>{
    const order=random.shuffle(rows).sort((a,b)=>+tight(b.config)-+tight(a.config))
    const strict=order.filter(r=>tight(r.config)).length%2
    return {order,seat:rows[0].seat,sides:rows[0].config.sides,strict,total:rows.length%2}
  })

  // Only the starting opponent in each block remains undecided. At most
  // 2+3+4 blocks give 512 orientations. Require parity overall and at each
  // seat number, then balance restriction and player-count margins.
  const count=2**blocks.length,offset=Math.floor(random.u()*count)
  const sign=(mask,k)=>mask&(1<<k)?1:-1
  let best
  for(let i=0;i<count;i++){
    const mask=i^offset,seats=[0,0,0,0]
    const totals=Array.from({length:4},()=>({strict:0,total:0}))
    for(const [k,b] of blocks.entries()){
      const direction=sign(mask,k)
      seats[b.seat]+=direction*b.total
      for(const group of [totals[0],totals[b.sides-1]]){
        group.strict+=direction*b.strict
        group.total+=direction*b.total
      }
    }
    if(Math.abs(totals[0].total)>1||seats.some(n=>Math.abs(n)>1))continue
    const cost=totals.reduce((s,{strict,total})=>s+strict**2+(total-strict)**2+total**2,0)
    if(!best||cost<best.cost)best={mask,cost}
  }
  const assigned=new Map()
  for(const [k,{order}] of blocks.entries())for(const [j,t] of order.entries())
    assigned.set(t.i,sign(best.mask,k)*(j%2?-1:1)>0?'champion':'v1312')
  return jobs.map(t=>({...t,rival:assigned.get(t.i)}))
}
