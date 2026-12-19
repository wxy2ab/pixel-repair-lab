// SEARCH only. The requested policy is fixed before opening the match.
// Each seat receives its own live, masked first view and private memory.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {check} from './mistvale-evolution-toll-eval-control.mjs'
import {validate} from './mistvale-evolution-tideline-base.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {controller} from './mistvale-evolution-inlet-roster.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'
import {observe,launch} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {board} from './mistvale-evolution-inlet-shoal-board-view.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'

const eq=assert.deepEqual
const arms=['base','guild','line','caravan','foundry']
function validateRequest(weights,m,seat,arm){
  validate([m],'search')
  assert.ok(m.split===undefined||m.split==='search')
  assert.ok(Number.isSafeInteger(m.config.seed))
  assert.ok([1,2,3,4].includes(m.config.townLimits?.actions),'Expected limited town actions')
  assert.ok([2,3,4].includes(m.players)&&m.seats.length===m.players&&m.seats.includes(seat))
  assert.ok(arms.includes(arm),'Invalid market opening')
  eq(digest(weights),release)
}
function verifyRoutes(weights,m,one,seat,arm,x){
  const c=scene(m.config,seat)
  assert.ok(x&&Object.keys(x).length&&Object.values(x).every(Number.isFinite))
  eq(one.market,{seat,c,x,arm,incumbent:pick(weights,c)})
  eq(one.openings,m.seats.map(k=>k===seat?arm:pick(weights,scene(m.config,k))))
}
export function marketGame({M,mask,weights},m,seat,arm){
  validateRequest(weights,m,seat,arm)
  const group=domain(m.config),g=open(m.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(digest(M.mapOf(view()).tiles),m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=m.seats.map(()=>[]),openings=m.seats.map(()=>null)
    let market
    const players=m.seats.map(k=>{
      const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
      const ctx={fallback:base,notify:e=>{
        assert.ok(e&&typeof e.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=e=>{
        if(e?.stage!=='routing'||e.window!=='opening')return
        eq(openings[k],null)
        eq(e.c,scene(m.config,k))
        eq([e.round,e.arm],[1,k===seat?arm:pick(weights,e.c)])
        openings[k]=e.arm
      }
      // Never run the incumbent on the candidate's behalf, even when
      // its predicted arm happens to be the one requested for this game.
      let start=k===seat?null:launch(M,ctx,base,record,weights,group)
      return mask.wrap(checked(M,ctx,v=>{
        eq([v.config.seed,v.seat,v.side],[0,k,0])
        if(!start){
          eq(k,seat)
          const c=observe(v)
          eq(c,scene(m.config,k))
          market={seat,c,x:board(M,v),arm,incumbent:pick(weights,c)}
          record({stage:'routing',window:'opening',round:v.round,arm,c})
          start=controller(group,arm,{player:weights.player,model:weights.selector})(M,ctx,base,record)
        }
        const turn=start(v)
        assert.ok(openings[k]!==null,'Missing opening')
        return turn
      },()=>assert.fail('Invalid order')))
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      eq([v.config.seed,v.seat,v.side],[0,k,0])
      trace.push([k,v.round,a])
    })
    eq(digest(weights),release)
    const one={data:{terrain:m.terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations:[],openings,market}
    verifyRoutes(weights,m,one,seat,arm,market?.x)
    return one
  }finally{g.dispose()}
}

export function auditMarket({M,mask,weights},m,one,seat,arm){
  validateRequest(weights,m,seat,arm)
  eq(one.data.repairs,[])
  eq(one.calls,m.seats.map(()=>null))
  eq(one.observations,[])
  eq(one.orders.length,m.players)
  // Recover the board just before this seat's first order, including
  // earlier players' moves. No controller decisions are made in replay.
  const views=first(M,mask,m,one.data)
  eq(views.size,m.players)
  verifyRoutes(weights,m,one,seat,arm,views.get(seat)?.x)
  const proof=check(M,m,one,seat)
  eq(proof.repairs,0)
  return proof
}
