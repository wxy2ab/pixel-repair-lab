import test from 'node:test'
import assert from 'node:assert/strict'
import {formation,assign,allowed,restrict,frontier} from '../scripts/mistvale-evolution-frontier-policy.mjs'
import {pressureAt,primary,redirect} from '../scripts/mistvale-evolution-frontier-flank.mjs'
import {select} from '../scripts/mistvale-evolution-frontier-crossing.mjs'
import {variants} from '../scripts/mistvale-evolution-frontier-games.mjs'
import {variants as alternatives} from '../scripts/mistvale-evolution-frontier-sensitivity.mjs'
const {reserve}=variants
const unit=(id,type,x,y,side=0)=>({id,type,x,y,side,hp:36,mp:4})
function fixture(){
  const units=[unit(1,'leader',0,3),unit(2,'line',2,4),unit(3,'line',3,4),
    unit(4,'bow',1,5),unit(5,'medic',0,2),unit(6,'scout',1,3),unit(7,'bow',2,3),unit(8,'blade',1,2)]
  const v={units,round:8,config:{},side:0,phase:'playing',gold:[12,0,0],fog:true}
  const map={rules:{victory:'eliminate'},spawns:[{type:'leader',side:0,x:0,y:3}],tiles:Array(20).fill('.'.repeat(20))}
  const M={distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    v4Visible:t=>t,mapOf:()=>map,formation:u=>u.type,townLimits:()=>({actions:20}),
    stats:u=>{
      assert.ok(!u.hidden)
      const reach=u.type==='bow'?3:1
      return {reach,hp:36,mp:u.type==='scout'?8:4,heal:u.type==='medic'?6:0,
        attacks:[{reach,damage:10,strikes:2}]}
    },
    moves:()=>[{x:6,y:3,cost:3,path:[]},{x:2,y:3,cost:1,path:[]}],
    explored:(_,t)=>!t.hidden,inReach:()=>true,canScreen:()=>true,evasion:()=>20,groundPower:()=>0}
  return {M,v,map}
}
test('only eligible public ground units and opponents enter the roster',()=>{
  const {M,v,map}=fixture()
  v.units.push({...unit(9,'bow',4,5,1),hidden:true},{...unit(10,'bow',2,2),transport:true})
  const g=formation(M,v)
  assert.equal(g.enemy.length,0)
  assert.equal(g.x.size,8)
  assert.deepEqual(g.members.map(t=>t.role),['leader','guard','guard','bow','medic','scout','bow','striker'])
  assert.deepEqual([...assign(g,reserve,0)].map(([id,t])=>[id,t.limit]),[[1,2],[2,5],[7,4],[5,3],[8,4]])
  assert.equal(assign(g,variants.regroup,4).get(2).limit,7)
  assert.equal(formation(M,{...v,side:1}),null)
  map.rules.victory='leaders'
  assert.equal(formation(M,v),null)
})
test('keep counterattacks, allow an inward move and avoid a leader chase',()=>{
  const {M,v}=fixture()
  const leader=v.units[0],guard=v.units[1]
  const g=formation(M,v),order=assign(g,reserve,0)
  assert.equal(allowed(M,g,order,guard,{x:6,y:3}),false)
  g.enemy.push({u:unit(10,'line',5,3,1)})
  assert.equal(allowed(M,g,order,guard,{x:6,y:3}),true)
  assert.equal(allowed(M,g,order,leader,{x:4,y:3}),false)
  assert.equal(allowed(M,g,order,{...guard,x:9},{x:8,y:3}),true)
})
test('menu overlay is local to a position and reversible even on errors',()=>{
  const {M,v}=fixture(),moves=M.moves,g=formation(M,v)
  assert.throws(()=>restrict(M,v,g,assign(g,reserve,0),()=>{
    assert.equal(M.moves(v,1).length,1)
    assert.equal(M.moves({...v,side:1},1).length,2)
    assert.equal(M.moves({...v,config:{}},1).length,2)
    assert.equal(M.moves(v,6).length,2)
    throw Error('abort')
  }),/abort/)
  assert.equal(M.moves,moves)
})
test('reserve starts at a changed order and expires by round',()=>{
  const {M,v}=fixture(),log=[],events=[]
  let command={kind:'recruit'}
  const start=frontier(M,{notify:e=>events.push(e),fallback:()=>({next:s=>command??
    {kind:'move',id:1,x:M.moves(s,1)[0].x,y:3}})},reserve,log)
  assert.equal(start(v).next().kind,'recruit')
  assert.equal(log.length,0)
  command=null
  for(const round of [9,10,13,14])assert.equal(start({...v,round}).next().x,round===14?6:2)
  assert.deepEqual(log.map(t=>t.round),[9,10,13])
  assert.deepEqual(events.map(e=>e.opening),[true,false,false])
})
test('nearby second faction adds incoming pressure, respects screen, ignores non-moves',()=>{
  const {M,v}=fixture()
  v.units.push(unit(9,'line',3,3,1))
  const first=formation(M,v)
  assert.equal(primary(M,first),null)
  v.units.push(unit(10,'bow',5,5,2))
  const g=formation(M,v),p={x:2,y:5}
  assert.equal(primary(M,g),1)
  const score=()=>pressureAt(M,v,g,v.units[3],p,1)
  const defended=score()
  assert.equal(defended.fronts,2)
  assert.ok(defended.other>0)
  M.canScreen=()=>false
  assert.ok(score().other>defended.other)
  assert.ok(defended.value<pressureAt(M,v,first,v.units[3],p,1).value)
  assert.equal(redirect(M,v,{kind:'attack',id:4},1,new Set()),null)
  assert.equal(redirect(M,v,{kind:'move',id:1,...p},1,new Set()),null)
})
test('keep a complete first stage and vary one setting in each sensitivity trial',()=>{
  const make=(rank,survived,start=7)=>({start,stop:11,actual:{rank,survived,result:{win:rank===1,losses:2}}})
  const best=make(2,15)
  assert.equal(select([make(1,9),make(2,17,null),best,make(3,70)]),best)
  assert.equal(select([make(3,11)]),undefined)
  for(const spec of Object.values(alternatives))
    assert.equal(Object.keys(spec).filter(k=>spec[k]!==reserve[k]).length,1)
})
