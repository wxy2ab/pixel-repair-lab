import {test} from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {existsSync} from 'node:fs'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {meter,scene} from '../scripts/mistvale-evolution-inlet-shoal-meter.mjs'
import {search,improves} from '../scripts/mistvale-evolution-inlet-shoal-policy.mjs'
import {full,deadline,playback,totals} from '../scripts/mistvale-evolution-inlet-shoal-learn.mjs'
import {choose,label,lesson,pairs} from '../scripts/mistvale-evolution-inlet-shoal-rank.mjs'
import {pick,purse} from '../scripts/mistvale-evolution-inlet-shoal-player.mjs'
import {parameters,root as release} from '../scripts/mistvale-evolution-inlet-shoal-release.mjs'
import {models,merge,root as study,common} from '../scripts/mistvale-evolution-inlet-shoal-study.mjs'
import {predict,decide} from '../scripts/mistvale-evolution-inlet-shoal-value.mjs'
import {read} from '../scripts/mistvale-evolution-inlet-shoal-board.mjs'
import {root as series} from '../scripts/mistvale-evolution-inlet-shoal-series.mjs'
import {setup} from '../scripts/mistvale-evolution-inlet-shoal-match.mjs'
const eq=assert.deepEqual
const b={win:true,losses:3,rounds:8,actions:100,timeout:false}
const hit={...b,losses:2,actions:80}
const miss={...hit,win:false,actions:120}
const queue=['a','b'].map(k=>({k,cost:1,p:.1}))
test('Only own orders form a checkpoint, with cumulative physical cost',()=>{
  const f=meter()
  eq(f(1,1,null),undefined)
  f(2,1,{kind:'move',id:7,x:3,y:4})
  f(3,1,{kind:'move',id:1,x:5,y:4})
  f(28,6,{kind:'attack',id:4,target:2})
  f(29,6,{kind:'attack',id:1,target:2})
  const p=f(30,6,{kind:'end'})
  eq([p.age,p.spent,p.round,p.x.length,p.x.slice(0,4),p.x.slice(-4)],[2,30,6,40,[5,2,2,1],[3,2,2,2]])
  eq(f(45,9,{kind:'end'}).x.slice(18,22),[1,0,0,0])
})
test('Charge through the last paid order and do not inspect the suffix after a deadline',()=>{
  const t={paths:{a:[{round:9,spent:40}],b:[]},results:{get a(){assert.fail('unpaid result')},b:hit}}
  const r=search(null,{},b,[],deadline,playback(t),queue)
  eq([r.log.map(q=>q.reason),r.spent,r.hit],[['late','hit'],120,'b'])
  assert.throws(()=>search(null,{},b,[],deadline,(k,n,stop)=>{
    stop({spent:40,round:9});return {paid:40,y:{...hit,actions:40}}
  },queue),/Leaked/)
  assert.throws(()=>search(null,{},b,[],full,()=>({paid:65,y:hit}),queue),/Unpaid/)
  assert.throws(()=>search(null,{},b,[],full,()=>({paid:25}),queue),/Aborted/)
  assert.throws(()=>search(null,{},b,[],full,()=>({paid:201}),queue),/Bad charge/)
  assert.throws(()=>search(null,{},b,[],full,null,[queue[0],queue[0]]),/Repeated/)
})
test('An ordered pair only gains the second success when it fits and preserves both quality constraints',()=>{
  eq(pairs(['a','b']),[['a','b'],['b','a']])
  eq(label(b,miss,hit),1)
  eq(label(b,{...miss,actions:121},hit),0)
  eq(label(b,hit,{...miss,actions:10000}),1)
  for(const y of [b,miss,{...hit,rounds:9},{...hit,rounds:7,losses:4}])eq(improves(b,y),false)
  eq(improves(miss,{...b,rounds:78}),true)
  const play=(a)=>search(null,{},b,[],full,playback({results:{a,b:hit},paths:{a:[],b:[]}}),queue)
  eq(play(miss).hit,'b')
  eq(play({...miss,actions:121}).log[1],{k:'b',paid:79,reason:'cap'})
  eq(lesson({results:{base:b,a:miss}},'a',null),{from:'a',to:'base'})
  eq(lesson({results:{base:miss,a:hit}},'base','a'),{from:'base',to:'a'})
})
test('Frozen inference reproduces all three ablations, calculated only with the current public view',()=>{
  const nets=models(),w=parameters(),rows=get(study,'test')
  const fields=Array.from({length:6},(_,j)=>read(205+j)).flat()
  eq([digest(rows),digest(w)],[get(study,'summary').test,get(release,'stamp').weights])
  const rs=merge(rows,fields)
  assert.throws(()=>merge(rows,fields.slice().reverse()))
  for(const t of rs){
    eq([pick(w,t.c),purse(w,t.c)],[t.routes.frozen,t.routes.purse])
    for(const [k,{model,rule}] of Object.entries(nets)){
      const p=predict(model,t.c,t.x)
      eq([decide(p,common),decide(p,rule)],[t.routes[k],t.routes[k+'Tuned']])
    }
  }
  eq(totals(rows),get(study,'summary').stats.all)
  const {x,c}=rs[0]
  assert.throws(()=>predict(nets.matrix.model,c,{...x,army_hp:NaN}),/Missing/)
  eq(predict(nets.map.model,c,x),predict(nets.map.model,c,{...x,matrix_attack:1e6,enemy_n:77}))
  eq(predict(nets.rules.model,c,{}),predict(nets.rules.model,c,x))
  eq(decide(predict(nets.matrix.model,c,null),common),'base')
})
test('Prospective map assignments ignore terrain identifiers, all seeds and all other factions',()=>{
  const {config,key}=setup()
  eq(key,'03b5c630af4103330eeb9f384296d6e6ec2f93d654ec0e5952e6ca96b8d26799')
  eq([config.maps.length,config.routes.flat().length],[360,1080])
  for(const [j,map] of config.maps.entries())for(const s of map.seats){
    const c=scene({...map.config,get seed(){assert.fail()},races:{[s]:map.config.races[s]}},s)
    eq([pick(config.weights,c),purse(config.weights,c)],[config.routes[j][s].shoal,config.routes[j][s].purse])
  }
})
test('The learner stays two blocks behind, neither consulting the pending batch nor promoting after one batch',()=>{
  const past=[]
  for(let b=1;b<=30&&existsSync(join(series,'ticket-'+b+'.json'));b++){
    const t=get(series,'ticket-'+b),d=join(series,'block-'+b)
    eq([t.b,t.n,t.decision,t.model],[b,2484+108*Math.max(0,b-2),digest(choose(past)),digest(get(d,'weights'))])
    eq(choose(past).ready,b>=5)
    if(b>=2&&existsSync(join(series,'closed-'+(b-1)+'.json'))){
      const rows=get(join(series,'block-'+(b-1)),'rows')
      eq(digest(rows),get(series,'closed-'+(b-1)).rows)
      past.push(rows)
    }
  }
  assert.ok(past.length>=3)
})
