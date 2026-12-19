import assert from 'node:assert/strict'
import test from 'node:test'
import {firingLine,stockPlan} from '../scripts/mistvale-evolution-joint-reach.mjs'

function scenario({cost=1,hidden=false,weapon=2}={}){
  const chief={id:0,z:0},p={id:1,hp:30,type:'archer',x:0,y:0,z:0,mp:2}
  const line=[p,{...p,id:2,acted:true},{...p,id:3,z:1},{...p,id:4,guard:true}]
  const rank={mp:3,reach:weapon,attacks:[{reach:weapon,damage:10,strikes:2}],hp:30}
  const range=new Map(line.map(u=>[u,rank]))
  range.set(chief,{hp:25})
  const tiles=[new Proxy(Array(11).fill('.'),{get(row,x){
    if(hidden&&Number(x)>1)throw Error('Read an unexplored tile')
    return row[x]
  }})]
  const c={chief,line,range,map:{layers:[{tiles,w:11,h:1}]},s:{fog:hidden},foes:[]}
  const M={
    neighbors:x=>[x-1,x+1].map(x=>({x,y:0,z:0})),
    distance:(a,b)=>Math.abs(a.x-b.x),explored:(_,p)=>p.x<=1,
    terrainInfo:(_,x)=>{
      if(hidden&&x>1)throw Error('Asked for unexplored terrain cost')
      return {cost}
    },
    sight:(_s,_a,_b,rows)=>rows[0][5]==='.',
    forecast:()=>{
      if(hidden)throw Error('Forecast with hidden terrain')
      return {attacker:13,defender:2}
    },
    expected:value=>value
  }
  const goal={x:10,y:0,z:0},target={goal,lord:hidden?null:goal}
  return {M,c,target}
}
test('only active allies on the same layer contribute their individual refill budgets',()=>{
  const {M,c,target}=scenario()
  const team=firingLine(M,c,target)
  assert.deepEqual(team,[{id:1,mp:8,need:2,damage:13,counter:2,point:8}])
  c.line[0].mp=0
  assert.equal(firingLine(M,c,target)[0].need,3)
  c.line[0].acted=true
  assert.deepEqual(firingLine(M,c,target),[])
})
test('movement costs and attack range change the supply estimate',()=>{
  const predict=opts=>{
    const {M,c,target}=scenario(opts)
    return firingLine(M,c,target)[0].need
  }
  assert.equal(predict({cost:2}),5)
  assert.equal(predict({weapon:5}),1)
})
test('fog estimates avoid hidden costs, tiles and combat forecasts',()=>{
  const {M,c,target}=scenario({hidden:true})
  const [u]=firingLine(M,c,target)
  assert.equal(u.damage,13.4)
  assert.ok(u.mp>8)
})
function choose({actions=0,held=0,stock=40,need=5,defense=20}={}){
  const M={economy:{
    recipes:{tailwind:{cost:{wood:2},need:'sanctum',branch:1,level:3}},
    plotIndex:()=>0,siteLevel:()=>3,production:()=>({wood:0}),
    prices:()=>({sell:1,buy:3})
  },v11Orders:{funds:()=>stock},townLimits:()=>({actions}),townCounts:()=>({actions:0}),
  capitalLevel:()=>3,buildingGate:()=>({capital:2}),income:()=>0,ecoStock:()=>({wood:stock})}
  const c={s:{round:1,eco:{sites:[{side:0,branch:1}]},bag:{tailwind:held}},map:{limit:20}}
  const team=[{id:1,need:0,damage:10,counter:0},{id:2,need,damage:10,counter:0}]
  return stockPlan(M,c,{lord:{hp:defense}},team)
}
test('immediate attacks, a longer burst and staging respect leader HP and town slots',()=>{
  assert.equal(choose({defense:10}).pick.n,0)
  assert.equal(choose().pick.n,5)
  assert.equal(choose({need:2}).pick.n,2)
  const {pick}=choose({actions:1})
  assert.deepEqual([pick.n,pick.wait,pick.advance,pick.cost],[3,2,2,6])
})
test('do not spend promised resources, but held supplies remain usable',()=>{
  assert.deepEqual(choose({stock:0}).plans.map(t=>t.n),[0])
  assert.equal(choose({held:5,stock:0}).pick.n,5)
})
