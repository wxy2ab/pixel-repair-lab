import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {existsSync} from 'node:fs'
import {join} from 'node:path'
import {root,read,include,pareto,pending} from '../scripts/mistvale-evolution-inlet-lance-breakwater-book.mjs'
import {menu} from '../scripts/mistvale-evolution-inlet-lance-breakwater-policy.mjs'

setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
const y=(ch,rounds=10,losses=3)=>({hash:ch.repeat(64),win:true,winner:1,timeout:false,rounds,losses,actions:312})
const seat=(k=0)=>({i:7400+k,k,seat:1,terrain:'f'.repeat(64),n:2,goal:'leaders',arm:'guild',
  wins:[],frontier:[],attempts:[],stopped:false})
const diff={offset:22,round:8,prior:{kind:'end'},action:{kind:'move'}}
const old={kind:'history',name:'contact',arm:'focus'}
const fresh={kind:'sweep',step:6,arm:'focus'}

test('same trace from two controllers gets one vote and both references',()=>{
  const a=seat(),b=seat(1)
  include(a,y('a'),diff,old)
  include(a,y('a'),diff,fresh)
  include(a,y('a'),diff,structuredClone(old))
  include(b,y('a'),diff,old)
  eq(a.wins.length,1)
  eq(b.wins.length,1)
  eq(a.wins[0].sources,[old,fresh])
  eq(a.frontier,[y('a').hash])
})
test('a conflicting terminal or first divergence for one hash aborts the merge',()=>{
  const a=seat()
  include(a,y('a'),diff,old)
  assert.throws(()=>include(a,y('a',9),diff,fresh))
  assert.throws(()=>include(a,y('a'),{...diff,offset:23},fresh))
  eq(a.wins[0].sources,[old])
})
test('losses, timeouts, other-seat wins and malformed metrics cannot claim a rescue',()=>{
  for(const changes of [{win:false,winner:0},{winner:0},{timeout:true},{rounds:0},{losses:-1},
    {actions:0},{hash:'broken'}])assert.throws(()=>include(seat(),{...y('a'),...changes},diff,old))
  assert.throws(()=>include(seat(),y('a'),null,old))
})
test('Pareto ties preserve different executions and retain a faster but costlier win',()=>{
  const list=[y('a',9,5),y('b',10,4),y('c',10,4),y('d',10,6),y('e',11,4),y('f',12,2)]
  eq(pareto(list.toReversed()).map(t=>t.hash[0]),['a','b','c','f'])
  const s=seat()
  for(const t of list)include(s,t,diff,old)
  eq(s.wins.length,6)
  eq(s.frontier.length,4)
  include(s,y('0',8,1),diff,fresh)
  eq(s.frontier,[y('0').hash])
  eq(s.wins.length,7)
})
test('task list prioritizes unresolved seats, then distinguishes revisit from expansion',()=>{
  const a=seat(),b=seat(1),c=seat(2)
  include(a,y('a'),diff,old)
  a.stopped=true
  a.attempts=[{arm:'stride'},{arm:'wing'}]
  b.attempts=menu.map(arm=>({arm}))
  c.attempts=[{arm:'convoy'}]
  const [x,z,w]=pending([a,b,c])
  eq([x.k,x.type,x.status,x.remaining],[1,'rescue','expand',[]])
  eq([z.k,z.type,z.status,z.remaining.includes('convoy')],[2,'rescue','scheduled',false])
  eq([w.k,w.type,w.status,w.afterR5],[0,'polish','revisit',true])
  eq(w.remaining,menu.filter(t=>!['stride','wing'].includes(t)))
  assert.ok(w.remaining.includes('focus'),'historical focus is a distinct controller')
})
test('a departure on turn five does not preserve all of turn five',()=>{
  const a=seat()
  include(a,y('a'),{...diff,round:5},old)
  eq(pending([a])[0].afterR5,false)
  include(a,y('b',11,5),diff,fresh)
  eq(pending([a])[0].afterR5,true)
})

if(existsSync(join(root,'plan.json')))test('published SEARCH journal reconstructs with aliases, fronts and current task queue',()=>{
  const {seats,pending:tasks,summary:s,through,key}=read()
  assert.match(key,/^[a-f0-9]{64}$/)
  eq([s.seats,s.maps,s.history,seats.length,tasks.length],[258,182,31,258,258])
  eq([s.solved+s.unsolved,s.added+s.history,s.added+s.overlap],[258,s.solved,s.sweep])
  assert.ok(s.unique>=57&&through>=s.played)
  eq(s.played,seats.flatMap(t=>t.attempts).length)
  eq(tasks,pending(seats))
  for(const item of seats){
    eq(new Set(item.wins.map(t=>t.hash)).size,item.wins.length)
    eq(pareto(item.wins).map(t=>t.hash),item.frontier)
    eq(new Set(item.attempts.map(t=>t.arm)).size,item.attempts.length)
    for(const a of item.attempts.filter(t=>t.y.win))
      assert.ok(item.wins.some(t=>t.hash===a.y.hash&&t.sources.some(q=>q.step===a.step)))
  }
})
