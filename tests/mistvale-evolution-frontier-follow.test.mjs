import assert from 'node:assert/strict'
import test from 'node:test'
import {support,follow} from '../scripts/mistvale-evolution-frontier-follow.mjs'

function fixture(){
  const unit=(id,x,y,role,side=0)=>({id,x,y,role,side,hp:20,mp:4})
  const foe=unit(3,5,2,'bow',1)
  const s={units:[unit(1,2,2,'bow'),unit(2,2,1,'line'),foe],side:0,phase:'playing',
    round:9,fog:true,config:{}}
  const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
  const M={distance,formation:t=>t.role,skillTurn:()=>{},v4Visible:v=>v,explored:(s,u)=>!u.secret,
    mapOf:()=>({tiles:Array(7).fill('.......')}),stats:u=>({hp:20,mp:4,reach:4,
      attacks:[{damage:12,strikes:2,magic:u.magic,reach:4}]}),
    canScreen:(p,t,u)=>u.role==='line'&&distance(u,t)===1&&distance(p,u)===distance(p,t)-1,
    sight:()=>true,evasion:()=>0,moves:(s,id)=>id===2?[{x:3,y:2,path:[],cost:2}]:[]}
  return {M,s,foe}
}
test('only help an ally who already moved and only from exposed physical firing origins',()=>{
  const {M,s,foe}=fixture(),moved=new Set([1])
  const end={kind:'end'}
  assert.equal(support(M,s,new Set(),end),undefined)
  assert.equal(support(M,s,moved,{kind:'attack'}),undefined)
  const p=support(M,s,moved,end)
  assert.deepEqual(p.action,{kind:'move',id:2,x:3,y:2,z:0})
  assert.equal(p.lines[0].foe,3)
  assert.equal(support(M,s,moved,p.action),undefined)
  foe.magic=true
  assert.equal(support(M,s,moved,end),undefined)
  foe.magic=false
  foe.secret=true
  assert.equal(support(M,s,moved,end),undefined)
})
test('opponent movement can create a covering opportunity, hidden paths are ignored',()=>{
  const {M,s,foe}=fixture(),moved=new Set([1])
  foe.x=6
  foe.y=4
  const pick=()=>support(M,s,moved,{kind:'end'})
  assert.equal(pick(),undefined)
  const menus=M.moves,step={x:6,y:3}
  M.moves=(state,id)=>id===3?[{x:5,y:2,cost:3,path:[step]}]:menus(state,id)
  assert.equal(pick().action.id,2)
  step.secret=true
  assert.equal(pick(),undefined)
})
test('scan and live controller agree on the first changed order, preserving moves on the real board',()=>{
  const {M,s}=fixture()
  const advance={kind:'move',id:1,x:2,y:2},end={kind:'end'}
  for(const notify of [undefined,()=>{}]){
    const log=[]
    let next=advance
    const start=follow(M,{notify,fallback:()=>({next:()=>next})},log)
    const turn=start(s)
    assert.equal(turn.next(),advance)
    next=end
    assert.equal(turn.next().id,2)
    assert.equal(turn.next(),end)
    assert.equal(log.length,1)
    assert.equal(log[0].original,end)
    assert.equal(s.units[1].mp,4)
    next=advance
    const expired=start({...s,round:s.round+5})
    assert.equal(expired.next(),advance)
    next=end
    assert.equal(expired.next(),end)
  }
})
