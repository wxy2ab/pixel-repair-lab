import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {view} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'

const eq=assert.deepEqual
export function openings({M,mask},m,data){
  const g=open(m.config),seats=[]
  try{
    eq([g.s.rng=g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,m.terrain,[]])
    for(const [off,[k,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round,r],[k,1,1])
      if(seats.length<=k){
        eq(k,seats.length)
        const v=g.view()
        v.config.seed=0
        const x=mask.wrap(s=>({next:()=>view(M,s)}))(v).next(v)
        eq([x.race,x.n,x.first],[m.config.races[k],m.players,+(k===0)])
        seats.push({x,off,prefix:digest(data.trace.slice(0,off))})
        if(seats.length===m.players)break
      }
      assert.ok(g.act(a))
    }
    eq(seats.length,m.players)
    return seats
  }finally{g.dispose()}
}
