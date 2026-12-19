// Select reproducible inputs by the first gate result in sealed SEARCH
// prefixes. Never use future events or the winner to choose a case.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {get,grid,stage,digest} from './mistvale-evolution-inlet-purse-data.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {scan} from './mistvale-evolution-inlet-tide-command.mjs'
import {eligible} from './mistvale-evolution-inlet-tide-web-policy.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {loadModel} from './mistvale-evolution-inlet-tide-weights.mjs'

const eq=assert.deepEqual
export function view(g){
  const v=g.view()
  v.config.seed=0
  return v
}
function inspect(M,mask,model,sample,need){
  const {map,trace,combat}=sample
  const g=open(map.config),seen=new Map(),selected=[]
  const scanners=map.seats.map(()=>scan(M,model))
  try{
    eq([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles)],[combat,map.terrain])
    for(const [offset,[seat,round,a]] of trace.entries()){
      if(round>18||!need.size)break
      eq([g.side,g.s.round],[seat,round])
      if(seen.get(seat)!==round){
        seen.set(seat,round)
        const v=view(g)
        if(round>=5){
          const event=mask.wrap(q=>({next:()=>scanners[seat](q)}))(v).next(v)
          if(event){
            const type=eligible(M,v)?event.admit?'charge':'decline':map.config.victory==='leaders'?'open':'eliminate'
            if(need.has(type)){
              selected.push({...sample,seat,offset,event,type})
              need.delete(type)
            }
          }
        }
      }
      assert.ok(g.act(a))
    }
    return selected
  }finally{g.dispose()}
}
export function fixtures(model){
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  const need=new Set(['charge','decline','eliminate','open']),out=[]
  try{
    for(let index=205;index<=210&&need.size;index++){
      const {stamp}=stage(index),dir=join(grid,String(index),stamp.grid)
      const current={dir,grid:stamp.grid,plan:get(dir,'plan'),rows:get(dir,'rows')}
      eq([digest(current.plan),digest(current.rows),current.plan.config.split],[stamp.grid,stamp.hash,'search'])
      for(const map of current.plan.maps){
        const limited=!!map.config.townLimits?.actions,leaders=map.config.victory==='leaders'
        if(!limited&&!leaders||!limited&&!need.has('open')||!leaders&&!need.has('eliminate'))continue
        if(limited&&leaders&&!need.has('charge')&&!need.has('decline'))continue
        const j=current.rows.findIndex(t=>t.i===map.i),r=current.rows[j]
        const item=artifact(current,j,'base'),{link,one:{data:d},receipt}=item
        eq([d.terrain,d.repairs,d.hash,d.trace.length,r.combat,link],
          [map.terrain,[],receipt.hash,receipt.n,d.combat,r.links.base])
        out.push(...inspect(M,mask,model,{index,map,link,trace:d.trace,combat:d.combat},need))
        if(!need.size)break
      }
    }
  }finally{mask.close();undo()}
  eq([...need],[])
  return out
}
if(import.meta.main)for(const q of fixtures(loadModel('teams'))){
  const {type,offset,event,map,seat,trace}=q
  console.log(type,map.i,seat,map.players,map.config.fog,event.round,event.score,offset,trace[offset][2],event.op.action)
}
