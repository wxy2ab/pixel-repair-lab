import test from 'node:test'
import assert from 'node:assert/strict'
import {quotes,sameShotCost} from '../scripts/mistvale-evolution-relief-response-cost.mjs'
import {observable} from '../scripts/mistvale-evolution-relief-response-visible.mjs'
import {choose,mode} from '../scripts/mistvale-evolution-relief-response-policy.mjs'
import {redirects,metrics,row} from '../scripts/mistvale-evolution-relief-response-metrics.mjs'
import {diagnostics} from '../scripts/mistvale-evolution-relief-response.mjs'
import {names} from '../scripts/mistvale-evolution-relief-response-policy.mjs'

const fire={id:1,kind:'attack',attack:0,target:3}
const guard={kind:'move',id:2,x:2,y:1}
function make(){
  const s={side:0,phase:'playing',config:{},fog:true,units:[
    {id:1,side:0,hp:30,mp:4,x:3,y:2},
    {id:2,side:0,hp:35,mp:4,x:3,y:1},
    {id:3,side:1,hp:30,mp:4,x:1,y:1},
    {id:4,side:1,hp:60,mp:4,x:0,y:1}
  ]}
  const M={
    v4Visible:v=>({...v,units:v.units.filter(t=>t.x>0)}),
    mapOf:()=>({tiles:['.....','....k','.....']}),
    moves:()=>[2,4,0].map(x=>({x,y:1,cost:1,path:[{x,y:1}]})),
    stats:()=>({hp:40,attacks:[{}],reach:4}),
    formation:()=>'line',
    distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    sight:()=>true,explored:(_,p)=>p.x>0,
    preview:(at,id,target)=>{
      assert.notEqual(target,4,'hidden target')
      const actor=at.units.find(u=>u.id===id)
      return {score:actor.x===3?16:actor.mp+1}
    },
    groundPower:()=>0,
    exchangeOdds:(_u,_e,r)=>({dealt:r.score,kill:0,taken:0,loss:0})
  }
  const pick={fire,guard,attack:fire,x:{changed:0,cover:8,kill:.25},role:'archer',
    solo:{total:12,back:11,front:5,actors:1,worst:{target:1}},
    joint:{total:9,back:7,front:6,actors:1,worst:{target:2}}}
  return {s,M,pick}
}
test('same shooting tile gives the public paired price, ignoring forged destination costs',()=>{
  const {s,M,pick}=make()
  const before=structuredClone(s)
  const x=observable(M,s,pick),v=M.v4Visible(s)
  const p=sameShotCost(M,v,2,{...guard,cost:4},fire,.25)
  assert.deepEqual(p,{free:12,fixed:3,price:9,canFire:true,couldFire:true,target:3,retainsHalf:false})
  for(const key of ['free','fixed','price','canFire'])assert.equal(x[key],p[key])
  assert.deepEqual([x.front,x.back,x.gap,x.balance,x.remaining],[1,4,3,-1,3])
  assert.deepEqual(s,before)
})
test('after the shot re-evaluate a live enemy without survival discount, skip illegal or special moves',()=>{
  const {s,M}=make()
  const price=quotes(M,M.v4Visible(s),2)
  assert.equal(price(guard).fixed,4)
  assert.equal(price({x:3,y:1}).price,0)
  for(const pos of [{x:4,y:1},{x:0,y:1},{x:2,y:2},{...guard,z:1}])assert.equal(price(pos),null)
  const missed=sameShotCost(M,M.v4Visible(s),2,guard,fire,1)
  assert.equal(missed.canFire,false)
  assert.equal(missed.free,0)
  assert.equal(missed.retainsHalf,true)
  assert.deepEqual(sameShotCost(M,M.v4Visible(s),2,guard,fire,1+Number.EPSILON),missed)
  assert.throws(()=>quotes(M,s,2,null,.5))
  assert.throws(()=>quotes(M,s,2,fire,1.2))
  s.units[1].acted=true
  assert.equal(sameShotCost(M,s,2,guard),null)
  assert.equal(sameShotCost(M,s,3,guard),null)
})
test('acceptance uses pre-shot attributes only and can keep a changed solo fire position',()=>{
  const x={role:'archer',free:10,fixed:5,changed:1,front:0}
  assert.equal(choose(x,'half'),true)
  assert.equal(choose({...x,fixed:4.99},'half'),false)
  assert.equal(mode(x),'joint')
  assert.equal(mode({...x,front:1}),'solo')
  assert.equal(mode({...x,role:'medic'},'ready','base'),false)
  assert.equal(mode({...x,changed:0},'stationary'),'joint')
  assert.equal(mode({...x,changed:0,fixed:0}),false)
  assert.equal(mode(null),false)
  assert.throws(()=>choose(x,'unfrozen'))
})
test('match first attacks of the same initially visible foe, never infer rerouting from simple totals',()=>{
  const hits=pairs=>pairs.map(([actor,target])=>({actor,target}))
  const a=hits([[3,1],[3,2],[4,2],[5,1],[6,1],[7,2]])
  const b=hits([[3,2],[3,1],[4,1],[5,2],[8,2],[7,2],[7,1]])
  assert.deepEqual(redirects(a,b,[3,4,6,7,8],1,2),{toGuard:[3],toShooter:[4]})
})
function fixture(){
  const obs=(target,screen)=>({atShooter:+(target===1),atGuard:+(target===2),screen,
    attacks:[{actor:3,target,physical:true,loss:6,guards:screen?[2]:[]}],
    next:{guard:true,shooter:true},end:{posted:true,adjacent:true},ally:0,
    netHP:6,replyLoss:0,deaths:0})
  return {index:10,i:1,seat:0,terrain:'map',players:2,cover:true,
    decision:{pick:make().pick},base:{win:false},solo:{win:false},joint:{win:true},
    obs:{solo:obs(1,0),joint:obs(2,0)},
    extra:{x:make().pick.x,visible:[3],solo:[{loss:7,dead:false}],joint:[]}}
}
test('separate a missing guard shot from damage diverted to guard and count a map once',()=>{
  const a=row(fixture())
  assert.deepEqual([a.y.attack,a.y.output,a.y.shooter,a.y.guard,a.y.team,a.y.redirect],[-1,-7,6,-6,0,true])
  const b={...a,y:{...a.y,won:-1},a:{...a.a,win:true},b:{...a.b,win:false}}
  const m=metrics([a,b])
  assert.deepEqual([m.n,m.maps,m.mapsPositive,m.mapsNegative,m.gain,m.loss,m.net],[2,1,0,0,1,1,0])
  const t=fixture()
  t.cover=false
  assert.throws(()=>row(t))
})
test('all opportunities count for online rules, only actual forced moves for diagnostics',()=>{
  const a=row(fixture()),b={...a,posted:false,a:a.b,y:{...a.y,attack:0,won:0}}
  const d=diagnostics({events:[a,b],votes:[a,b].map(()=>Object.fromEntries(names.map(k=>[k,true]))),
    controls:[{n:6,base:2,solo:3,joint:4}]})
  assert.equal(d.posted.n,1)
  assert.equal(d.rules.ready.accepted.n,2)
  assert.equal(d.rules.ready.gate.elseSolo,4)
  assert.equal(d.rules.ready.gate.n,6)
})
