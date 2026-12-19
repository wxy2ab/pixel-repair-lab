import assert from 'node:assert/strict'
import test from 'node:test'
import {stepCost,observeLane,exposure,reserveLanes,firingOptions} from '../scripts/mistvale-evolution-muster-field.mjs'

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
test('refills discard spare movement instead of adding it to the next phase',()=>{
  assert.equal(stepCost(0,2,2,3,false),2)
  assert.equal(stepCost(2,2,2,3,false),4)
  assert.equal(stepCost(4,2,2,3,false),7)
  assert.equal(stepCost(4,1,2,3,false),5)
  assert.equal(stepCost(4,2,2,3,true),Infinity)
  assert.equal(stepCost(0,5,2,3,false),Infinity)
})
test('one lane per shooter and one shooter per lane, with reassignment',()=>{
  const slot=(id,point,need=1)=>({id,point,need,damage:20-id})
  const a=[slot(1,6),slot(1,8)],b=[slot(2,6)],c=[slot(3,8),slot(3,9,2)]
  const reserved=reserveLanes([a,b,c])
  assert.deepEqual(reserved,[a[1],b[0],c[1]])
  assert.equal(reserveLanes([[a[0]],b]).length,1)
  assert.deepEqual(reserveLanes([]),[])
})
test('a mobile contact decays and can be screened without tracking hidden enemies',()=>{
  const M={distance},memory=new Map()
  const goal={x:28,y:0},chief={x:0,y:0}
  const shooters=[1,2,3].map(id=>({id,x:3,y:id,hp:28,mp:6}))
  const foes=[{id:5,x:6,y:2}]
  const rank={hp:28,reach:3,mp:6}
  const range=new Map([...shooters,...foes].map(u=>[u,rank]))
  const c={s:{round:11},line:shooters,chief,foes,range}
  const danger=()=>exposure(M,c,{goal},memory)
  observeLane(M,c,memory)
  assert.ok(danger().hold)
  const old=danger().risk
  foes[0].x=70
  c.foes=[]
  c.s.round++
  observeLane(M,c,memory)
  assert.ok(danger().hold&&danger().risk<old)
  assert.equal(memory.get(5).x,6)
  const guards=[1,2,3].map(id=>({x:4,y:id,hp:45}))
  for(const u of guards)range.set(u,{hp:45,reach:1,mp:5})
  c.line=shooters.concat(guards)
  assert.ok(!danger().hold)
  c.line=shooters
  c.s.round+=2
  observeLane(M,c,memory)
  assert.equal(danger().risk,0)
  assert.equal(memory.size,0)
})
function road(hidden){
  const w=11,tiles=[new Proxy(Array(w).fill('h'),{get(row,key){
    if(hidden&&Number(key)>1)throw Error('Exposed fog tile')
    return row[key]
  }})]
  const u={id:1,x:0,y:0,type:'ranged',hp:24,mp:2}
  const rank={hp:24,mp:3,reach:2,attacks:[{damage:6,strikes:3,reach:2}]}
  const c={s:{fog:hidden},map:{layers:[{w,h:1,tiles}]},line:[u],chief:{z:0},foes:[],range:new Map([[u,rank]])}
  const M={distance,neighbors:x=>[x+1,x-1].map(x=>({x,y:0,z:0})),
    sight:(_s,_p,_goal,rows)=>rows[0][9]===(hidden?'.':'h'),explored:(_,p)=>p.x<=1,
    terrainInfo:(_s,x)=>{
      if(hidden&&x>1)throw Error('Unobserved terrain cost')
      return {cost:2}
    },forecast:()=>{throw Error('Unseen leader forecast')}}
  return firingOptions(M,c,{goal:{x:10,y:0}})
}
test('eight difficult hexes require seven full refills, not five pooled ones',()=>{
  const [options]=road(false)
  assert.equal(options[0].need,7)
  assert.equal(options[0].spent,22)
  assert.deepEqual(options[0].path,[1,2,3,4,5,6,7,8])
})
test('unseen terrain and target attributes are never looked up',()=>{
  const [options]=road(true)
  assert.equal(options[0].blind,7)
  assert.equal(options[0].damage,6*3*.65)
})
