// Observe the end of the player's activation before the engine actually
// refreshes the next player. Labels are joined later, by physical seat.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'

export function credit(p,actor,action,events,alive){
  if(!p||p.seat===actor)return
  if(action.kind==='attack'&&action.target===p.id)p.orders++
  for(const e of events){
    if(e.target!==p.id||!(e.damage>0)||!['strike','skill'].includes(e.kind))continue
    p.damage+=e.damage;p.strikes+=+(e.kind==='strike');p.skills+=+(e.kind==='skill')
  }
  if(!alive)p.killed=1
}
export function replayEnds(M,mask,map,data,observe,from=6,to=14){
  const g=open(map.config),rows=[],pending=new Map()
  try{
    assert.deepEqual([map.config.victory,g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],
      ['leaders',data.combat,map.terrain,[]])
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      if(round>to+1)break
      assert.deepEqual([g.side,g.s.round],[seat,round])
      pending.delete(seat)
      if(round>to&&!pending.size)break
      if(round>=from&&round<=to&&a.kind==='end'){
        const v=g.view()
        v.config.seed=0
        const id=v.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)?.id
        if(id!==undefined){
          const x=mask.wrap(live=>({next:()=>observe(M,live)}))(v).next(v)
          if(x){
            const p={i:map.i,seat,round,offset,id,x,damage:0,strikes:0,skills:0,orders:0,killed:0}
            rows.push(p);pending.set(seat,p)
          }
        }
      }
      const events=g.act(a)
      assert.ok(events)
      for(const [k,p] of pending){
        if(k===seat)continue
        const alive=g.s.units.some(u=>u.id===p.id&&u.hp>0)
        credit(p,seat,a,events,alive)
        if(!alive)pending.delete(k)
      }
    }
    return rows
  }finally{g.dispose()}
}
