import assert from 'node:assert/strict'
import test from 'node:test'
import {setPriority,constants} from 'node:os'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const mod=file=>import('../scripts/mistvale-evolution-'+file+'.mjs')
const {queue,readDuels,readPage,ready,stats,root,capture,label,replay}=await mod('inlet-crown-feed')
const {get,digest}=await mod('inlet-purse-data')
const {native}=await mod('toll-eval-control')
const {protectedView}=await mod('inlet-sight')
const {installKnownForts}=await mod('known-forts')
const {stages}=await mod('inlet-polish')
const {artifact}=await mod('inlet-grid-snap')
const {scan}=await mod('inlet-crown-threat')
const eq=assert.deepEqual

test('schedule covers all 81 disjoint SEARCH pages, calibration duel pages first',()=>{
  eq(queue.length,81)
  eq(new Set(queue.map(t=>t.index+'-'+t.players)).size,81)
  eq(queue.slice(0,4).map(t=>t.index).sort(),[201,202,203,204])
  assert.ok(queue.slice(0,4).every(t=>t.players===2))
  assert.ok(queue.every(t=>t.index>=184&&t.index<=210&&[2,3,4].includes(t.players)))
  assert.throws(()=>readPage(183,2))
  assert.throws(()=>ready(208,5))
})

test('injected scanner only runs inside the public mask with seed removed',()=>{
  const live={config:{seed:3981}},M={}
  let inside=false,calls=0
  const mask={wrap:start=>v=>({next(){
    inside=true
    try{return start(v).next(v)}finally{inside=false}
  }})}
  const out=capture(M,mask,live,(...args)=>{
    assert.ok(inside)
    eq(args,[M,{config:{seed:0}}])
    calls++
    return []
  })
  eq([calls,out,inside],[1,null,false])
})

test('labels distinguish first target, other commanders, skills and neutral end events',()=>{
  const turn={attacks:0,killed:0}
  const y={attacks:0,killed:false,allAttacks:0,allKilled:0,
    targets:[{target:13,attacks:0,killed:false,hpAfter:20},{target:7,attacks:0,killed:false,hpAfter:4}]}
  label(turn,{y},{kind:'attack',target:7},[13,7],[{id:13,hp:20}])
  eq([y.attacks,y.killed,y.allAttacks,y.allKilled],[0,false,1,1])
  label(turn,{y},{kind:'attack',target:13},[13],[{id:13,hp:8}])
  eq([y.attacks,y.killed,y.targets[0].hpAfter],[1,false,8])
  label(turn,{y},{kind:'end'},[13],[])
  eq([y.attacks,y.killed,y.allKilled],[1,false,1])
  label(turn,{y},{kind:'skill',target:13},[13],[])
  eq([y.attacks,y.killed,y.allAttacks,y.allKilled],[1,true,2,2])
  eq(turn,{attacks:2,killed:2})
})

test('every seat and zero-opportunity turn is retained across 24 duel maps',()=>{
  const rows=[201,202,203,204].flatMap(readDuels)
  const groups=Map.groupBy(rows,t=>t.terrain)
  eq([rows.length,groups.size],[48,24])
  for(const ts of groups.values())eq(ts.map(t=>t.seat),[0,1])
  const {all,initial,later,seen}=stats(rows)
  assert.ok(seen>0&&seen<48&&initial.n>0&&later.n>0)
  eq(all.n,initial.n+later.n)
  for(const t of rows){
    eq(new Set(t.points.map(p=>p.round)).size,t.points.length)
    for(const {x,y,options,step,offset,round} of t.points){
      eq(x.topProb,options[0].prob)
      eq(x.topHp,options[0].hp)
      eq(x.topDamage,options[0].damage)
      eq(x.topShots,options[0].shots.length)
      eq(Object.keys(x).length,117)
      assert.ok(Object.values(x).every(Number.isFinite))
      assert.ok(!['seat','seed','winner','terrain','offset','attacks','killed','target','id','hpAfter'].some(k=>k in x))
      const turn=t.turns.find(q=>q.round===round)
      eq(offset,turn.offset+step)
      assert.ok(y.attacks<=y.allAttacks&&y.allAttacks<=turn.attacks)
    }
  }
  eq(get(root,'page-203-2').hash,digest(readDuels(203)))
})

test('7332/0 exhaustive replay first reveals a shot at step 5 before the later refresh',()=>{
  const [source]=stages(203,203),map=source.plan.maps.find(m=>m.i===7332)
  const ref=artifact(source,source.rows.findIndex(t=>t.i===7332),'base')
  const M=native(),undo=installKnownForts(M),mask=protectedView(M)
  try{
    const rows=replay(M,mask,map,ref,scan,{exhaustive:true})
    eq(rows,readDuels(203).filter(t=>t.i===7332))
    const {round,offset,step,x,y,options}=rows[0].points[0]
    eq([round,offset,step,options[0].target,x.topHp,x.topShots,x.topProb],[7,210,5,7,48,1,0])
    eq([x.skyhorn,x.hourglass,x.topRefresh,y.attacks,y.killed],[0,0,0,3,true])
    eq(rows[1].points,[])
  }finally{mask.close();undo()}
})
