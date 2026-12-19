import assert from 'node:assert/strict'
import test from 'node:test'
import {tender,mandate} from '../scripts/mistvale-evolution-mandate.mjs'
import {timeline,budget} from '../scripts/mistvale-evolution-mandate-data.mjs'
import {sequence,liveFeatures,menuInput,chooseLive} from '../scripts/mistvale-evolution-mandate-policy.mjs'
import {later,split,delta,inputs,chooseRetry} from '../scripts/mistvale-evolution-mandate-learn.mjs'
import {assertVotes} from '../scripts/mistvale-evolution-mandate-play.mjs'
import {initial,fixedRetry,select,advance} from '../scripts/mistvale-evolution-mandate-league.mjs'

const unit={type:'leader',side:0,hp:50}
const plain={kind:'recruit',type:'line',x:0,y:1,z:0},hero={kind:'hireHero',hero:'lily'}
const snapshot={round:5,side:0,phase:'playing',seed:42,units:[unit],fog:true,eco:{},gold:[21,9],bag:{}}
const stats={hp:30,mp:6,cost:15,reach:2,attacks:[{damage:7,strikes:2}]}
const engine={
  v4Visible:t=>t,explored:(_,p)=>p.x===0,recruitCells:()=>[{x:0,y:1,z:0}],recruitTypes:()=>['line'],
  heroOffers:s=>{assert.equal(s.seed,0);return [{id:'lily',type:'mend',cost:{gold:13,wood:1}}]},
  twilightUnit:(_,t)=>t,formation:u=>u.type,mapOf:()=>({rules:{city:true}}),
  economy:{recipes:{tailwind:{cost:{wood:2}}},prices:()=>({sell:2})},ecoStock:()=>({wood:2}),
  stats:()=>stats,baseRank:t=>({...stats,heal:t.type==='mend'?4:0}),townLimits:()=>({})
}
test('Both orders must be currently affordable and available at a visible cell',()=>{
  assert.equal(tender(engine,{...snapshot,round:2},plain),null)
  assert.equal(tender({...engine,explored:()=>false},snapshot,plain),null)
  assert.equal(tender({...engine,heroOffers:()=>[{reason:'locked'}]},snapshot,plain),null)
  assert.equal(tender(engine,{...snapshot,gold:[12,40]},hero),null)
  const forward=tender(engine,snapshot,plain),back=tender(engine,snapshot,hero)
  assert.deepEqual(forward.after.action,hero)
  assert.deepEqual(back.after.action,plain)
  assert.equal(snapshot.seed,42)
  assert.deepEqual(forward.before.funds.slice(0,5),[15,15,6,1,2])
  assert.deepEqual(forward.after.funds.slice(0,5),[15,13,8,0,1])
  const extra={get type(){throw Error('unseen')},hp:10,side:1,x:12}
  assert.deepEqual(forward.x,tender(engine,{...snapshot,units:[unit,extra],gold:[21,900]},plain).x)
})
test('A purchase starts a new planner at the actual next balance, decline keeps the pending queue',()=>{
  for(const accept of [true,false]){
    let calls=0,choices=0
    const events=[]
    const order=mandate(engine,{notify:e=>events.push(e),fallback:v=>{
      calls++
      const gold=v.gold[0]
      let first=gold===21
      return {next(){if(first){first=false;return plain}return {kind:'end',gold}}}
    }},x=>{assert.equal(x.length,69);choices++;return accept})(snapshot)
    assert.deepEqual(order.next(snapshot),accept?hero:plain)
    assert.deepEqual(order.next({...snapshot,gold:[8,9]}),{kind:'end',gold:accept?8:21})
    assert.deepEqual([calls,choices,events.length],[accept?2:1,1,+accept])
  }
})
const array=n=>Array(n).fill(0)
const ev=(a,n)=>({arms:a,x:array(n)})
const a=ev([1,2],64),b=ev([3],55),c=ev([4],69)
const tree=(n,v)=>({n,mean:[v,0,0],trees:[[v,0,0]]})
const gate={margin:0,risk:0,models:{1:tree(67,.55),2:tree(67,.6),3:tree(58,.49),4:tree(72,.99)}}
const loss={win:false,timeout:false,actions:35,rounds:15,losses:2},win={...loss,win:true}
const row={key:'a',games:[loss,loss,win,loss,win],later:8,events:[b,a,c].map((t,i)=>({...t,offset:i+1}))}

test('Equal offsets follow turn entry, ordinary menu, then post-menu substitution',()=>{
  const menu={kind:'edit-army',plans:[{}, {name:'speed',x:{sides:2,turn:5,troops:4,foes:4}}],choice:1,offset:0}
  const bid={...tender(engine,snapshot,plain),action:hero,round:5,offset:0}
  const job={seat:0,trace:[[0,5,plain]],menu,bid,first:{input:a.x,round:5}}
  assert.deepEqual(timeline(job).map(t=>t.arms),[[1,2],[3],[4]])
  assert.throws(()=>timeline({...job,trace:[[1,5,plain]]}))
  assert.throws(()=>timeline({...job,trace:[[0,5,hero]]}))
  assert.equal(menuInput(menu.kind,menu.plans,1).length,55)
  const trace=[...job.trace,[0,5,hero],[1,5,hero],[0,7,plain],[0,8,hero]]
  assert.deepEqual(budget(trace,0,bid).counts,[2,1])
})
test('One live commitment, no access to any later opportunity or its outcome',()=>{
  assert.deepEqual(liveFeatures(c,[3,1]).slice(-3),[1,1,0])
  assert.equal(chooseLive(gate,b,[]),0)
  assert.equal(sequence(gate,row.events),2)
  assert.equal(later(row,1,gate),4)
  assert.equal(sequence(gate,[a,{get x(){throw Error('future')}}]),2)
  assert.equal(sequence(gate,[c,a]),4)
  const votes=[{event:b,arm:0},{event:a,arm:2}]
  assert.doesNotThrow(()=>assertVotes(row,votes))
  assert.throws(()=>assertVotes(row,[{event:b,arm:0}]))
  assert.throws(()=>assertVotes(row,[{event:a,arm:1}]))
})
test('One retry is billed on every actionable loss, missing deferrals are suppressed',()=>{
  assert.equal(fixedRetry(row),1)
  assert.equal(chooseRetry(row,gate.models),4)
  const one={...row,later:null,events:[row.events[1]]}
  assert.equal(chooseRetry(one,gate.models),1)
  assert.equal(chooseRetry({...row,games:[win]},gate.models),0)
  const x=inputs(row,0)
  assert.deepEqual(x,inputs({...row,games:[loss,win,loss,win,loss]},0))
  assert.deepEqual(delta(win,loss),[.985,1,0])
  assert.deepEqual(delta({...loss,timeout:true},loss),[.485,0,0])
  assert.throws(()=>split([{index:1,key:'A'},{index:2,key:'A'}],2))
})
test('A search gain can survive a rejected live proposal with the same attempt budget',()=>{
  const first=initial({models:[tree(64,.7),tree(64,.1)],margin:0,caution:0})
  const r={...row,games:[loss,win,loss,loss,loss]}
  const other={...row,games:[loss,loss,loss,loss,win]}
  const both={...row,games:[loss,win,loss,loss,win]}
  const trial={gate,search:gate.models}
  const {result}=select(first,trial,[r,other,both,other])
  assert.equal(result.search,true)
  assert.equal(result.live,false)
  assert.equal(result.current.live,2)
  assert.equal(result.current.solved,3)
  assert.equal(result.a.cost,result.b.cost)
  assert.deepEqual(advance({live:1,search:1},result),{live:2,search:0})
})
