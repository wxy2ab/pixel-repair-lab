import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {assembly} from '../scripts/mistvale-evolution-vigil-precontact.mjs'
import {station,lines,rays} from '../scripts/mistvale-evolution-vigil-rays.mjs'

function board(hidden=false){
  const p=(x,y)=>({x,y,z:0}),r=runtime()
  const chief={...p(0,0),id:1,type:'leader',side:0,hp:50}
  const guard={...p(1,1),id:2,type:'turtle',side:0,hp:49,mp:3}
  const enemy={...p(0,3),id:3,type:'archer',side:1,hp:25,mp:0}
  const live={side:0,seat:2,phase:'playing',round:7,fog:hidden,commands:[{points:3,used:false}],
    units:[chief,guard,enemy],get rng(){throw Error('private randomness')}}
  const map={rules:{victory:'leaders'},layers:[{w:5,h:5,tiles:['.....','.....','.....','.....','.....']}]}
  const steps=[p(1,0),p(0,1)].map(p=>({...p,cost:1,path:[p]}))
  const M={distance:r.distance,canScreen:r.canScreen,formation:r.formation,recipients:r.recipients,
    stats:u=>u.type==='turtle'?{hp:54}:{hp:25,mp:5,reach:3,attacks:[{reach:3,damage:8,strikes:2}]},abilities:()=>[],sight:()=>true,neighbors:r.neighbors,terrainInfo:()=>({cost:1}),
    v4Visible:v=>({...Object.fromEntries(['round','side','commands','fog'].map(k=>[k,v[k]])),
      units:v.units.filter(u=>!v.fog||!u.side)}),
    mapOf:()=>map,explored:(s,v)=>v.x<2&&v.y<2,groundPower:()=>0,moves:()=>steps}
  return {M,live,chief,guard,enemy,steps}
}


test('a projected firing cell changes which side to protect independently of the current cell',()=>{
  const {M,live,guard}=board()
  const f=assembly(M,live)
  const pick=(x,y)=>station(M,live,f,'initial',()=>[{p:{x,y,z:0},value:6}])
  assert.equal(pick(0,3).action.y,1)
  assert.equal(pick(3,0).action.x,1)
  guard.type='rider'
  assert.equal(pick(3,0),undefined)
})
test('a mage does not provide a physical ray and fog cannot reveal it',()=>{
  const {M,live}=board()
  M.stats=()=>({mp:6,reach:4,attacks:[{reach:4,magic:true}]})
  const f=assembly(M,live)
  assert.deepEqual(lines(M,f,f.targets[0]),[])
  live.fog=true
  const unknown=assembly(M,live)
  const ring=lines(M,unknown,unknown.targets[0])
  assert.ok(ring.length&&ring.every(t=>!t.observed&&M.distance(t.p,unknown.lord)===2))
})
test('reachable firing lines include movement and exclude magic that dominates the same hex',()=>{
  const {M,live,enemy}=board()
  const f=assembly(M,live)
  M.forecast=(s,u,t,a)=>({attacker:{multiplier:100,magic:a.magic}})
  M.exchangeOdds=(u,t,duel)=>({dealt:duel.attacker.magic?30:10,kill:0,loss:0})
  const physical=lines(M,f,f.targets[0])
  assert.ok(physical.some(t=>t.observed&&M.distance(t.p,enemy)>0))
  assert.ok(physical.every(t=>M.distance(t.p,f.lord)>=2))
  M.stats=()=>({mp:5,reach:3,attacks:[{reach:3,damage:8,strikes:2},{reach:3,magic:true,damage:14,strikes:2}]})
  assert.deepEqual(lines(M,f,f.targets[0]),[])
})
test('an end check may correct the formation with the last available movement once',()=>{
  const {M,live,guard}=board(true)
  const events=[]
  guard.mp=0
  const base=()=>()=>({next:()=>{guard.mp=3;return {kind:'end'}}})
  const d=rays(M,{notify:e=>events.push(e)},7,base)(live)
  assert.equal(d.next(live).kind,'move')
  assert.equal(events[0].x.phase,'final')
  assert.equal(d.next(live).kind,'end')
})
