import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {M} from '../scripts/mistvale-v13-auto-search.mjs'
import {reverseField} from '../scripts/mistvale-evolution-rendezvous-field.mjs'

const pos=(x,y=0,z=0)=>({x,y,z})
const portable=runInNewContext('('+reverseField.toString()+')')
function small(rows,{start=pos(0),mp=4,missing=[]}={}){
  const w=rows[0].length,h=rows.length
  const map={layers:[{w,h,tiles:rows.map(row=>[...row])}]}
  const u={...start,id:1,hp:18,side:0,mp}
  const s={units:[u],villages:{},fog:missing.length?[true]:null}
  const known=(s,p)=>!missing.some(t=>M.distance(t,p)===0)
  const engine={
    mapOf:()=>map,stats:()=>({mp}),neighbors:M.neighbors,distance:M.distance,
    villageKey:M.villageKey,explored:known,
    terrainInfo(s,x,y,u,z){
      assert.ok(known(s,{x,y,z}))
      const ch=map.layers[z].tiles[y][x]
      return {cost:ch==='m'?Infinity:ch==='h'?2:1,transit:ch==='w'}
    }
  }
  return {map,s,u,engine,field:(goals,o)=>reverseField(engine,s,u,goals,o)}
}

test('real legal destinations have the same cost in both directions for an archer and a rider',t=>{
  const g=open({seed:135,size:3,races:[0,1],fog:'off'})
  t.after(()=>g.dispose())
  const s=M.v4Visible(g.view()),before=structuredClone(s)
  for(const type of ['archer','rider']){
    const u=s.units.find(t=>!t.side&&t.type===type)
    const legal=M.moves(s,u.id,false)
    assert.ok(legal.length>20)
    for(const p of legal){
      const field=reverseField(M,s,u,[p])
      assert.equal(field.cost(u),p.cost)
      assert.deepEqual(field.goal(u),pos(p.x,p.y,p.z))
      let cost=0,prev=u
      for(const q of field.route(u)){
        assert.equal(M.distance(prev,q),1)
        cost+=M.terrainInfo(s,q.x,q.y,u,q.z).cost
        prev=q
      }
      assert.equal(M.distance(prev,p),0)
      assert.equal(cost,p.cost)
    }
  }
  assert.deepEqual(s,before)
})

test('the cheapest target wins by entrance cost, and returned routes never mutate the field',()=>{
  const {s,u,engine,field}=small(['hh....'],{start:pos(2)})
  const goals=[pos(0),pos(5),pos(0),pos(-1),pos(6),pos(3,0,1)]
  const r=field(goals)
  assert.equal(r.cost(u),3)
  assert.deepEqual(r.goal(u),pos(5))
  assert.equal(r.cost(pos(1)),2)
  assert.equal(r.cost(pos(5)),0)
  assert.deepEqual(r.route(pos(5)),[])
  r.route(u)[0].x=99
  r.goal(u).y=99
  assert.deepEqual(r.route(u),[pos(3),pos(4),pos(5)])
  assert.deepEqual(structuredClone(portable(engine,s,u,goals).route(u)),r.route(u))
  for(const p of [pos(-1),pos(6),pos(0,1),pos(0,0,1)]){
    assert.equal(r.cost(p),Infinity)
    assert.equal(r.goal(p),null)
    assert.deepEqual(r.route(p),[])
  }
  assert.equal(field([]),null)
  assert.equal(field([pos(0,0,1)]),null)
})

test('a longer route out of transit-only water can be the sole legal crossing',()=>{
  // Leaving the second water hex directly onto the hill costs two points.
  // The small landing north of it costs one and permits a full turn break.
  const {field,u}=small(['mm.h','.wwm'],{start:pos(0,1),mp:3})
  const r=field([pos(3)])
  assert.deepEqual(r.route(u),[pos(1,1),pos(2,1),pos(2),pos(3)])
  assert.equal(r.cost(u),5)
  assert.equal(field([pos(1,1)]),null)
  const blocked=small(['mmmh','.wwm'],{start:pos(0,1),mp:3})
  assert.equal(blocked.field([pos(3)]).cost(blocked.u),Infinity)
})

test('traffic, hostile villages and harmful forts cannot become shortcuts',()=>{
  const {field,u,s,engine}=small(['.v..'])
  assert.equal(field([pos(1)]).cost(u),1)
  assert.equal(field([pos(3)]).cost(u),Infinity)
  s.villages['1,0']=0
  assert.equal(field([pos(3)]).cost(u),3)
  s.units.push({...pos(2),side:1,hp:20,id:2})
  assert.equal(field([pos(2)]),null)
  assert.equal(field([pos(3)]).cost(u),Infinity)
  assert.equal(field([pos(3)],{traffic:false}).cost(u),3)
  s.units.pop()
  engine.defensePreview=(s,u,p)=>p.x===2?{failed:u.hp<10}:null
  assert.equal(field([pos(2)]).cost(u),2)
  assert.equal(field([pos(3)]).cost(u),Infinity)
  u.hp=7
  assert.equal(field([pos(2)]),null)
})

test('fog hides unreachable goals, water depth, unobserved terrain and sentries',()=>{
  const {engine,field,map,s,u}=small(['.w.','...'],{missing:[pos(1,1)]})
  function hidden(){throw Error('Unseen state was read')}
  Object.defineProperty(map.layers[0].tiles[1],1,{get:hidden})
  Object.defineProperty(s,'rng',{enumerable:true,get:hidden})
  s.wild=new Array(1)
  Object.defineProperty(s.wild,0,{get:hidden})
  engine.wildUnits=board=>board.wild.map((post,i)=>({...pos(1,1),wild:i,hp:post.hp}))
  assert.equal(field([pos(1,1)]),null)
  assert.equal(field([pos(2)]).cost(u),Infinity)
  const visible=small(['...'])
  visible.s.wild=[{phase:'waiting',hp:1}]
  visible.engine.wildUnits=()=>[{...pos(1),wild:0}]
  assert.equal(visible.field([pos(1)]),null)
  assert.equal(visible.field([pos(2)]).cost(visible.u),2)
})
