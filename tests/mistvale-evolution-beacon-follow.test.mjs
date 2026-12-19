import test from 'node:test'
import assert from 'node:assert/strict'
import {impact,compare,analyze} from '../scripts/mistvale-evolution-beacon-forecast.mjs'
import {grade,adjust} from '../scripts/mistvale-evolution-beacon-escort.mjs'
import {holdLine,linked} from '../scripts/mistvale-evolution-beacon-anchor.mjs'
import {opportunity,stats} from '../scripts/mistvale-evolution-beacon-inside.mjs'
import {verifyResult,choice,tally,overview} from '../scripts/mistvale-evolution-beacon-adapt.mjs'
import {audit,make} from '../scripts/mistvale-evolution-beacon-harvest.mjs'
import {select,sample} from '../scripts/mistvale-evolution-beacon-arena-v2.mjs'

const distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)
const point=(x,y=0,id=1)=>({x,y,z:0,id})
const M={distance,formation:u=>u.type}
test('a window begins at the actual order and counts seat wrap exactly once',()=>{
  const d={offset:60,round:4},forecast={actor:0,zone:{meeting:point(4),fixed:point(8),home:point(0)}}
  const a={actor:0,defender:1,from:point(3),to:point(4),kind:'attack',offset:61,round:8}
  const b=impact(M,[{...a,offset:59},{...a,defender:2},a],d,1,forecast)
  assert.equal(b.step,4)
  assert.equal(b.meeting,0)
  assert.equal(b.expected,true)
  assert.equal(impact(M,[{...a,round:9}],d,1,forecast),null)
  assert.equal(impact(M,[{...a,actor:2}],d,1,forecast),null)
})
test('same side and nearby impact do not imply identical units or time',()=>{
  const a={actor:2,from:point(0),to:point(1),step:3,kind:'attack',expected:true,meeting:0,home:6,fixed:7}
  const b={...a,from:point(1,0,2),to:point(5),step:4}
  const x=compare(M,a,b)
  assert.ok(x.same&&x.near&&!x.pair&&!x.exact)
  const t=analyze([x,compare(M,a,null),compare(M,null,null)])
  assert.equal(t.n,3)
  assert.equal(t.a.n,2)
  assert.equal(t.b.n,1)
  assert.equal(t.a.coverage.meeting.within4,2)
  assert.equal(compare(M,a,{...b,to:{...b.to,z:1}}).near,false)
})
const screen={stage:'deploy',action:{kind:'move',id:2,x:1,y:2,z:0},round:7,role:'screen',side:2}
const prior={round:5,side:1,id:3,role:'archer',meeting:point(4,2)}
test('a second deployment needs a live, different front within two rounds',()=>{
  const members=new Map([[3,prior]])
  assert.equal(linked(members,screen).length,1)
  for(const q of [{side:1},{round:8},{round:4},{action:{id:3}}])assert.deepEqual(linked(members,{...screen,...q}),[])
  const e={stage:'muster',...prior,action:{id:3}}
  assert.ok(opportunity([e,screen]))
  assert.ok(!opportunity([screen,e]))
  assert.ok(!opportunity([e,{...screen,role:'striker'}]))
  assert.equal(holdLine({},null,members,{...screen,stage:'exchange'}),undefined)
})
test('moving the guard can expose an archer even if the guard is safe',()=>{
  const a={role:'screen',u:point(3,2,2)},b={role:'archer',u:point(4,2,3)}
  const team={roles:[a,b],foes:[{u:point(6,2),r:{reach:1,mp:3}}]}
  const members=new Set([2,3])
  const close=grade(M,team,a,members,point(3,2))
  const away=grade(M,team,a,members,point(0,2))
  assert.equal(close.unguarded,0)
  assert.equal(away.unguarded,1)
  assert.ok(close.harm<away.harm)
  assert.equal(adjust({},null,{kind:'attack',id:2},members),undefined)
  assert.equal(adjust({},null,{kind:'move',id:9},members),undefined)
})
test('quiet redeployment redirects the same screen to an ordinary adjacent tile',()=>{
  const unit=(id,x,type)=>({...point(x,2,id),type,side:0,mp:5,hp:10})
  const v={side:0,phase:'playing',units:[unit(1,2,'leader'),unit(2,3,'armor'),unit(3,4,'bow')]}
  const mock={...M,v4Visible:v=>v,stats:u=>({hp:10,mp:5,reach:u.type==='bow'?3:1}),
    groundPower:()=>0,mapOf:()=>({spawns:[],tiles:['......','......','......']}),
    moves:()=>[1,5].map(x=>({x,y:2,z:0,path:[],cost:2}))}
  const members=new Map([[3,prior]])
  const change=holdLine(mock,v,members,screen)
  assert.equal(change.action.id,screen.action.id)
  assert.deepEqual(change.protect,[{id:3,side:1,from:3,to:1}])
  mock.mapOf=()=>({spawns:[],tiles:['......','......','.....v']})
  assert.equal(holdLine(mock,v,members,screen),undefined)
})
const end={win:true,timeout:false,hash:'a'.repeat(64),rounds:5,actions:100,losses:2}
test('checked episodes reject contradictory wins, impossible costs and negative losses',()=>{
  verifyResult(end)
  for(const bad of [{hash:'m'},{timeout:true},{rounds:-1},{losses:-1},{actions:0}])
    assert.throws(()=>verifyResult({...end,...bad}))
  assert.throws(()=>tally([{budget:97,used:100,log:[{actions:100,used:100,finished:true,result:end}]}]))
})
test('new training challenge preserves the identity when net gains vanish',()=>{
  const h=n=>({forward:{prior:{gained:Math.max(0,n),lost:Math.max(0,-n)}}})
  assert.equal(choice([h(4)]).name,'learned')
  assert.equal(choice([h(4),h(-4)]).name,'keep')
  assert.equal(choice([h(8),h(-2),h(-2),h(1)]).name,'keep')
  const a={mode:'short',budget:25000,refine:false,used:15,saved:0,lossesSaved:0,completed:1,retries:0,improved:1}
  assert.equal(overview([{scores:[a,{...a,refine:true}]}])[0].totals.short.improved,1)
})
test('retaining a second winning route is different from rescuing a new loss',()=>{
  const loss={...end,win:false}
  const r=stats([{prior:loss,base:end,after:end},{prior:loss,base:loss,after:end}])
  assert.equal(r.gained,2)
  assert.equal(r.newWins,1)
  assert.deepEqual(audit([{repairs:1,link:'repair',results:{},policy:{base:end}},
    {repairs:0,link:'same',results:{x:end},policy:{base:end}},
    {repairs:0,link:'changed',results:{x:loss},policy:{base:end}}]),['repair','changed'])
  assert.equal(make({i:4,seat:1},end,{muster:null,safer:null,march:null}),null)
})
test('arena keeps inactive controls and every repaired seat',()=>{
  const t={players:2,staged:end,shared:end}
  const group={groups:{2:1},head:0,cut:0}
  const pick=select(t,{x:{players:2}},{...end,win:false},group,group)
  assert.equal(pick.results.beacon.win,false)
  assert.equal(pick.results.multi.win,true)
  const absent=select(t,null,end,group,group)
  const tasks=[0,1].map(seat=>({i:1,index:14,players:2,seat}))
  const sampleRows=tasks.map(t=>({...t,...absent,repairs:t.seat}))
  assert.equal(sample(tasks,sampleRows).filter(t=>!t.self).length,2)
})
