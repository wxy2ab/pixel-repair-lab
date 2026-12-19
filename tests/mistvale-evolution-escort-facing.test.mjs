import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chooseFacing,facing} from '../scripts/mistvale-evolution-escort-facing.mjs'

const move={kind:'move',id:3,x:1,y:0,z:0}
const rear={side:0,id:2,hp:15,x:1,y:1}
const guard={side:0,id:3,hp:45,x:0,y:0,mp:4}
const foe={side:1,id:8,hp:9,x:4,y:1}
function scene(){
  const v={round:12,phase:'playing',side:0,units:[rear,guard,foe],fog:true}
  const path=(x,y)=>({x,y,cost:1,path:[{x,y}]})
  const M={v4Visible:v=>v,explored:()=>true,formation:()=>'armor',neighbors:()=>[],
    distance:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),mapOf:()=>({tiles:['.....','.....']}),
    moves:()=>[path(1,0),path(2,1)],groundPower:()=>2,
    stats:()=>({mp:4,attacks:[{reach:3,magic:false,damage:6,strikes:2}]}),
    canScreen:(a,b,c)=>a.y===b.y&&b.y===c.y&&a.x>c.x&&c.x>b.x}
  return {M,v}
}
test('a visible ranged approach can change the shield landing, without altering unit or move order',()=>{
  const {M,v}=scene()
  const q=chooseFacing(M,v,rear.id,move)
  assert.deepEqual(q.action,{...move,x:2,y:1})
  assert.ok(q.after.protection>q.before.protection)
  assert.deepEqual(move,{kind:'move',id:3,x:1,y:0,z:0})
  assert.equal(chooseFacing(M,v,rear.id,q.action),undefined)
})
test('hidden positions, magic attacks, unknown paths and a non-shield never justify the change',()=>{
  for(const patch of [{explored:(_,p)=>p.x!==4},{explored:(_,p)=>p.x!==2},
    {stats:()=>({mp:6,attacks:[{magic:true,reach:5}]})},{formation:()=>'wing'}]){
    const {M,v}=scene()
    assert.equal(chooseFacing({...M,...patch},v,rear.id,move),undefined)
  }
})
test('action and notification agree, with at most one redirected shield order',()=>{
  const {M,v}=scene(),events=[]
  const driver=facing(M,{notify:e=>events.push(e)},ctx=>live=>{
    let i=0
    return {next(){
      const stage=i++?'guard':'rear'
      const action=stage==='rear'?{...move,id:2}:move
      ctx.notify({round:live.round,stage,action,mode:'hold',escort:true})
      return action
    }}
  })
  for(const round of [12,13]){
    const turn=driver({...v,round})
    assert.equal(turn.next().id,2)
    const a=turn.next()
    assert.deepEqual(events.at(-1).action,a)
    assert.equal(a.x,round===12?2:1)
  }
  assert.equal(events.filter(t=>t.redirect).length,1)
})
