import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {field} from '../scripts/mistvale-evolution-vigil-field.mjs'
import {escort,vigil} from '../scripts/mistvale-evolution-vigil-policy.mjs'
import {trials} from '../scripts/mistvale-evolution-vigil-games.mjs'

// A narrow firing lane. The bow at 12 needs four lots of 2 MP
// to fire from 4 at the lord at 2. The escort can occupy 3.
function lane(){
  const tiles=[Array(13).fill('.')]
  const map={layers:[{w:13,h:1,tiles}],rules:{victory:'leaders'},economy:{plots:[{x:10,y:0,z:0}]}}
  const unit=(id,type,x,side=0)=>({id,type,x,side,y:0,z:0,hp:50,mp:3,acted:false})
  const chief=unit(1,'leader',2),archer=unit(2,'bow',12,1)
  const guard=unit(3,'line',0),medic=unit(4,'priest',1)
  const shrine={side:1,level:3,branch:1,type:'sanctum'}
  const hidden=new Set()
  const s={round:8,seat:1,phase:'playing',side:0,fog:'all',gold:[0,0],
    commands:[{points:2,used:false}],units:[chief,archer,guard,medic],eco:{sites:[shrine]},
    get seed(){assert.fail('read seed')},get rng(){assert.fail('read RNG')}}
  const distance=(a,b)=>Math.abs(a.x-b.x)
  const M={distance,v4Visible:v=>v,mapOf:()=>map,explored:(s,p)=>!hidden.has(p.x),
    neighbors:(x,y,z)=>[{x:x-1,y,z},{x:x+1,y,z}],sight:()=>true,
    abilities:u=>u===medic?['heal']:[],skills:{heal:{kind:'heal',spCost:2}},
    skillPreview:(s,id,skill,target)=>id===medic.id&&target===chief.id?{amount:12}:null,
    formation:u=>u.type,groundPower:()=>0,usable:()=>false,economy:{quote:()=>null},
    stats:u=>({hp:50,mp:2,reach:2,heal:0,mobility:{},attacks:[{damage:100,strikes:1,reach:2}]}),
    canScreen:(u,target,g)=>distance(u,target)>=2&&distance(target,g)===1&&distance(u,g)===distance(u,target)-1,
    terrainInfo:(v,x,y)=>({cost:tiles[y][x]==='m'?Infinity:tiles[y][x]==='f'?2:1}),
    moves:(v,id)=>id===guard.id?[{x:3,y:0,z:0,cost:3,path:[{x:3,y:0,z:0}]}]:[],
    recruitCells:()=>[{x:3,y:0,z:0}]}
  return {M,s,tiles,hidden,chief,guard,archer,medic,shrine}
}

test('terrain, movement caps, visibility and production change the public warning',()=>{
  const {M,s,tiles,chief,shrine,archer}=lane()
  const danger=()=>field(M,s)?.dangers[0]
  assert.equal(danger().legs,4)
  assert.equal(danger().spent,8)
  tiles[0][11]='f'
  assert.equal(danger().legs,5)
  tiles[0][11]='m'
  assert.equal(danger(),undefined)
  tiles[0][11]='.'
  shrine.level=2
  assert.equal(danger(),undefined)
  archer.x=8
  assert.equal(danger().legs,2)
  archer.guard=true
  assert.equal(danger(),undefined)
  archer.x=chief.x+2
  assert.equal(danger().legs,0)
})
test('unseen terrain, enemy data, inventory and production are never read',()=>{
  const {M,s,tiles,hidden}=lane()
  hidden.add(7)
  Object.defineProperty(tiles[0],7,{get(){assert.fail('unknown terrain')}})
  s.units.push({side:1,hp:40,x:7,y:0,get type(){assert.fail('unknown soldier')}})
  Object.defineProperty(s,'bag',{get(){assert.fail('inventory')}})
  const stats=M.stats
  M.stats=u=>{assert.notEqual(u.x,7);return stats(u)}
  assert.equal(field(M,s).x.supply,1)
  hidden.add(10)
  Object.defineProperty(s.eco.sites,0,{get(){assert.fail('unknown production')}})
  assert.equal(field(M,s),undefined)
})
test('escort respects the last recruitment slot, occupied lanes, readiness and legal menu',()=>{
  const {M,s,tiles,guard,chief,hidden}=lane()
  const pick=()=>escort(M,s,field(M,s))
  assert.equal(pick().action.id,guard.id)
  tiles[0][chief.x]='k'
  assert.equal(pick(),undefined)
  tiles[0][chief.x]='.'
  guard.acted=true
  assert.equal(pick(),undefined)
  guard.acted=false
  hidden.add(3)
  assert.equal(pick(),undefined)
  hidden.clear()
  M.moves=()=>[]
  assert.equal(pick(),undefined)
})
test('the real turn order places the shield before healing and issuing a group ward',()=>{
  const {M,s,chief,guard,medic}=lane(),events=[]
  chief.hp=36
  let starts=0
  const ctx={notify:e=>events.push(e),fallback:v=>{
    starts++
    assert.equal(v.commands[0].used,true)
    return {next:()=>({kind:'end'})}
  }}
  const player=vigil(M,ctx)(s)
  const move=player.next(s)
  assert.deepEqual(move,{kind:'move',id:guard.id,x:3,y:0,z:0})
  guard.x=move.x
  guard.mp=0
  assert.equal(field(M,s).x.guards,1)
  assert.deepEqual(player.next(s),{kind:'skill',skill:'heal',id:medic.id,target:chief.id})
  medic.acted=true
  chief.hp+=12
  assert.equal(starts,0)
  assert.deepEqual(player.next(s),{kind:'order',order:'ward',id:chief.id})
  s.commands[0].used=true
  assert.deepEqual(player.next(s),{kind:'end'})
  assert.equal(starts,1)
  assert.deepEqual(events.map(e=>[e.opening,e.stage]),[[true,'escort'],[false,'heal'],[false,'ward']])
})
test('a denied purchase and a spent chief cannot generate an invented heal or post-attack retreat',()=>{
  const {M,s,chief,guard,archer,medic}=lane()
  archer.x=4
  chief.hp=24
  chief.acted=guard.acted=medic.acted=true
  s.commands[0].used=true
  M.moves=()=>assert.fail('movement after acting')
  const end={kind:'end'},ctx={notify:()=>assert.fail('unexpected order'),fallback:()=>({next:()=>end})}
  assert.equal(vigil(M,ctx)(s).next(s),end)
})
test('optional training archive reproduces every link and emitted order',
  {skip:!existsSync(join(trials.dir,'vigil','hard','summary.json'))&&'Training archive unavailable'},()=>{
    const db=trials.readTrial('hard','vigil')
    assert.equal(db.jobs.length,69)
    assert.ok(db.summary.changed>0)
    for(const job of db.jobs){
      const {row,data}=trials.unpack(job)
      assert.deepEqual(row,db.rows[job.j])
      for(const event of data.events){
        assert.equal(event.x.round,event.round)
        assert.ok(event.x.extended>0||event.x.near>0)
        assert.deepEqual(data.trace[event.offset],[row.seat,event.round,event.action])
      }
    }
  })
