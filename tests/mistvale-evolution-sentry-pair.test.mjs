import test from 'node:test'
import assert from 'node:assert/strict'
import {combine,value,legalCover} from '../scripts/mistvale-evolution-sentry-policy.mjs'
import {joinRow,optimize,train,measure,advise,prior,potential,score,features}
  from '../scripts/mistvale-evolution-sentry-fit.mjs'
import {stats,validate,selected} from '../scripts/mistvale-evolution-sentry-lab.mjs'
import {traceHash} from '../scripts/mistvale-evolution-rescue.mjs'

const fields={gain:3,cover:1,safer:2,shield:1,changed:1,pressure:8,shift:-.6,attack:0,loss:.1,distance:1,hp:.8}
const end=(win,cost=10,seed=0)=>({hash:seed.toString(16).padStart(64,'0'),actions:cost,
  win,winner:win?0:1,timeout:false,losses:3,rounds:4})
function row(i,win=false){
  const before=end(win),base={i,index:10,seat:0,terrain:String(i),players:2,rule:'leaders',
    base:before,joint:end(true,11,1),solo:end(false,8,2),decision:{round:4,pick:{x:fields}}}
  return joinRow(base,{request:null,key:base.terrain,results:{safer:before,muster:before,march:before,group:before}})
}
test('one enemy choosing between two victims spends only one attack',()=>{
  const both=combine([{risk:10,back:7,front:10},{risk:0,back:0,front:0}])
  assert.equal(both.total,10)
  assert.equal(both.actors,1)
  assert.equal(both.back,7)
  const redirected=combine([{risk:25,back:1,front:25}])
  assert.ok(value(both,both,redirected,0,0).gain<0)
  assert.ok(value(both,both,combine([]),0,1).gain>0)
})
test('post-attack movement rechecks survival, real movement, special cells, new exposures and distance',()=>{
  const guard={id:2,hp:10,side:0,mp:2,x:0,y:0}
  const shooter={id:1,hp:10,side:0,x:2,y:0}
  const foe={id:3,hp:10,side:1,x:0,y:0}
  const s={phase:'playing',side:0,config:{},units:[guard,shooter,foe]}
  const p={x:1,y:0,path:[{x:1,y:0}],cost:1}
  const M={v4Visible:v=>v,formation:()=>'line',moves:()=>[p],mapOf:()=>({tiles:['...']}),
    stats:()=>({reach:2,mp:1}),distance:(a,b)=>Math.abs(a.x-b.x)}
  const plan={guard:{id:2,x:1,y:0},attack:{id:1}}
  assert.ok(legalCover(M,s,plan))
  assert.ok(!legalCover({...M,wildAt:()=>true},s,plan))
  assert.ok(!legalCover(M,{...s,units:[guard,foe]},plan))
  assert.ok(!legalCover(M,{...s,units:[guard,shooter]},plan))
  assert.ok(!legalCover(M,{...s,units:[{...guard,mp:0},shooter,foe]},plan))
  assert.ok(!legalCover(M,{...s,units:[guard,shooter,{...foe,x:3}]},plan))
})
test('the same firing cell does not get a fake second rollout',()=>{
  const r=row(1)
  assert.equal(advise({}, {...fields,changed:0},'solo'),false)
  assert.equal(advise({solo:1,joint:-.2},{...fields,changed:0},'learned'),false)
  assert.equal(advise({solo:.1,joint:.2},fields,'learned'),'joint')
  assert.equal(advise({solo:.01,joint:.02},fields,'careful'),false)
  assert.ok(!('results' in r.request))
  assert.equal(r.request.x,fields)
  assert.equal(features(r.request,'solo',{arm:'joint',result:r.results.joint}).similar,1)
  assert.equal(potential([r]).jointOnly,1)
})
test('charge every command of failed retries and truncate only a final simulation',async()=>{
  const r=row(2),s=r.request
  const model=train([]).expanded
  const order=[]
  const a=await optimize([s],model,'short',19,false,(id,k,left)=>{
    order.push([id,k,left])
    return {actions:9,result:k==='joint'?end(false,9):end(true,9)}
  })
  assert.deepEqual(order,[['2/0','joint',19],['2/0','solo',10]])
  assert.deepEqual([a.retries,a.spent,a.improved],[1,18,1])
  const b=await optimize([s],model,'short',4,false,()=>({actions:4,result:null}))
  assert.equal(b.completed,0)
  await assert.rejects(()=>optimize([s],model,'short',4,false,()=>({actions:2,result:null})))
  await assert.rejects(()=>optimize([s],model,'short',4,false,()=>({actions:4,result:{...end(true,4),timeout:true}})))
})
test('the new slate can only rescue an old loss when it actually buys the branch',async()=>{
  const rows=Array.from({length:14},(_,i)=>row(i))
  const model=train(rows)
  const held=[row(50)]
  const outcome=await score(held,model,prior([]))
  assert.equal(outcome.selected.gained,0)
  assert.equal(outcome.live.learned.gained,1)
  assert.equal(measure(held,model.expanded,'solo').wins,0)
  assert.ok(outcome.scores.filter(t=>t.mode==='classic').every(t=>t.spent===0))
  assert.equal(prior([outcome]).live[0].name,'joint')
  assert.equal(prior([outcome]).rescue[0].name,'short')
  assert.equal(outcome.potential.expanded,1)
})
test('the whole-prefix guard binds both players, shooter, weapon and post-attack guard',()=>{
  const a={kind:'attack',id:1,target:23,attack:0},g={kind:'move',id:2,x:3,y:4,z:0}
  const trace=[[1,2,{kind:'end'}],[0,3,a],[0,3,g]]
  const base={trace,terrain:'map',combat:0}
  const data={...base,hash:traceHash(trace),events:[{offset:2,round:3,action:g,stage:'cover'}],
    result:{commands:[2,1],winner:0,rounds:4,losses:[2,1]}}
  const pick={fire:a,attack:a,guard:g,prior:a}
  const task={base,proof:{row:{seat:0}}},d={offset:1,round:3,pick}
  const game={data,calls:[{round:3,pick,mode:'joint'}],repairs:[]}
  assert.ok(validate(task,d,'joint',game).cover)
  const bad=structuredClone(game)
  bad.data.trace[0][0]=0
  assert.throws(()=>validate(task,d,'joint',bad))
  const malformed=structuredClone(game)
  malformed.data.trace[2][2].x=4
  assert.throws(()=>validate(task,d,'joint',malformed))
  assert.throws(()=>validate(task,d,'solo',game))
})
test('native audit retains solo regressions when the paired plan preserves the result',()=>{
  const prior=end(true),a={index:10,seat:1,players:3,j:3,i:1,key:'k',base:prior,solo:end(false,8,2),
    joint:prior,decision:{pick:{x:fields}},links:{scan:'s',joint:'j',solo:'a'}}
  const rows=[{...a,solo:prior},a]
  assert.equal(selected(rows).length,6)
  assert.equal(stats(rows).vsSolo.gained,1)
  assert.equal(stats(rows).joint.gained,0)
})
