// Native Shoal vs Shoal, replacing a single physical seat at most.
// All routing is done by the browser's first-view dispatcher.
import assert from 'node:assert/strict'
import {open,play} from './mistvale-v138-ffa.mjs'
import {traceHash} from './mistvale-evolution-rescue.mjs'
import {checked} from './mistvale-evolution-beacon-orders.mjs'
import {domain} from './mistvale-evolution-inlet-flow.mjs'
import {scene} from './mistvale-evolution-inlet-shoal-meter.mjs'
import {pick} from './mistvale-evolution-inlet-shoal-player.mjs'
import {launch} from './mistvale-evolution-inlet-shoal-web-policy.mjs'
import {parameters} from './mistvale-evolution-inlet-shoal-release.mjs'
import {digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {native,check} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'

const eq=assert.deepEqual
export const release='99ccf152686fc270eb065b700f37089951b6df1429c86105719cb82d62b766ba'
export function runtime(){
  const weights=parameters()
  eq(digest(weights),release)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  return {M,mask,weights,close(){mask.close();undo()}}
}
export function game({M,mask,weights},map,seat=null,adapter=null,model=null){
  eq(map.seats,map.config.races.map((_,i)=>i))
  if(seat===null)eq([adapter,model],[null,null])
  else assert.ok(map.seats.includes(seat)&&typeof adapter==='function')
  const g=open(map.config),group=domain(map.config)
  try{
    const combat=g.s.rng=g.s.rng>>>0,view=g.view
    eq(digest(M.mapOf(view()).tiles),map.terrain)
    g.view=()=>{const v=view();v.config.seed=0;return v}
    const trace=[],orders=map.seats.map(()=>[]),openings=map.seats.map(()=>null)
    const players=map.seats.map(k=>{
      const rival={...M.v1312Model,memory:{}},base=v=>M.v1312Turn(v,rival)
      const ctx={fallback:base,notify:e=>{
        assert.ok(e&&typeof e.stage==='string'&&e.action)
        orders[k].push({...structuredClone(e),stage:'command/'+e.stage,offset:trace.length})
      }}
      const record=e=>{
        if(e?.stage!=='routing'||e.window!=='opening')return
        eq(openings[k],null)
        eq(e.c,scene(map.config,k))
        eq([e.round,e.arm],[1,pick(weights,e.c)])
        openings[k]=e.arm
      }
      const build=(...args)=>launch(...args,weights,group)
      const driver=k===seat?adapter(build,structuredClone(model)):build
      const start=driver(M,ctx,base,record)
      return mask.wrap(checked(M,ctx,v=>{
        const turn=start(v)
        assert.ok(openings[k]!==null,'Shoal opening was bypassed')
        return turn
      },()=>assert.fail('Invalid order')))
    })
    const result=play(g,players,undefined,(v,k,a)=>{
      eq([v.config.seed,v.seat,v.side],[0,k,0])
      trace.push([k,v.round,a])
    })
    eq(digest(weights),release)
    return {data:{terrain:map.terrain,combat,trace,hash:traceHash(trace),result,repairs:[]},
      orders,calls:orders.map(()=>null),observations:[],openings}
  }finally{g.dispose()}
}
export function audit({M,weights},map,one,seat=null){
  eq(one.data.repairs,[])
  eq(one.openings.length,map.players)
  for(const k of map.seats){
    const arm=one.openings[k]
    if(arm!==null)eq(arm,pick(weights,scene(map.config,k)))
  }
  const proof=check(M,map,one,seat)
  eq(proof.repairs,0)
  return proof
}
// A diverging command must belong to the replaced seat. Compare the
// complete prefix including rounds and actions, even for a late trigger.
export function divergence(parent,child,seat){
  eq([child.terrain,child.combat],[parent.terrain,parent.combat])
  const a=parent.trace,b=child.trace
  for(let j=0;j<Math.min(a.length,b.length);j++){
    if(JSON.stringify(a[j])===JSON.stringify(b[j]))continue
    eq([a[j][0],b[j][0],a[j][1]],[seat,seat,b[j][1]])
    return j
  }
  eq([a.length,parent.hash,parent.result],[b.length,child.hash,child.result])
  return null
}
