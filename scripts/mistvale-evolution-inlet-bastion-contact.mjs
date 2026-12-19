import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {lock} from './train-mistvale-v13-auto.mjs'
import {native,sources} from './mistvale-evolution-toll-eval-control.mjs'
import {version} from './mistvale-evolution-jobs.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {terminal} from './mistvale-evolution-fork-play.mjs'
import {protectedView} from './mistvale-evolution-inlet-sight.mjs'
import {artifact} from './mistvale-evolution-inlet-grid-snap.mjs'
import {home,get,grid,stage,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'
import {observeThreat} from './mistvale-evolution-inlet-early-threat-policy.mjs'
import {relations} from './mistvale-evolution-inlet-bastion-field.mjs'
const revision=version([...sources('mistvale-evolution-inlet-bastion-contact.mjs')])
export const root=join(home,'bastion-contact',revision)
// One label covers the period up to this seat's next activation. Never
// include an attack from the following turn or use a later order as input.
export function targets(trace,points){
  const next=new Map(),out=[]
  for(const p of points.slice().reverse()){
    const end=next.get(p.seat)??trace.length
    next.set(p.seat,p.offset)
    if(!p.x||p.round>14)continue
    const orders=trace.slice(p.offset,end)
    const attacks=orders.filter(([side,,a])=>side!==p.seat&&a.kind==='attack'&&a.target===p.id)
    out.push({seat:p.seat,round:p.round,x:p.x,hits:attacks.length})
  }
  return out.reverse()
}
export function extract(M,mask,map,data){
  const g=open(map.config),points=[]
  try{
    assert.deepEqual([g.s.rng>>>0,digest(M.mapOf(g.view()).tiles),data.repairs],[data.combat,map.terrain,[]])
    for(const [offset,[seat,round,a]] of data.trace.entries()){
      if(round>15)break
      assert.deepEqual([g.side,g.s.round],[seat,round])
      const last=points.at(-1)
      if(round>=7&&(last?.seat!==seat||last.round!==round)){
        const v=g.view()
        v.config.seed=0
        const id=v.units.find(u=>!u.side&&u.type==='leader'&&u.hp>0)?.id
        let x=null
        if(round<=14&&id!==undefined){
          x=mask.wrap(live=>({next:()=>({base:observeThreat(M,live),field:relations(M,live)})}))(v).next(v)
          if(!x.base||!x.field)x=null
        }
        points.push({seat,round,offset,id,x})
      }
      if(round===15&&seat===map.players-1)break
      assert.ok(g.act(a))
    }
    return {i:map.i,terrain:map.terrain,players:map.players,points:targets(data.trace,points)}
  }finally{g.dispose()}
}
function batch(index,M,mask,input){
  const dir=join(grid,String(index),input.stamp.grid)
  const current={plan:get(dir,'plan'),rows:get(dir,'rows'),dir,grid:input.stamp.grid}
  const out=[]
  for(const [i,group] of Map.groupBy(input.data,t=>t.i)){
    const map=input.maps.get(i),j=current.rows.findIndex(t=>t.i===i)
    if(map.config.victory!=='leaders')continue
    const item=artifact(current,j,'base')
    for(const t of group)assert.deepEqual(t.results.base,terminal(item.one.data,t.seat))
    out.push(extract(M,mask,map,item.one.data))
  }
  assert.ok(out.length>0)
  return out
}
export function run(last,verify){
  assert.ok(Number.isInteger(last)&&last>=184&&last<=210)
  const release=lock(root),M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const plan={revision,split:'search',from:184,to:210,trainEnd:200,selectEnd:204}
    save(root,'plan',plan,verify)
    const pages=[]
    console.log(root)
    for(let index=184;index<=last;index++){
      const name='batch-'+index,input=stage(index),done=existsSync(join(root,name+'.json'))
      const rows=done&&!verify?get(root,name).rows:batch(index,M,mask,input)
      const page={revision,index,grid:input.stamp,paired:input.seal,hash:digest(rows),rows}
      save(root,name,page,done||verify)
      pages.push(digest(page))
      console.log(JSON.stringify({index,n:rows.length,points:rows.reduce((n,t)=>n+t.points.length,0)}))
    }
    if(last===210)save(root,'summary',{plan:digest(plan),pages},verify)
  }finally{mask.close();undo();release()}
}
if(import.meta.main)run(Number(process.argv[2]??210),process.argv[3]==='--verify')
