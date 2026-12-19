// Offline beam with one real own turn and every live opponent's response
// per edge. Board outcomes guide search only. Candidate orders are based
// solely on the acting seat's observed history. No artificial enemy passes.
import assert from 'node:assert/strict'
import {digest} from './mistvale-v13-auto-jobs.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {matrix} from './mistvale-evolution-role-matrix.mjs'
import {evaluateMatrix} from './mistvale-evolution-role-moves.mjs'
import {sighting} from './mistvale-evolution-rendezvous-sight.mjs'
import {simulator} from './mistvale-evolution-joint-sim.mjs'
import {predict,order} from './mistvale-evolution-joint-policy.mjs'
import {jointOrders} from './mistvale-evolution-joint-orders.mjs'

const sum=a=>a.reduce((s,t)=>s+t,0)
const round=x=>Math.round(x*1e5)/1e5
export function context(M,view,history,model){
  const observation=sighting(M,view)
  const forecast=predict(model,[...history.slice(-2),observation],view.seat)
  const {round:time,players,fog,city,leaders,units,gold}=observation
  const us=units.filter(t=>!t.side),them=units.filter(t=>t.side)
  const lord=us.find(t=>t.type==='leader')
  const pressure=lord?them.filter(u=>M.distance(u,lord)<=u.mp+u.reach).length:0
  const nearby=them.filter(u=>us.some(t=>M.distance(u,t)<=u.mp+u.reach+t.reach)).length
  const x={time,players,fog,city,leaders,gold,army:us.length,foes:them.length,pressure,nearby,
    chief:lord?.hp??0,shields:us.filter(t=>['armor','line'].includes(t.role)).length,
    ranged:us.filter(t=>t.reach>=3).length,swift:us.filter(t=>t.mp>=7).length,
    chance:round(forecast.chance),step:forecast.zones[0].step,quality:round(forecast.zones[0].utility)}
  return {x,forecast}
}
export function alternatives(x){
  const out=['base']
  if(x.nearby||x.pressure)out.push('focus')
  out.push('wing')
  if(x.shields&&x.army>2){
    out.push('wall','zone0')
    if(x.chance>=.2)out.push('zone1','zone2')
    if(x.nearby)out.push('hold')
  }
  if(x.leaders)out.push('shelter')
  return out
}
// Label-only team totals from the simulator. Ignore map seeds, hidden
// locations and all random state. Elimination removes a player's economy
// and command at different times, so model both explicitly.
export function utility(result,seat,leaders,publicBoard){
  const {winner,rounds,hp,losses,lordHP,city,outAt,survivors}=result
  if(winner===seat)return 1e6-100*rounds-losses[seat]
  if(outAt[seat]!=null||winner!=null)return -1e6+100*(outAt[seat]??rounds)-losses[seat]
  const power=hp.map((life,i)=>life+8*survivors[i]+(leaders?6:3)*lordHP[i]+
    (lordHP[i]>0?(leaders?350:200):0)+5*city[i].buildings+12*city[i].project)
  const others=power.filter((_,i)=>i!==seat)
  const priority=power[seat]-.55*Math.max(...others)-.45*sum(others)/(power.length-1)
  const {offense=0,danger=0,chiefRisk=0,chiefHit=0}=publicBoard??{}
  return round(priority+.44*offense-.26*danger+(leaders?3:1.5)*(chiefHit-chiefRisk))
}
export function tactical(M,v){
  const board=matrix(M,M.v4Visible(v))
  const {offense,danger}=evaluateMatrix(board).features
  const own=new Set(v.units.filter(t=>!t.side&&t.type==='leader').map(t=>t.id))
  const foes=new Set(v.units.filter(t=>t.side&&t.type==='leader').map(t=>t.id))
  let chiefRisk=0,chiefHit=0
  for(const t of board.pairs){
    if(own.has(t.a)&&t.reverse.potential)chiefRisk+=Math.max(0,t.reverse.dealt)
    if(foes.has(t.b)&&t.forward.legal)chiefHit+=Math.max(0,t.forward.net)
  }
  return {offense:round(offense),danger:round(danger),chiefRisk:round(Math.min(60,chiefRisk)),
    chiefHit:round(Math.min(60,chiefHit))}
}
export function select(items,limit){
  const ranked=items.slice().sort((a,b)=>b.score-a.score||a.id-b.id)
  const seen=new Set(),chosen=[]
  for(const t of ranked){
    if(seen.has(t.first))continue
    seen.add(t.first)
    chosen.push(t)
    if(chosen.length===limit)return chosen
  }
  for(const t of ranked)if(!chosen.includes(t)&&chosen.length<limit)chosen.push(t)
  return chosen
}
export function validateChild(parent,child,seat,mode){
  const n=parent.trace.length
  assert.ok(child.trace.length>n)
  assert.equal(child.trace[n][0],seat)
  const cycle=child.trace.slice(n)
  const own=cycle.filter(t=>t[0]===seat)
  assert.ok(own.every((t,i)=>t[1]===cycle[0][1]&&cycle[i]===t))
  const events=child.events.slice(parent.events.length)
  assert.equal(events.length===0,mode==='base')
  for(const e of events){
    assert.ok(e.offset>=n)
    assert.deepEqual(child.trace[e.offset],[seat,e.round,e.action])
  }
  return {ours:own.length,orders:events.length,commands:cycle.length,hash:traceHash(cycle)}
}
function expand(M,env,model,parent,depth,graph){
  const {seat,g}=env
  env.restore(parent.point)
  const obs=context(M,env.view(),parent.point.history,model)
  const {x,forecast}=obs
  const nodes=[],seen=new Map(),arm=[]
  for(const mode of alternatives(x)){
    const base=mode==='base'
    const point=env.cycle(parent.point,base?null:(v,ctx)=>order(M,v,ctx,model,mode,forecast,jointOrders),!base)
    if(!point)continue
    const step=validateChild(parent.point,point,seat,mode)
    if(seen.has(step.hash)){
      // Same orders on the same engine checkpoint. Keep only one public
      // interpretation of this transition, even if partner memory differs.
      const duplicate=seen.get(step.hash)
      arm.push({mode,duplicate})
      continue
    }
    const info=g.result(),out=info.outAt[seat]!=null||g.s.phase!=='playing'
    const assessment=out?null:tactical(M,env.view())
    const score=utility(info,seat,x.leaders,assessment)
    assert.ok(Number.isFinite(score))
    const id=graph.edges.length,first=parent.first??(base?null:id)
    const actions=point.events.slice(parent.point.events.length)
    const row={id,depth,parent:parent.id,mode,first,step,score,out,actions,assessment,
      hp:info.hp,chief:info.lordHP,winner:info.winner}
    graph.edges.push(row)
    arm.push({mode,id})
    nodes.push({...row,point,script:[...parent.script,mode]})
    seen.set(step.hash,id)
  }
  graph.menus.push({depth,parent:parent.id,round:x.time,x,arm})
  return nodes
}
export function validateFinish(base,data,seat){
  const result=terminal(data,seat)
  assert.equal(base.combat,data.combat)
  assert.equal(base.terrain,data.terrain)
  const offset=data.events[0]?.offset
  if(offset===undefined){
    assert.equal(data.hash,base.hash)
    assert.deepEqual(data.result,base.result)
  }else{
    assert.equal(traceHash(data.trace.slice(0,offset)),traceHash(base.trace.slice(0,offset)))
    let prev=-1
    for(const e of data.events){
      assert.ok(e.offset>prev)
      assert.deepEqual(data.trace[e.offset],[seat,e.round,e.action])
      prev=e.offset
    }
  }
  return result
}
export function recompute(M,record,model,policy,round,script){
  const env=simulator(M,record,policy)
  try{
    let point=env.seek(round)
    for(const mode of script){
      if(mode==='base'){point=env.cycle(point);continue}
      const {forecast}=context(M,env.view(),point.history,model)
      point=env.cycle(point,(v,ctx)=>order(M,v,ctx,model,mode,forecast,jointOrders))
    }
    const data=env.finish(point)
    validateFinish(record.base,data,env.seat)
    return data
  }finally{env.dispose()}
}
export function optimize(M,record,model,{round,depth=5,width=2,finish=2,policy=null}){
  assert.ok([depth,width,finish].every(Number.isSafeInteger)&&depth>=1&&depth<=5&&
    width>0&&width<=6&&finish>0&&finish<=width)
  const env=simulator(M,record,policy),{seat}=env
  const graph={round,depth,width,finish,menus:[],edges:[],layers:[]}
  try{
    let beam=[{id:-1,point:env.seek(round),first:null,script:[]}]
    for(let level=1;level<=depth;level++){
      const children=beam.flatMap(t=>t.out?[t]:expand(M,env,model,t,level,graph))
      const base=children.find(t=>t.first===null)
      assert.ok(base)
      const b=base.point.trace
      assert.equal(traceHash(b),traceHash(record.base.trace.slice(0,b.length)),'Unchanged trajectory diverged')
      const pool=children.filter(t=>t.first!==null&&traceHash(t.point.trace)!==traceHash(b))
      const chosen=select(pool,width)
      beam=[base,...chosen]
      graph.layers.push({base:base.id,selected:chosen.map(t=>t.id)})
      if(beam.every(t=>t.out)||chosen[0]?.winner===seat)break
    }
    const results=[]
    for(const t of beam.slice(1,finish+1)){
      const data=env.finish(t.point)
      const result=validateFinish(record.base,data,seat)
      results.push({id:t.id,script:t.script,score:t.score,result,data})
    }
    graph.counters=env.counters
    graph.anchor=digest([record.base.hash,record.proof])
    return {graph,results}
  }finally{env.dispose()}
}
