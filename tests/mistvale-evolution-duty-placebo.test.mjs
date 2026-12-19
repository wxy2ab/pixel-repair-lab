import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {dir,restrict,run} from '../scripts/mistvale-evolution-duty-placebo.mjs'
import {read} from '../scripts/mistvale-v13-auto-jobs.mjs'

const rear={kind:'move',id:2,x:1,y:0,z:0},guard={kind:'move',id:3,x:2,y:0,z:0}
const plan={guard:3,gun:2,actions:[rear,guard],rear,front:guard}
function scene(){
  const v={phase:'playing',side:0,fog:true,
    units:[{id:2,x:0,y:0,side:0,hp:10,mp:3},{id:3,x:4,y:0,side:0,hp:12,mp:3}]}
  const map={tiles:['.....']}
  const M={v4Visible:v=>v,mapOf:()=>map,explored:()=>true,
    distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),
    moves:(s,id)=>{
      assert.equal(s,v)
      assert.equal(id,3)
      return s.units.some(u=>u.x===2)?[]:[{x:2,y:0,z:0,cost:2,path:[{x:3,y:0},{x:2,y:0}]}]
    }}
  return {v,map,M}
}
test('rear and complete pair retain original destinations without changing the plan',()=>{
  const {M,v}=scene(),copy=structuredClone(plan)
  assert.equal(restrict(M,v,plan,'pair'),plan)
  assert.deepEqual(restrict(M,v,plan,'rear').actions,[rear])
  assert.deepEqual(restrict(M,v,{...plan,actions:[guard]},'rear').actions,[])
  assert.deepEqual(plan,copy)
  assert.throws(()=>restrict(M,v,plan,'unsupported'))
})
test('the guard cannot pass through fog or use the occupied rear tile on the unmodified board',()=>{
  const {M,v,map}=scene()
  assert.deepEqual(restrict(M,v,plan,'guard').actions,[guard])
  v.units[0].x=2
  assert.deepEqual(restrict(M,v,plan,'guard').actions,[])
  v.units[0].x=0
  M.explored=(s,p)=>p.x!==3
  assert.deepEqual(restrict(M,v,plan,'guard').actions,[])
  M.explored=()=>true
  for(const tile of ['k','v','w']){
    map.tiles[0]='..'+tile+'..'
    assert.deepEqual(restrict(M,v,plan,'guard').actions,[])
  }
  map.tiles[0]='.....'
  v.units[1].acted=true
  assert.deepEqual(restrict(M,v,plan,'guard').actions,[])
})
test('all four archived contrasts bind the same four post-selected seats and preserve the prefix',
  {skip:!existsSync(join(dir,'summary.json'))&&'Optional diagnostic archive absent',timeout:120000},()=>{
    const {summary}=run({verify:true})
    const rows=read(join(dir,'rows.json'))
    assert.equal(rows.length,16)
    assert.deepEqual([...new Set(rows.map(r=>r.id))],['3-4','6-68','6-99','8-52'])
    for(const [arm,games] of Map.groupBy(rows,r=>r.arm)){
      assert.equal(games.length,4)
      assert.deepEqual(games.filter(g=>g.result.win).map(g=>g.id),summary.won[arm])
      assert.ok(games.every(g=>g.same>0))
      if(arm==='one')assert.ok(games.every(t=>t.orders===1&&t.stages[0]==='rear'))
    }
  })
