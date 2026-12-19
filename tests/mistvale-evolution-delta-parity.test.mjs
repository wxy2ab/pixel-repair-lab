import {test} from 'node:test'
import assert from 'node:assert/strict'
import {installDelta} from '../scripts/mistvale-evolution-delta-parity.mjs'

function fixture(){
  const hidden={x:1,y:0,z:0,get item(){throw Error('Hidden item read')}}
  const map={w:3,h:1,tiles:['.mf'],layers:[{}],fog:{mode:'partial'},economy:{plots:[hidden]},
    spawns:[{...point(2),side:1,type:'leader'},{...point(1),side:1,type:'archer'}],
    loot:[hidden,{...point(2),item:'cloak'}],treasure:hidden}
  function point(x){return {x,y:0,z:0}}
  const me={...point(0),side:0,id:1,mp:2},them={...point(2),side:1,id:2,mp:2}
  const live={side:0,ffaId:1,config:{},fog:['010'],units:[me,them],taken:[1]}
  for(const key of ['rng','seed','seat'])Object.defineProperty(live,key,{get(){throw Error('Private key '+key)}})
  const actual=new WeakMap([[live.config,live]])
  const M={scenarioMap:()=>map,mapOf:s=>M.scenarioMap(s),explored:(_s,p)=>p.x!==1,
    recruitTypes:()=>['archer'],wildUnits:()=>[point(1),point(2)],
    wildAt:(_s,p)=>M.wildUnits().find(g=>g.x===p.x),distance:(p,q)=>Math.abs(p.x-q.x),
    moves:(s,id,avoid)=>{
      const r=actual.get(s.config)??s
      const actor=r.units.find(u=>u.id===id&&u.side===r.side)
      if(!actor||!actor.mp)return []
      if(M.mapOf(r).tiles[0][1]==='m')return avoid?[]:[point(2)]
      return [point(1)]
    }}
  return {M,live,map}
}

test('active menus stay authoritative while projected armies use independent public movement',()=>{
  const {M,live,map}=fixture(),old=M.moves,events=[]
  const shadow={...live,side:1}
  assert.deepEqual(old(shadow,2),[])
  const host=installDelta(M,t=>events.push(t))
  try{
    host.run(live,()=>{
      assert.deepEqual(M.moves(live,1),[{x:2,y:0,z:0}])
      assert.deepEqual(M.moves(live,1,true),[])
      assert.deepEqual(M.moves(shadow,2),[{x:1,y:0,z:0}])
      assert.deepEqual(M.moves({...live,config:{}},1),[{x:1,y:0,z:0}])
      assert.equal(shadow.config,live.config)
      assert.deepEqual(events,[{side:1,id:2,count:1}])
      assert.equal(M.mapOf(live).tiles[0],'..f')
      assert.deepEqual(M.wildUnits(live),[{x:2,y:0,z:0}])
      assert.equal(M.wildAt(live,{x:1}),undefined)
      assert.equal(M.mapOf(live).loot[0].item,undefined)
      assert.equal(M.mapOf(live).loot[live.taken[0]].item,'cloak')
      assert.equal(M.mapOf(live).spawns.length,1)
      assert.equal(M.mapOf(live).treasure,undefined)
    })
    assert.equal(M.mapOf(live),map)
    assert.deepEqual(M.moves(shadow,2),[])
  }finally{host.close()}
  assert.equal(M.moves,old)
})

test('both phases are isolated and the engine is restored after failures',()=>{
  const {M,live,map}=fixture()
  const host=installDelta(M),before=M.mapOf(live)
  const turn=host.wrap(v=>{
    assert.equal(M.mapOf(v).tiles[0],'..f')
    return {next(s){assert.equal(M.mapOf(s).tiles[0],'..f');throw Error('abort')}}
  })(live)
  assert.equal(M.mapOf(live),before)
  assert.throws(()=>turn.next(live),/abort/)
  assert.throws(()=>host.run(live,()=>Promise.resolve()),/synchronous/)
  assert.throws(()=>host.run({...live,side:1},()=>{}),/active FFA/)
  assert.equal(M.mapOf(live),map)
  host.close()
  host.close()
  assert.throws(()=>host.run(live,()=>{}),/active FFA/)
})
