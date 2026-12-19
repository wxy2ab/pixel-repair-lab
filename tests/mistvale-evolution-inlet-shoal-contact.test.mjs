import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const {root,rounds,summarize,firsts,read,run}=await import('../scripts/mistvale-evolution-inlet-shoal-contact.mjs')
const {read:opening}=await import('../scripts/mistvale-evolution-inlet-shoal-board.mjs')
const {get,digest}=await import('../scripts/mistvale-evolution-inlet-purse-data.mjs')
const eq=assert.deepEqual
function frame(seat,round,x,state='live',attacks=0,afterMove=0){
  return {seat,i:8000,round,x,ref:{state,attacks,afterMove}}
}
test('zero edge, unknown opponent, stationary strike, moved strike and no decision differ',()=>{
  const rows=[
    frame(0,1,{},'live',1,1),
    frame(0,2,{matrix_foes:1,matrix_support:1,matrix_buffs:3}),
    frame(0,3,{matrix_foes:1,matrix_attack:.1,matrix_danger:2,matrix_adverse:1,matrix_favorable:1}),
    frame(1,1,null,'noOrder'),frame(1,2,null,'noLeader',1,1),frame(1,3,null,'ended')
  ]
  const r=summarize(rows)
  eq([r.n,r.live,r.noOrder,r.noLeader,r.ended,r.visible],[6,3,1,1,1,2])
  eq([r.attack,r.danger,r.edge,r.buffs,r.sameGround,r.issued,r.issuedUnseen,r.movedWithoutEdge],[1,1,1,1,1,1,1,1])
  const h=firsts(rows)
  eq([h.visible[0],h.visible[2],h.edge[3],h.edge[0],h.issued[1],h.moved[1]],[1,1,1,1,1,1])
})
test('six sealed batches contain the same opening matrix, all seats and no labels among features',()=>{
  const out=run('--read')
  eq([out.all.n,out.rounds.length],[12960,20])
  for(const r of out.rounds){
    eq(r.live+r.noLeader+r.noOrder+r.ended,648)
    assert.ok(r.issuedWithoutEdge<=r.issued&&r.movedWithoutEdge<=r.issuedWithoutEdge)
    assert.ok(r.edge<=r.visible&&r.damage<=r.visible&&r.risk<=r.visible)
  }
  for(const counts of Object.values(out.first))eq(counts.reduce((a,b)=>a+b,0),648)
  const timing={early:0,same:0,later:0,none:0,unseen:0,neverFired:0}
  for(let i=205;i<=210;i++){
    const rows=read(i),first=opening(i),page=get(root,'page-'+i)
    eq(digest(page),out.pages[i-205].key)
    for(const [j,start] of first.entries()){
      const group=rows.slice(j*20,j*20+20)
      eq(group.map(t=>[t.i,t.seat,t.round]),rounds.map(k=>[start.i,start.seat,k]))
      for(const [k,v] of Object.entries(group[0].x))eq(start.x[k],v)
      const edge=group.find(t=>t.x&&(t.x.matrix_attack>0||t.x.matrix_danger>0))
      const actual=group.find((t,k)=>t.x&&page.refs[j*20+k].attacks>0)
      if(actual){
        timing[!edge?'none':edge.round<actual.round?'early':edge.round===actual.round?'same':'later']++
        timing.unseen+=+(actual.x.matrix_foes===0)
      }else timing.neverFired++
    }
    for(const [j,t] of rows.entries()){
      eq(Object.keys(t),['i','seat','round','x'])
      const ref=page.refs[j]
      assert.ok(ref.attacks>=ref.afterMove&&ref.afterMove>=0)
      if(t.x)assert.ok(!Object.keys(t.x).some(k=>/afterMove|issued|attacks|winner|offset|seed|rng/.test(k)))
    }
  }
  eq(timing,{early:0,same:255,later:291,none:58,unseen:92,neverFired:44})
  eq([out.all.live,out.all.issued,out.all.issuedWithoutEdge,out.all.movedWithoutEdge],[11092,3515,831,831])
  assert.throws(()=>read(204))
  assert.throws(()=>read(211))
})
