// Same controller construction for every physical seat. The only special
// input to a trial is the seat to replace. No baseline data reaches play.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {empty} from './mistvale-v13-auto-search.mjs'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {selectPolicy} from './mistvale-evolution-campaign-gate.mjs'
import {shared} from './mistvale-evolution-reactive-format.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {staged} from './mistvale-evolution-maneuver-stage.mjs'
import {windowOf} from './mistvale-evolution-sentry-policy.mjs'
import {preservation,constrained} from './mistvale-evolution-sentry-strike.mjs'

const clean=v=>{v.config.seed=0;return v}
const each=(config,fn)=>config.races.map((_,k)=>fn(k))
export function acceptance(t){
  if(!t)return false
  assert.equal(t.mode,t.price?.armed?'joint':false)
  return t.mode==='joint'
}
export function game(M,{policy,model},{config,terrain},seat=null){
  assert.equal(model.rule,'armed')
  assert.ok(seat===null||Number.isSafeInteger(seat)&&seat>=0&&seat<config.sides)
  const g=open(config)
  try{
    const combat=g.s.rng=g.s.rng>>>0
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    const board=g.view
    g.view=()=>clean(board())
    const trace=[],repairs=[],orders=each(config,()=>[]),calls=each(config,()=>null)
    const checks=each(config,()=>windowOf(M))
    const players=each(config,k=>{
      const brain={memory:{},weights:empty()},choose=selectPolicy({gate:true},shared(policy))
      const fallback=v=>adaptiveDriver(M,M.v1313Turn,v,brain,choose)
      const ctx={fallback,notify:e=>orders[k].push({offset:trace.length,...e})}
      const observe=e=>{
        assert.equal(calls[k],null)
        calls[k]={offset:trace.length,...e}
      }
      const driver=k===seat?constrained(M,ctx,model.intent,model.rule,observe):
        staged(M,ctx,model.intent,'both')
      return checked(M,ctx,driver,e=>repairs.push({...e,seat:k,offset:trace.length}))
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      const last=orders[k].at(-1)
      if(last?.offset===trace.length){
        assert.deepEqual(last.action,a)
        // Read-only probe of *all* opportunities until the first qualifying
        // pair on each seat. A refusal consumes the only vote, too.
        if(seat===null&&!calls[k]&&last.stage==='exchange'){
          const pick=checks[k](v,last)
          if(pick){
            assert.deepEqual(pick.prior,a)
            const price=preservation(M,v,pick)
            calls[k]={offset:trace.length,round:v.round,pick,mode:price?.armed?'joint':false,price}
          }
        }
      }
      trace.push([k,v.round,a])
    })
    return {data:{terrain,combat,trace,hash:traceHash(trace),result,repairs},orders,calls}
  }finally{g.dispose()}
}
export function integrity({config,terrain},record,seat=null){
  const {data,orders,calls}=record
  assert.equal(data.hash,traceHash(data.trace))
  assert.equal(data.terrain,terrain)
  assert.equal(data.combat>>>0,data.combat)
  assert.equal(orders.length,config.sides)
  assert.equal(calls.length,config.sides)
  for(const [k,list] of orders.entries()){
    let offset=-1
    for(const e of list){
      assert.ok(Number.isSafeInteger(e.offset)&&e.offset>offset)
      assert.deepEqual(data.trace[e.offset],[k,e.round,e.action])
      offset=e.offset
    }
    const d=calls[k]
    if(seat!==null&&k!==seat)assert.equal(d,null)
    if(d){
      const accepted=acceptance(d)
      const a=seat===k&&accepted?d.pick.fire:d.pick.prior
      assert.deepEqual(data.trace[d.offset],[k,d.round,a])
      assert.equal(list.find(t=>t.offset===d.offset)?.stage,seat===k&&accepted?'fire':'exchange')
    }
    if(k!==seat||!acceptance(d))assert.ok(list.every(t=>!['fire','cover'].includes(t.stage)))
  }
}
export function paired(base,trial,seat){
  const d=base.calls[seat]
  assert.equal(acceptance(d),!!trial,'Reuse only for no opportunity or a rejected first offer')
  if(!trial)return
  assert.deepEqual(trial.calls[seat],d)
  assert.equal(base.data.combat,trial.data.combat)
  assert.equal(base.data.terrain,trial.data.terrain)
  const before=list=>list.filter(t=>t.offset<d.offset)
  assert.deepEqual(before(base.data.repairs),before(trial.data.repairs))
  for(const [k,list] of base.orders.entries())assert.deepEqual(before(list),before(trial.orders[k]))
  assert.deepEqual(base.data.trace.slice(0,d.offset),trial.data.trace.slice(0,d.offset))
  const {fire,attack,guard}=d.pick,shot=d.offset+Number(fire.kind==='move')
  assert.deepEqual(trial.data.trace[d.offset],[seat,d.round,fire])
  assert.deepEqual(trial.data.trace[shot],[seat,d.round,attack])
  const actions=trial.orders[seat]
  assert.equal(actions.filter(e=>e.stage==='fire').length,1)
  const covers=actions.filter(e=>e.stage==='cover')
  assert.ok(covers.length<=1)
  if(covers.length){
    assert.equal(covers[0].offset,shot+1)
    assert.deepEqual(trial.data.trace[shot+1],[seat,d.round,guard])
  }
}

// Reconstruct the deployed guard decision on the unmodified public frame.
// A null fallback only marks the end of the custom prefix. The original
// fallback has no access to the new guard controller or its state. The
// staged driver cannot emit further custom commands once fallback starts.
function probes(M,model,config){
  const stops=each(config,()=>({calls:0,turns:0,custom:0,vote:null}))
  const engines=each(config,k=>{
    const state=stops[k]
    let current,round,driver,done,event
    const ctx={fallback:()=>({next:()=>null}),notify:e=>{event=e}}
    const start=constrained(M,ctx,model.intent,model.rule,e=>{
      assert.equal(state.vote,null)
      state.vote={offset:current,...e}
    })
    return (g,j,r,actual,order,absent)=>{
      if(absent||acceptance(state.vote))return
      if(round!==r){round=r;state.turns++;driver=null;done=false}
      if(done){assert.equal(order,undefined);return}
      current=j
      const v=clean(g.view())
      driver??=start(v)
      event=null
      const a=driver.next(v)
      state.calls++
      if(acceptance(state.vote)){
        assert.deepEqual(a,state.vote.pick.fire)
        assert.deepEqual(actual,state.vote.pick.prior)
        assert.equal(order.stage,'exchange')
      }else if(!a){
        assert.equal(order,undefined)
        assert.equal(event,null)
        done=true
      }else{
        assert.deepEqual(a,actual)
        assert.equal(digest({offset:j,...event}),digest(order))
        state.custom++
      }
    }
  })
  return {stops,engines}
}

export function replay(M,model,map,record,seat=null){
  const {config,terrain}=map,{data,orders,calls}=record
  integrity(map,record,seat)
  const g=open(config),probe=seat===null?probes(M,model,config):null
  const known=new Map(orders.flat().map(t=>[t.offset,t]))
  const changed=new Map(data.repairs.map(t=>[t.offset,t]))
  const dead=()=>{throw Error('Unexpected repair')}
  let orderCount=0,repairs=0,orphan=false
  try{
    assert.equal(g.s.rng=g.s.rng>>>0,data.combat)
    assert.equal(digest(M.mapOf(g.view()).tiles),terrain)
    for(const [j,[k,r,a]] of data.trace.entries()){
      assert.ok(g.s.phase==='playing'&&g.side===k&&g.s.round===r)
      const absent=!g.s.units.some(u=>!u.side&&u.type==='leader')
      if(absent&&!orphan){g.remnantTurns[k]++;orphan=true}
      probe?.engines[k](g,j,r,a,known.get(j),absent)
      const fix=changed.get(j)
      if(a.kind==='order'||fix){
        const v=clean(g.view())
        assert.deepEqual(checked(M,{fallback:dead},()=>({next:()=>a}),dead)(v).next(v),a)
        if(a.kind==='order')orderCount++
        if(fix){
          const repaired=[]
          const f=checked(M,{fallback:()=>({next:()=>a})},()=>({next:()=>fix.prior}),e=>repaired.push(e))
          assert.deepEqual(f(v).next(v),a)
          assert.deepEqual(repaired,[{round:r,prior:fix.prior,action:a}])
          assert.equal(k,fix.seat)
          repairs++
        }
      }
      assert.ok(g.act(a))
      if(k!==g.side||a.kind==='end')orphan=false
    }
    assert.notEqual(g.s.phase,'playing')
    assert.deepEqual(g.result(),data.result)
    assert.equal(repairs,data.repairs.length)
    if(probe)assert.equal(digest(probe.stops.map(r=>r.vote)),digest(calls),'Different guard opportunity')
    return {hash:data.hash,n:data.trace.length,orderCount,repairs,
      windows:probe?.stops.map(({vote,...stats})=>({...stats,vote:digest(vote)}))??null}
  }finally{g.dispose()}
}
