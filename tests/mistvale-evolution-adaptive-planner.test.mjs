import test from 'node:test'
import assert from 'node:assert/strict'
import {candidate,expand,learn,estimate,choose} from '../scripts/mistvale-evolution-adaptive-planner.mjs'

const copy=x=>JSON.parse(JSON.stringify(x))
function node(kind,name,type,x={},round=3){
  return {kind:'edit-'+kind,round,natural:0,offset:43,origin:{offset:35},
    options:[{name:'keep',action:type?[{type}]:null},
      {name,action:type?[{type:'replacement'}]:null,x:{sides:3,limited:1,...x}}]}
}
function move(at,family,from=40,hint=.5){
  return {at,choice:1,from,family,hint,detail:'sample',context:family+'/start/multi/limited'}
}
function record(options=[],extra={}){
  return {parent:-1,depth:0,move:null,length:100,cost:{actions:100},options,duplicate:false,
    outcome:{win:false,score:-.85},signals:{turns:10,attacks:15,repeat:7,developed:3},...extra}
}
const child=(q,options=[],extra={})=>record(options,{move:q,depth:1,parent:0,...extra})
const improved={turns:20,attacks:39,repeat:14,developed:8}

test('The frontier uses menu observations and the turn checkpoint, skipping old decisions and the natural action',()=>{
  const axis=node('axis','redirect',null,{span:1})
  axis.options.push({...axis.options[1],x:{...axis.options[1].x,span:3}})
  const path={nodes:[
    {kind:'strategy'},axis,node('upgrade','branch','market'),
    node('army','speed','boltguard',{sides:2,limited:0},7),
    node('strike','leader','archer',{foes:1,lord:1},8),
    node('capital','capital','guild')
  ],get outcome(){throw Error('read future result')},get trace(){throw Error('read future commands')}}
  const list=expand(path)
  assert.deepEqual(list.map(q=>[q.at,q.choice,q.family,q.detail]),[
    [1,1,'redirect','1'],[1,2,'redirect','3'],[2,1,'branch','market'],
    [3,1,'army','boltguard/speed'],[4,1,'strike','leader'],[5,1,'capital','replacement']])
  assert.ok(list.every(q=>q.from===35&&Number.isFinite(q.hint)))
  assert.equal(list[2].context,'branch/start/multi/limited')
  assert.equal(list[3].context,'army/develop/duel/open')
  assert.equal(list[4].context,'strike/contact/multi/limited')
  assert.ok(list[1].hint>list[0].hint)
  assert.ok(list[4].hint>candidate(node('strike','retarget','archer',{foes:1},8),4,1).hint)
  assert.deepEqual(expand(path,2),list.slice(3))
  assert.deepEqual(expand(path,5),[])
  assert.deepEqual(expand({nodes:[]}),[])
})

test('Learning charges duplicates, clips progress relative to the parent and attributes the win to the final edit',()=>{
  const a=move(1,'army'),b={...move(2,'army'),detail:'second'},c=move(3,'branch')
  const records=[record([a,c]),
    child(a,[b],{signals:improved,outcome:{win:false,score:.25},cost:{actions:70}}),
    child(c,[],{duplicate:true,cost:{actions:30}}),
    child(b,[],{parent:1,depth:2,outcome:{win:true,score:1},cost:{actions:80}})]
  const old=copy(records),table=learn(records)
  assert.deepEqual(records,old)
  assert.deepEqual(table.army,{trials:2,wins:1,reward:1.12,work:1.5})
  assert.deepEqual(table[a.context],table.army)
  assert.deepEqual(table['army:sample'],{trials:1,wins:0,reward:.12,work:.7})
  assert.deepEqual(table['army:second'],{trials:1,wins:1,reward:1,work:.8})
  assert.deepEqual(table.branch,{trials:1,wins:0,reward:-.15,work:.3})
  // Matching the better parent gives no extra credit for its earlier gains.
  const repeated=child(b,[],{parent:1,depth:2,signals:improved,outcome:records[1].outcome})
  assert.equal(learn([records[0],records[1],repeated])['army:second'].reward,0)
  assert.deepEqual(learn([records[0]]),{})
  const running=learn(records)
  assert.equal(learn(copy(records),running),running)
  assert.deepEqual(running.army,{trials:4,wins:2,reward:2.24,work:3})
})

test('An earlier prior can change the first proposal without being changed by local search',()=>{
  const a=move(1,'army'),b=move(2,'branch'),rows=[record([a,b])]
  const prior=learn([record(),child(b,[],{outcome:{win:true,score:1}})])
  const saved=copy(prior)
  assert.equal(estimate(a,null),0)
  assert.equal(estimate(a,prior),0)
  assert.ok(estimate(b,prior)>0)
  const costly=copy(prior)
  for(const row of Object.values(costly))row.work=100
  assert.ok(estimate(b,costly)<estimate(b,prior))
  assert.equal(choose(rows).move,a,'stable menu order breaks a tie')
  assert.equal(choose(rows,prior).move,b)
  assert.deepEqual(choose(copy(rows),copy(prior)),choose(rows,prior))
  assert.equal(choose([...rows,child(b)],prior).move,a)
  assert.deepEqual(prior,saved)
})

test('The budget allows any fitting suffix, otherwise only the shortest ties, in any enumeration order',()=>{
  const costly=move(1,'army',10,3),exact=move(2,'branch',55,2)
  const short=move(3,'strike',70,1),other=move(4,'train',70,.4)
  const orders=[[costly,exact,short,other],[other,short,exact,costly],[exact,other,costly,short]]
  for(const options of orders){
    const records=[record(options)]
    for(const [remaining,want] of [[Infinity,costly],[90,costly],[89,exact],[45,exact],
      [44,short],[30,short],[29,short],[1,short]])
      assert.equal(choose(records,null,remaining).move,want)
    for(const remaining of [0,-1])assert.equal(choose(records,null,remaining),undefined)
  }
})

test('Suffix cost follows the candidate parent and used choices are local to each prefix',()=>{
  const first=move(1,'army',10),same=move(2,'train',60)
  const records=[record([first,same]),child(first,[same],{length:75,cost:{actions:65}})]
  assert.deepEqual(choose(records,null,15),{parent:1,move:same})
  assert.deepEqual(choose(records,null,40),{parent:0,move:same})
  records.push(child(same))
  assert.deepEqual(choose(records),{parent:1,move:same})
  records[1].duplicate=true
  assert.equal(choose(records),undefined)
})

test('Three stalled trials restart from the root while a promising line remains eligible for extension',()=>{
  const q=[move(1,'army'),move(2,'build'),move(3,'strike'),move(4,'hireHero')]
  const next=move(5,'branch')
  const records=[record(q),child(q[0],[next]),child(q[1]),child(q[2])]
  assert.deepEqual(choose(records),{parent:0,move:q[3]})
  records[1].signals=improved
  assert.deepEqual(choose(records),{parent:1,move:next})
  const before=copy(records)
  assert.deepEqual(choose(copy(records)),choose(records))
  assert.deepEqual(records,before)
  records[3].outcome.win=true
  assert.equal(choose(records),undefined)
  assert.equal(choose([]),undefined)
  assert.equal(choose([record()]),undefined)
})
