import test from 'node:test'
import assert from 'node:assert/strict'
import {runtime} from '../scripts/mistvale-evolution-runtime.mjs'
import {assembly,deploy,fortify,precontact} from '../scripts/mistvale-evolution-vigil-precontact.mjs'
import {compare,summarize} from '../scripts/mistvale-evolution-vigil-precontact-games.mjs'
import {stats} from '../scripts/mistvale-evolution-vigil-precontact-audit.mjs'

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
    stats:u=>u.type==='turtle'?{hp:54}:{hp:25,mp:5,attacks:[{reach:3}]},
    v4Visible:v=>({...Object.fromEntries(['round','side','commands','fog'].map(k=>[k,v[k]])),
      units:v.units.filter(u=>!v.fog||!u.side)}),
    mapOf:()=>map,explored:(s,v)=>v.x<2&&v.y<2,groundPower:()=>0,moves:()=>steps}
  return {M,live,chief,guard,enemy,steps}
}

test('directional post follows the visible threat and rejects blocked or costly paths',()=>{
  const {M,live,enemy,steps}=board()
  const pick=()=>deploy(M,live,assembly(M,live))
  assert.equal(pick().action.y,1)
  Object.assign(enemy,{x:3,y:0})
  assert.equal(pick().action.x,1)
  steps[0].cost=4
  assert.equal(pick(),undefined)
  steps[0].cost=1
  M.defensePreview=(s,u,p)=>p.x===1
  assert.equal(pick(),undefined)
})

test('an unseen enemy cannot alter a blind deployment and unexplored routes are rejected',()=>{
  const {M,live,enemy,steps}=board(true)
  const pick=()=>deploy(M,live,assembly(M,live))
  const prior=pick()
  assert.equal(prior.x.visible,0)
  Object.assign(enemy,{x:4,y:0})
  assert.deepEqual(pick(),prior)
  steps.forEach(t=>t.path.unshift({x:2,y:2,z:0}))
  assert.equal(pick(),undefined)
})

test('a ward uses the arrived group and saves points for the next turn',()=>{
  const {M,live,guard}=board()
  assert.equal(fortify(M,assembly(M,live),2),undefined)
  Object.assign(guard,{x:0,y:1})
  const f=assembly(M,live)
  assert.equal(fortify(M,f,0),undefined)
  assert.deepEqual(fortify(M,f,1).x.affected,[1,2])
  live.commands[0].points=2
  assert.equal(fortify(M,f,1),undefined)
  assert.equal(fortify(M,f,2).action.order,'ward')
  live.commands[0].used=true
  assert.equal(fortify(M,f,2),undefined)
})

test('sector starts after the preparatory orders, sees fresh state and resumes outside the window',()=>{
  const {M,live,guard}=board()
  const tags=[],seen=[]
  const standard=()=>v=>{
    seen.push([v.round,v.commands[0].used])
    return {next:()=>({kind:'end'})}
  }
  const planner=precontact(M,{notify:e=>tags.push(e)},6,standard)
  const d=planner(live)
  const a=d.next(live)
  assert.equal(a.kind,'move')
  Object.assign(guard,{x:a.x,y:a.y})
  assert.equal(d.next(live).order,'ward')
  assert.equal(seen.length,0)
  live.commands[0].used=true
  assert.equal(d.next(live).kind,'end')
  assert.deepEqual(tags.map(t=>[t.elapsed,t.opening]),[[1,true],[1,false]])
  live.round=9
  assert.equal(d.next(live),null)
  assert.equal(planner(live).next(live).kind,'end')
  assert.deepEqual(seen,[[7,true],[9,true]])
})

test('matching a tagged command is not a change, divergent prefixes or untagged changes fail',()=>{
  const trace=[[1,4,{kind:'move'}],[1,6,{kind:'order'}]]
  const old={trace,hash:'shared'}
  const trial={...old,events:[{stage:'earlyPost',elapsed:0,offset:0,round:4}]}
  assert.equal(compare(old,trial,4,1),null)
  trial.trace=[trace[0],[1,6,{kind:'end'}]]
  const change=compare(old,trial,4,1)
  assert.equal(change.round,6)
  const row={change,contact:6,stages:[],results:{trial:{at:7,ahead:0},control:{at:7,ahead:0}}}
  assert.equal(summarize('test',[row]).changedBeforeContact,0)
  trial.events[0].offset=2
  assert.throws(()=>compare(old,trial,4,1))
  trial.events=[]
  assert.throws(()=>compare(old,trial,4,1))
})

test('a lost screen, an eligible attack, and a surviving seat are distinct audit outcomes',()=>{
  const base={m:{contact:{clock:7},fall:{clock:7},out:{clock:7}}}
  const posts=[{guard:1,lord:true,held:true,adjacent:false},{guard:2,lord:true}]
  const hits=[{channel:'physicalRanged',ward:true,post:1,screens:[3]}]
  const trial={m:{contact:{clock:7,offset:13}},hits,posts}
  const report=stats([{id:'test',base,sector:base,trial,change:{offset:12}}])
  assert.equal(report.postsAtOwnEnd.total,1)
  assert.equal(report.postsAtOwnEnd.stillCoveringPosition,0)
  assert.equal(report.immediateReplies.eligible,1)
  assert.equal(report.immediateReplies.screenedByPost,0)
  assert.equal(report.immediateReplies.warded,1)
  assert.equal(report.shiftFromSector.out.unpaired,1)
  assert.equal(report.changedBeforeActualContact,1)
})
