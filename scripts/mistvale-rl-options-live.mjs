// Portable dispatcher. In the published Shoal shell, call optionDecision
// immediately after pick and before emitting the opening event. The shell
// still owns the seat's observer, command checks and Grid actor.
import {board} from './mistvale-evolution-inlet-shoal-board-view.mjs'
import {family} from './mistvale-evolution-inlet-shoal-policy.mjs'

export function optionDecision(choose,model,M,v,c,fallback,onPick=()=>{},weights){
  if(!c||v.round!==1||v.side!==0)return fallback
  // Both projections are fresh, flat records. No view, opponent, engine
  // handle, archive key, or outcome is a predictor input.
  const config=Object.freeze({...c}),x=Object.freeze(board(M,v))
  const arm=x&&model!=null?choose(model,config,x,fallback)??fallback:fallback
  const arms=weights&&(c.slots?weights.town:weights.groups[family(c)]).arms
  if(typeof arm!=='string'||!arm||arms&&arm!=='base'&&!arms.includes(arm))
    throw Error('Unsupported opening arm')
  onPick(Object.freeze({seat:v.seat,c:config,x,arm,fallback}))
  return arm
}

// Injection keeps the browser path independent of the Node arena. Pass
// the same observe, pick and Grid actor used by the frozen Shoal launch.
export function optionsCore({observe,pick,actor},choose,weights,onPick=()=>{}){
  return (build,model)=>(M,ctx,base,record)=>{
    let turn
    return v=>{
      if(!turn){
        const c=observe(v)
        if(!c)turn=build(M,ctx,base,record)
        else{
          const group=[c.goal,c.slots?'limited':'open',c.n].join('/')
          const fallback=pick(weights,c)
          const arm=optionDecision(choose,model,M,v,c,fallback,e=>{
            record({stage:'routing',window:'opening',round:1,...e})
            onPick(e)
          },weights)
          turn=arm==='base'?base:actor(group,arm,{player:weights.player,model:weights.selector})(M,ctx,base,record)
        }
      }
      return turn(v)
    }
  }
}

// Native arena. ladder-arena-game.game asserts that the actual opening
// equals Shoal's prediction even for the replacement seat. Use optionsGame
// for R1 substitutions. Never report the fallback as a substituted arm.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {check} from './mistvale-evolution-toll-eval-control.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {actor,menu} from './mistvale-evolution-inlet-grid.mjs'
import {observe,launch} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {first} from './mistvale-evolution-inlet-shoal-board.mjs'
import {release} from './mistvale-evolution-inlet-ladder-arena-game.mjs'

const eq=assert.deepEqual
export function optionsAdapter(choose,weights,onPick=()=>{}){
  return optionsCore({observe,pick,actor},choose,weights,onPick)
}

export function optionsGame({M,mask,weights},m,seat=null,adapter=null,model=null){
  eq(m.seats,m.config.races.map((_,k)=>k))
  if(seat===null)eq([adapter,model],[null,null])
  else assert.ok(m.seats.includes(seat)&&typeof adapter==='function')
  eq(digest(weights),release)
  const group=domain(m.config),g=open(m.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(digest(M.mapOf(view()).tiles),m.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=m.seats.map(()=>[]),openings=m.seats.map(()=>null)
    const fallbacks=m.seats.map(()=>null)
    let choice=null
    const players=m.seats.map(k=>{
      const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
      const ctx={fallback:base,notify:e=>{
        assert.ok(e&&typeof e.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=e=>{
        if(e?.stage!=='routing'||e.window!=='opening')return
        eq(openings[k],null)
        eq([e.round,e.c],[1,scene(m.config,k)])
        const fallback=pick(weights,e.c)
        if(k===seat){
          eq([e.seat,e.fallback],[k,fallback])
          assert.ok(menu(group).includes(e.arm))
          choice={seat:k,c:e.c,x:e.x,arm:e.arm,fallback}
        }else eq(e.arm,fallback)
        openings[k]=e.arm
        fallbacks[k]=fallback
      }
      const build=(...args)=>launch(...args,weights,group)
      const driver=k===seat?adapter(build,structuredClone(model)):build
      const start=driver(M,ctx,base,record)
      return mask.wrap(checked(M,ctx,v=>{
        const t=start(v)
        assert.ok(openings[k]!==null,'Missing opening')
        return t
      },()=>assert.fail('Invalid order')))
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      eq([v.config.seed,v.seat,v.side],[0,k,0])
      trace.push([k,v.round,a])
    })
    eq(digest(weights),release)
    return {data:{terrain:m.terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations:[],openings,fallbacks,choice}
  }finally{g.dispose()}
}

// Verify the protected first view and both route fields independently of
// the game callback. Supply choose and model to check the decision as well.
export function auditOptions({M,mask,weights},m,one,seat=null,choose=null,model=null){
  eq(digest(weights),release)
  eq(one.data.repairs,[])
  eq(one.openings.length,m.players)
  eq(one.fallbacks.length,m.players)
  const views=first(M,mask,m,one.data)
  if(seat!==null)assert.ok(m.seats.includes(seat))
  if(seat===null||!views.has(seat))eq(one.choice,null)
  for(const k of m.seats){
    const c=scene(m.config,k),arm=one.openings[k]
    const fallback=views.has(k)?pick(weights,c):null
    eq(one.fallbacks[k],fallback)
    if(k!==seat||!views.has(k)){eq(arm,fallback);continue}
    const {x}=views.get(k)
    eq(one.choice,{seat:k,c,x,arm,fallback})
    assert.ok(menu(domain(m.config)).includes(arm))
    if(!x)eq(arm,fallback)
    else if(choose)eq(arm,model==null?fallback:choose(model,Object.freeze(c),Object.freeze(x),fallback)??fallback)
  }
  const proof=check(M,m,one,seat)
  eq(proof.repairs,0)
  return proof
}
