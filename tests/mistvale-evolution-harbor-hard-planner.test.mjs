import test from 'node:test'
import assert from 'node:assert/strict'
import {schedule} from '../scripts/mistvale-evolution-harbor-hard-policy.mjs'
import {deploy,procurement,distribute} from '../scripts/mistvale-evolution-harbor-hard-pounce.mjs'
import {inspect,combine} from '../scripts/mistvale-evolution-harbor-hard-games.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

test('a short duel is scheduled no later than the old last own turn',()=>{
 for(const t of [8,9,10])for(let j=1;j<=5;j++){
    const q=deploy(1,2,t,j)
    assert.ok(q.start<q.launch&&q.launch<=t)
    assert.equal(q.launch,q.start+q.hold)
 }
 assert.ok(deploy(1,2,8,1).launch<schedule({town:1},2,1).launch)
})
test('a budgeted trade can reserve a future upgrade, never use an unavailable order',()=>{
 const q={buyMore:true}
 const view={eco:{sites:[{side:0,type:'sanctum',level:2}]}}
 const m={townBlocked:()=>false,ecoStock:()=>({wood:4,crystal:3}),buildingGate:()=>({capital:1}),
    capitalLevel:()=>1,v11Orders:{build:()=>undefined},
    economy:{rankOf:()=>({cost:{wood:6,crystal:3}}),quote:()=>true}}
 assert.deepEqual(procurement(m,view,q),{kind:'economy',op:'buy',type:'wood',amount:3})
 m.economy.quote=()=>null
 assert.equal(procurement(m,view,q),undefined)
 m.townBlocked=()=>true
 m.ecoStock=()=>{throw Error('slot unavailable')}
 assert.equal(procurement(m,view,q),undefined)
})
test('the same force can split across three public origins with no double assignment',()=>{
 const M={distance:(a,b)=>Math.abs(a.x-b.x)}
 const q={style:'far',all:true,standoff:13,wall:12}
 const line=Array.from({length:12},(_,i)=>({id:i,x:1,mp:5,hp:30}))
 const c={chief:{x:0},ranked:[1,2,3].map(side=>({side,goal:{x:24+side}})),line,
    range:new Map(line.map(u=>[u,{mp:5,reach:3,hp:30}]))}
 line[4].acted=true
 const fixed=new Map(),used=new Set([3])
 const t=distribute(M,c,q,fixed,used,true)
 assert.equal(t.length,10)
 assert.equal(new Set(t.map(r=>r.to.side)).size,3)
 assert.equal(new Set(t.map(r=>r.u.id)).size,10)
 assert.ok(!fixed.has(3)&&!fixed.has(4))
 const prev=[...fixed]
 distribute(M,c,q,fixed,used,false)
 assert.deepEqual([...fixed],prev)
})
test('the first real divergence can be later than the first recorded order',()=>{
 const t={seat:1,terrain:'map'}
 const a={kind:'move',id:3,x:1,y:1,z:0}
 const b={...a,x:2},end={kind:'end'}
 const old={combat:4,trace:[[0,1,end],[1,1,end],[0,2,end],[1,2,a],[1,2,end]]}
 const trace=structuredClone(old.trace)
 trace[4][2]=b
 const log=[a,b].map(action=>({round:2,stage:'harbor-hard',action}))
 const data={trace,hash:traceHash(trace),combat:4,terrain:'map',events:log.map((e,i)=>({...e,offset:i+3})),
    result:{commands:[2,3],rounds:2,winner:1,losses:[0,0]}}
 const q={start:2,span:1}
 const game={data,log}
 assert.deepEqual(inspect(t,old,game,q).first,{offset:4,round:2,before:end,after:b})
 old.trace[1][2]=a
 assert.throws(()=>inspect(t,old,game,q))
 old.trace[1][2]=end
 old.combat++
 assert.throws(()=>inspect(t,old,game,q))
})
test('previously solved seats cannot be tried again or assigned a shifted base',()=>{
 const seat={i:1,index:35,seat:0,terrain:'a',players:2,results:{base:{win:false}},trials:{},wins:[]}
 const r={win:true,hash:'abc'}
 const trial={...seat,results:{...seat.results,x:r},trials:{x:{link:'ok'}},wins:[{arm:'x',score:r,witnessed:{link:'ok'}}]}
 const added=combine([seat],[trial],'x')
 assert.deepEqual(added,[trial])
 assert.throws(()=>combine(added,[trial],'y'))
 assert.throws(()=>combine([seat],[{...trial,terrain:'new'}],'x'))
})
