import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {dominated} from '../scripts/mistvale-evolution-inlet-splice-game.mjs'
import {choose,schedule,cap,training,result} from '../scripts/mistvale-evolution-inlet-splice-plan.mjs'
import {vector,fit,rank} from '../scripts/mistvale-evolution-inlet-splice-rank.mjs'
import {charge} from '../scripts/mistvale-evolution-inlet-splice-data.mjs'
import {charge as pruned} from '../scripts/mistvale-evolution-inlet-splice-cut.mjs'

const eq=assert.deepEqual
const b={win:true,rounds:10,losses:6,actions:100},lost={...b,win:false}
const win={...b,rounds:8,losses:3}
const attack=target=>({kind:'attack',id:4,target,attack:0})
const option=(offset,round,k='trade',from=3,to=5)=>({
  edit:{offset,round,shot:offset-1,k,prior:attack(from),action:attack(to)},x:Array(33).fill(0)
})
const model={dry:0,learnedFirst:false,weights:fit([])}
const job={plan:[],skip:[],link:'original',b}
const first=option(20,3),last=option(85,10)

test('a tie in both monotone counters closes a win, but either remaining gain stays possible',()=>{
  for(const [r,l,cut] of [[10,6,true],[10,5,false],[9,6,false],[11,0,true],[1,7,true]]){
    eq(dominated(b,r,l),cut)
    eq(dominated(lost,r,l),false)
  }
  eq([cap(model,b),cap(model,lost),cap({...model,dry:2},lost)],[200,300,400])
})
test('cached branches charge a single parent pass and only paid suffixes can win',()=>{
  const trials=[{...option(35,5),y:lost},{...option(65,7),y:win}]
  const partial=charge(b,trials,[0,1],199,true)
  eq([partial.orders,partial.partial,partial.hit],[199,1,0])
  const exact=charge(b,trials,[0,1],200,true)
  eq([exact.orders,exact.tried,exact.hit,exact.first,exact.rounds,exact.losses],[200,2,1,0,2,3])
  eq(charge(b,trials,[1,0],200,true).orders,135)
  eq(charge(b,trials,[1,0],200,false).orders,100)
  assert.throws(()=>charge(b,trials,[0,0],200,true))
})
test('a proven cutoff pays only through its proof and does not read a child terminal',()=>{
  const trials=[{...first,link:'a',get y(){throw Error('unpaid result')}},{...last,link:'b',y:win}]
  const bounds=[{link:'a',offset:20,count:4,cut:{round:9,losses:7,count:4}},
    {link:'b',offset:85,count:15,cut:null}]
  const a=pruned(b,trials,[0,1],bounds,119)
  eq([a.cut,a.tried,a.orders,a.hit,a.first],[1,2,119,1,0])
  eq(pruned(b,trials,[0,1],bounds,103).cut,0)
  bounds[0].cut.losses=6
  assert.throws(()=>pruned(b,trials,[0,1],bounds))
})
test('joining, leaving, and retaining focus compare actual new and original targets separately',()=>{
  const previous=first.edit
  const focus=(from,to)=>vector(b,option(23,3,'trade',from,to),previous).slice(26,32)
  eq(focus(3,5),[1,1,1,0,1,3/8])
  eq(focus(5,3),[1,1,0,1,0,3/8])
  eq(focus(5,5),[1,1,0,0,1,3/8])
  eq(vector(b,first).slice(26,32),[0,0,0,0,0,0])
  assert.throws(()=>vector(b,option(100,10)))
})
test('rank and scheduling depend only on pre-branch information',()=>{
  const menu=[first,last],guarded=menu.map(o=>({...o,
    get y(){throw Error('outcome')},get better(){throw Error('label')},get cost(){throw Error('cost')}}))
  eq(rank(model.weights,b,guarded),rank(model.weights,b,menu))
  eq(schedule(model,job,guarded),schedule(model,job,menu))
  eq(schedule(model,job,menu).map(t=>t.edit.offset),[20,85])
})
test('skip only the tested style at an offset, widening across phases before nearby trials',()=>{
  const options=[first,option(20,3,'protect'),option(23,4),option(77,8)]
  const picked=schedule({...model,dry:2},{...job,skip:['20/trade']},options)
  eq(picked.map(t=>[t.edit.offset,t.edit.k]),[[20,'protect'],[77,'trade'],[23,'trade']])
  assert.throws(()=>schedule(model,{...job,skip:['99/trade']},options))
})
test('a failed first edit becomes a parent only after exhausting the original menu',()=>{
  const prior=attack(3),a=attack(5),picks={trade:0,protect:0}
  const trace=[[1,1,prior],[0,1,{kind:'move'}],[0,1,prior],[0,2,prior]]
  const t={ordinal:0,k:'trade',offset:3,a,y:lost,link:'failed'}
  const r={seat:0,b:lost,baseline:'base',trials:[t],events:[{round:2,prior,picks}]}
  const source={rows:[r],ref:{one:{data:{trace}}}},climb={seat:0,b:lost}
  const second=choose(source,climb)
  eq([second.mode,second.link,second.plan[0].shot,second.plan[0].action],['second','failed',1,a])
  eq(result(second,[]).changed,false)
  r.events.push({picks})
  const open=choose(source,climb)
  eq([open.mode,open.link,open.skip],['rescue','base',['3/trade']])
})
test('an extended parent omits actions already tried on that exact trajectory',()=>{
  const end={plan:[first.edit],y:win,link:'winner'}
  const r={seat:0,b,events:[],trials:[]},step={choices:2,trials:[last],accepted:null}
  const climb={seat:0,b,start:{},end,steps:[step]}
  eq(choose({rows:[r]},climb),{mode:'extend',seat:0,b:win,link:'winner',plan:end.plan,skip:['85/trade']})
  step.choices=1
  eq(choose({rows:[r]},climb),null)
})
test('only a strict improvement advances the parent and appends an edit',()=>{
  const pick=first,entry=y=>({pick,y,link:'child'})
  for(const y of [b,lost,{...win,losses:7},{...win,rounds:11}]){
    eq(result(job,[entry(y)]),{changed:false,link:job.link,y:b,plan:[]})
  }
  eq(result({...job,b:lost},[entry(b)]),{changed:true,link:'child',y:b,plan:[first.edit]})
})
test('partial or cut branches cannot train cost, rescue, or win quality',()=>{
  const pick={v:vector(b,first)},complete=[{pick,y:lost},{pick,y:win}]
  const rows=training(job,[...complete,{reason:'budget'},{reason:'dominated'}],3)
  eq(rows,training(job,complete,3))
  eq(rows.map(t=>[t.win,t.hit,t.w,t.saved]),[[true,0,.5,0],[true,1,.5,.35]])
  const saved=training({...job,b:lost},[{pick,y:b}],3)
  eq([saved[0].hit,saved[0].saved],[1,0])
  eq(fit(rows).rescue,null)
  eq(fit([...rows,...saved]).refine,fit(rows).refine)
  eq(fit([...rows,...saved]).rescue,fit(saved).rescue)
})
test('the lab validates complete six-map blocks before any job can start',async()=>{
  // Redirect only the lab's archive dependency for this import. No archive,
  // model engine, process lock or worker is needed for these checks.
  const url=new URL('../scripts/mistvale-evolution-inlet-splice-lab.mjs?fixture',import.meta.url)
  const fixture='export const home="test",digest=()=>0,get=()=>({split:"search",limit:12}),save=()=>{throw Error("batch accepted")}'
  const hook=registerHooks({resolve(name,ctx,next){
    if(ctx.parentURL===url.href&&name==='./mistvale-evolution-inlet-purse-data.mjs')
      return {url:'data:text/javascript,'+encodeURIComponent(fixture),shortCircuit:true}
    return next(name,ctx)
  }})
  try{
    const {run}=await import(url.href)
    await assert.rejects(run('verify',5),{code:'ERR_ASSERTION'})
    await assert.rejects(run('verify',18),{code:'ERR_ASSERTION'})
    await assert.rejects(run('verify',6),/batch accepted/)
  }finally{hook.deregister()}
})
