// Offline diagnostic only. Replay sealed commands, with no policy decisions.
// A death in a three-player game can precede the end of play by several turns.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {open} from './mistvale-v138-ffa.mjs'
import {native} from './mistvale-evolution-toll-eval-control.mjs'
import {installKnownForts} from './mistvale-evolution-known-forts.mjs'
import {verified} from './mistvale-evolution-cairn-arena.mjs'
import {rootOf,verifyTrace} from './mistvale-evolution-inlet-archive-source.mjs'
import {home,get,digest,save} from './mistvale-evolution-inlet-purse-data.mjs'

const key='135d82dc8808e290c37d3c4b1e0a5f464d95219adbca84db717185a4e2a1e3be'
const dir=join(home,'..','inlet-dormant',key)
const eq=assert.deepEqual
export function leadIn(trace,offset,leader){
  const [side,round,{id}]=trace[offset]
  const orders=trace.slice(0,offset).filter(([s,r])=>s===side&&r===round).map(t=>t[2])
  const moves=orders.filter(t=>t.id===id&&t.kind==='move')
  const setup=orders.filter(t=>['use','order','equip'].includes(t.kind)||t.kind==='skill'&&t.target===leader)
  return {moves:moves.length,setup}
}
function replay(M,job,data){
  const {map,i,seat}=job,g=open(map.config)
  try{
    const leader=g.s.units.find(u=>u.side===seat&&u.type==='leader').id
    const chief=()=>g.s.units.find(u=>u.id===leader&&u.hp>0)
    const hits=[]
    let death=null
    eq(g.s.rng>>>0,data.combat)
    for(const [offset,[s,r,a]] of data.trace.entries()){
      eq([g.side,g.s.round],[s,r])
      const target=chief(),hp=target?.hp
      let hit
      if(a.kind==='attack'&&a.target===leader){
        const u=g.s.units.find(t=>t.id===a.id)
        const {attacker:p}=M.preview(g.view(),a.id,leader,a.attack)
        const adjacent=g.s.units.filter(t=>t.id!==leader&&t.side===seat&&t.hp>0&&M.distance(t,target)===1)
        const support=adjacent.map(t=>({id:t.id,type:t.type,screen:M.canScreen(u,target,t)}))
        const {chance,damage,strikes,evade,magic,guard,crit}=p
        hit={offset,r,attacker:u.id,type:u.type,distance:M.distance(u,target),support,
          chance,damage,strikes,evade,magic:!!magic,guard,crit,hp,...leadIn(data.trace,offset,leader)}
      }
      assert.ok(g.act(a))
      if(target&&!chief()&&!death)death={round:r,offset}
      if(hit)hits.push({...hit,remaining:chief()?.hp??0})
    }
    eq([g.winner,g.s.round,g.result().losses],[data.result.winner,data.result.rounds,data.result.losses])
    return {i,seat,leader,hash:data.hash,hits,death,end:g.s.round}
  }finally{g.dispose()}
}
export function audit(){
  const plan=get(dir,'plan'),summary=get(dir,'summary'),before=get(dir,'before')
  eq([digest(plan),plan.split,summary.key,summary.scanned],[key,'search',key,digest(before)])
  const M=native(),undo=installKnownForts(M)
  const rows=[]
  try{
    for(const [j,t] of plan.jobs.entries()){
      if(t.map.config.victory!=='leaders')continue
      const origin=join(rootOf('prospect-replica'),String(t.i)),p=get(origin,'plan')
      eq([p.split,p.map],['search',t.map])
      const base=verified(origin,digest(p),t.map,null,'base')
      eq(base.link,t.base.link)
      verifyTrace(base.one.data)
      const row={old:replay(M,t,base.one.data)}
      eq(row.old.hits[0].moves,before[j].hit.moves)
      if(plan.selected.includes(t.rank)){
        const trial=get(dir,'trial-'+t.rank),item=verified(dir,key,t.map,t.seat,plan.label)
        eq([item.link,item.one.data.hash],[trial.link,trial.y.hash])
        verifyTrace(item.one.data)
        row.next=replay(M,t,item.one.data)
      }
      rows.push(row)
    }
    return rows
  }finally{undo()}
}
if(import.meta.main){
  const [flag,...more]=process.argv.slice(2)
  assert.ok(!more.length&&(!flag||flag==='--verify'))
  const rows=audit()
  save(dir,'health',rows,!!flag)
  console.log(JSON.stringify({hash:digest(rows),seats:rows.length,examples:rows.filter(t=>t.next)}))
}
