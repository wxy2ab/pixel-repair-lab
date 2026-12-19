// Resumable form of mistvale-v138-ffa.play(). The caller installs the
// visibility policy once on M. Each instance owns its game, turn cursors,
// pending fork commands and per-seat controller memory.
import assert from 'node:assert/strict'
import {open} from './mistvale-v138-ffa.mjs'
import {remnant} from './mistvale-v136-forks.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {adaptiveDriver} from './mistvale-evolution-adaptive-driver.mjs'
import {allowed} from './mistvale-evolution-fork-push.mjs'
import {horizonTurn} from './mistvale-evolution-horizon-policy.mjs'

const programs=['line','hire','hold','support','growth','reserve','escort']
const edits=['hero','formation','duo','trio']

export function start(M,proof,spec){
  const {row:{config,seat,rival,terrain:expected},pool}=proof
  assert.ok(Number.isSafeInteger(seat)&&seat>=0&&seat<config.races.length,'Invalid seat')
  const arm=spec?.arm
  const once=edits.find(k=>arm==='once/'+k)
  const horizon=programs.includes(arm)
  assert.ok(arm==='keep'||horizon||once,'Invalid race arm')
  const point=once?structuredClone(spec.point):null
  const orders=point?.options?.[once]
  if(once){
    assert.ok(Number.isSafeInteger(point?.offset)&&point.offset>=0&&
      Number.isSafeInteger(point.round)&&point.round>0&&point.original&&
      Number.isFinite(point.context?.gold)&&Array.isArray(orders)&&orders.length,'Invalid fork point')
  }
  const champion=rival==='champion'||rival==='previous'
  assert.ok(champion?pool[rival]:typeof M[rival+'Turn']==='function','Missing opponent')
  const game=open(config)
  const combat=game.s.rng=game.s.rng>>>0
  let terrain
  try{
    terrain=digest(M.mapOf(game.view()).tiles)
    if(expected!==undefined)assert.equal(terrain,expected,'Unexpected terrain')
  }catch(error){game.dispose();throw error}
  function view(){
    const v=game.view()
    v.config.seed=0
    return v
  }

  const trace=[],events=[]
  let issued=0,turn=null,data=null,disposed=false,running=false
  const players=config.races.map((_,k)=>{
    const memory={}
    if(k!==seat){
      if(champion)return v=>M.v1313Turn(v,{memory,weights:pool[rival]})
      return v=>M[rival+'Turn'](v,{...M[rival+'Model'],memory})
    }
    const model={memory,weights:pool.champion}
    if(horizon){
      const gate={version:4,tree:{arm}}
      return v=>horizonTurn(M,M.v1313Turn,v,model,gate,e=>events.push({offset:trace.length,...e}))
    }
    const baseline=v=>adaptiveDriver(M,M.v1313Turn,v,model,()=>0)
    if(!once)return baseline
    return v=>{
      let current=baseline(v),active=false
      return {next(live){
        if(trace.length===point.offset){
          assert.equal(live.round,point.round)
          assert.deepEqual(current.next(live),point.original,'Original decision changed')
          assert.equal(live.gold[0],point.context.gold)
          active=true
          current=null
        }
        if(active&&issued<orders.length){
          const a=orders[issued]
          if(a.kind!=='move'||allowed(M,live,a)){issued++;return a}
          // A prior step may reveal a new blocker. Never retry an
          // interrupted move on a later command or the following turn.
          active=false
        }
        current??=baseline(live)
        return current.next(live)
      }}
    }
  })

  function begin(){
    const k=game.side,initial=view()
    const orphan=!initial.units.some(u=>!u.side&&u.type==='leader')
    const driver=orphan?remnant():players[k](initial)
    if(orphan)game.remnantTurns[k]++
    return {k,initial,orphan,driver,used:0}
  }
  function execute(){
    const {k,driver,initial,used}=turn
    assert.ok(used<512,'Unbounded FFA turn')
    const v=used?view():initial,a=driver.next(v)
    trace.push([k,v.round,a])
    game.act(a)
    turn.used++
    if(game.s.phase!=='playing'||k!==game.side||a.kind==='end'){
      turn=null
    }else if(!turn.orphan&&!game.s.units.some(u=>!u.side&&u.type==='leader')){
      turn.orphan=true
      game.remnantTurns[k]++
      turn.driver=remnant()
    }
  }
  function finish(){
    if(once)assert.ok(issued>0,'Fork point not reached')
    const hash=traceHash(trace),result=game.result()
    data=horizon?{combat,terrain,events,trace,hash,result}:
      {combat,terrain,trace,hash,result,...(once?{issued}:{})}
  }
  function advance(budget,onTurn){
    assert.ok(!disposed&&!running,'Race is disposed or already advancing')
    assert.ok(Number.isSafeInteger(budget)&&budget>0,'Expected positive command budget')
    assert.ok(onTurn==null||typeof onTurn==='function','Expected synchronous turn callback')
    const offset=trace.length
    running=true
    try{
      while(game.s.phase==='playing'&&trace.length-offset<budget){
        if(!turn){
          // Construct exactly one cursor even if the callback pauses here.
          // Detach the observation from the driver and the live config key,
          // which the FFA move overlay otherwise keeps bound to future turns.
          turn=begin()
          if(turn.k===seat&&onTurn){
            const frame={offset:trace.length,round:turn.initial.round,view:structuredClone(turn.initial)}
            const pause=onTurn(frame)
            assert.ok(!pause?.then,'Expected synchronous turn callback')
            if(pause===true)break
          }
        }
        execute()
      }
      if(!data&&game.s.phase!=='playing')finish()
      return {spent:trace.length-offset,offset:trace.length,ended:!!data,...(data?{data}:{})}
    }catch(error){
      disposed=true
      game.dispose()
      throw error
    }finally{running=false}
  }
  function dispose(){
    assert.ok(!running,'Cannot dispose an advancing race')
    if(disposed)return
    disposed=true
    game.dispose()
  }
  return {advance,dispose}
}
