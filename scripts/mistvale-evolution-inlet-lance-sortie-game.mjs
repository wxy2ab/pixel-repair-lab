// First-turn interventions against frozen Shoal. Each physical seat has
// fresh memory. A test controller never claims a Shoal opening it skipped.
import assert from 'node:assert/strict'
import {existsSync,statfsSync} from 'node:fs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {compress} from './mistvale-evolution-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {launch} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {release,audit,divergence} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {verified,path} from './mistvale-evolution-cairn-arena.mjs'
import {old,view} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {player,plans} from './mistvale-evolution-inlet-ferry-economy-sprint.mjs'
import {sortie} from './mistvale-evolution-inlet-lance-sortie-policy.mjs'

const eq=assert.deepEqual
export function compete({M,mask,weights},m,seat,a){
  assert.ok(m.seats.includes(seat))
  assert.ok(!old.includes(a)||m.players===2)
  const factory=old.includes(a)?player(plans[a]):sortie(a)
  const g=open(m.config),group=domain(m.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,initial=g.view
    eq(digest(M.mapOf(initial()).tiles),m.terrain)
    g.view=()=>{const s=initial();s.config.seed=0;return s}
    const orders=m.seats.map(()=>[]),trace=[],openings=m.seats.map(()=>null)
    let observed=null
    const players=m.seats.map(k=>{
      const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
      const ctx={fallback:base,notify:e=>{
        assert.ok(typeof e?.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=e=>{
        if(e?.stage!=='routing'||e.window!=='opening')return
        eq(openings[k],null)
        openings[k]=e.arm
      }
      const start=k===seat?factory(M,ctx,base,record):launch(M,ctx,base,record,weights,group)
      return mask.wrap(checked(M,ctx,v=>{
        if(k===seat&&!observed)observed={off:trace.length,x:view(M,v)}
        const turn=start(v)
        if(k!==seat)assert.ok(openings[k]!==null)
        return turn
      },()=>assert.fail('Illegal order')))
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      eq([v.config.seed,v.seat,v.side],[0,k,0])
      trace.push([k,v.round,a])
    })
    eq(digest(weights),release)
    return {data:{terrain:m.terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations:[],openings,observed}
  }finally{g.dispose()}
}
export function trial(rt,m,ref,seat,a,opening,d,key,mode){
  const fresh=!existsSync(path(d,m,seat,a))
  if(fresh){
    assert.ok(mode==='run')
    const disk=statfsSync(d)
    assert.ok(disk.bavail*disk.bsize>5*1024**3)
    const one=compete(rt,m,seat,a),receipt=audit(rt,m,one,seat)
    const request=digest([key,m.i,m.terrain,seat,a])
    compress(path(d,m,seat,a),{request,one,receipt,link:digest([request,one,receipt])})
  }
  const {one,link,receipt}=verified(d,key,m,seat,a)
  if(!fresh)eq(audit(rt,m,one,seat),receipt)
  if(mode==='replay')eq(digest(compete(rt,m,seat,a)),digest(one))
  eq(one.observed,{off:opening.off,x:opening.x})
  eq([receipt.repairs,one.data.repairs],[0,[]])
  eq(digest(one.data.trace.slice(0,opening.off)),opening.prefix)
  for(const k of m.seats)if(k!==seat&&one.openings[k]!==null)eq(one.openings[k],ref.openings[k])
  const off=divergence(ref.data,one.data,seat)
  assert.ok(off===null||off>=opening.off)
  const orders=one.orders[seat]
  for(const t of orders)eq(one.data.trace[t.offset],[seat,t.round,t.action])
  return {y:terminal(one.data,seat),link,off,issued:orders.length}
}
