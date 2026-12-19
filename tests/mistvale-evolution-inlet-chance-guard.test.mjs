import test from 'node:test'
import assert from 'node:assert/strict'
import {decide,action} from '../scripts/mistvale-evolution-inlet-watchtower-policy.mjs'
import {hold,select,student} from '../scripts/mistvale-evolution-inlet-chance-guard.mjs'
import {tally} from '../scripts/mistvale-evolution-inlet-chance-series.mjs'

const eq=assert.deepEqual
const c={sides:2,victory:'leaders',mode:'city',fog:'off'}
const first={kind:'attack',id:1,target:2,attack:0}
const later={kind:'attack',id:4,target:5,attack:0}
const end={kind:'end'}
function board(round=8,config=c){
  const units=[1,2,3,4,5].map((id,x)=>({id,x,y:0,hp:25,side:+![1,4].includes(id),
    type:id===2?'leader':'line'}))
  return {config,units,side:0,phase:'playing',round}
}
// Either shooter can trade a small hit on its original target for a much
// larger hit on unit 3. Only the first command abandons a commander strike.
const M={
  v4Visible:v=>v,mapOf:()=>({w:5,h:1,tiles:['.....']}),distance:(a,b)=>Math.abs(a.x-b.x),
  stats:()=>({reach:4,attacks:[{reach:4}]}),sight:()=>true,formation:()=>'bow',
  forecast:()=>null,preview:()=>({}),exchangeOdds:(_,t)=>({
    dealt:t.id===3?21:4,taken:0,loss:0,kill:0,revive:0,enemyRevive:0})
}
const event=(a=first,offset=7,v=board())=>({...decide(M,v,a),offset})
const model=(width,index=0,margin=.16)=>({weights:Array.from({length:width},(_,j)=>+(j===index)),margin})
function play(m,protect,queues){
  const plans=[],log=[]
  function base(v){
    const q=queues[plans.length].slice()
    plans.push(v)
    return {next:()=>q.shift()}
  }
  return {start:student(m,protect)(M,{notify:e=>log.push(e)},base),plans,log}
}
test('only a low-risk commander strike in an unrestricted leaders game can be held',()=>{
  const e=event(),a=e.options[e.index],b=e.options[e.picks.trade]
  eq(hold(c,e,'trade'),true)
  eq(hold({...c,townLimits:{actions:1}},e,'trade'),false)
  eq(hold({...c,victory:'towns'},e,'trade'),false)
  eq(hold(c,event(later),'trade'),false)
  b.commander=1
  eq(hold(c,e,'trade'),false)
  b.commander=0
  a.loss=.5
  eq(hold(c,e,'trade'),false)
  a.loss=.49999
  eq(hold(c,e,'trade'),true)
})
test('the guard inspects the chosen option, including a weapon change on the same commander',()=>{
  const e=event()
  e.picks.protect=e.options.push({...e.options[e.index],attack:1})-1
  eq(hold(c,e,'protect'),false)
  eq(hold(c,e,'trade'),true)
  eq(select(model(49,8),c,[e],true),{offset:7,k:'protect'})
})
test('holding a shot preserves the native queue and consumes the single intervention across turns',()=>{
  for(const width of [49,289]){
    const m=model(width),v=board(),events=[event(),event(later,8)]
    eq(select(m,c,events,true),null)
    eq(select(m,c,events.slice(1),true),{offset:8,k:'trade'})
    const {start,plans,log}=play(m,true,[[first,later,end],[later,end]])
    const driver=start(v)
    assert.equal(driver.next(),first)
    assert.equal(driver.next({...v}),later)
    assert.equal(driver.next(),end)
    eq(plans.length,1)
    assert.equal(start(board(9)).next(),later)
    eq([plans.length,log],[2,[]])
  }
})
test('unprotected and limited-town decisions match the recorded pick and replan exactly once',()=>{
  for(const width of [49,289])for(const protect of [false,true]){
    const config=protect?{...c,townLimits:{actions:1}}:c
    const v=board(8,config),e=event(first,7,v),m=model(width)
    const pick=select(m,config,[e,event(later,8,v)],protect)
    eq(pick,{offset:7,k:'trade'})
    const {start,plans,log}=play(m,protect,[[first,end],[later,end]])
    const driver=start(v),strike=driver.next()
    eq(strike,action(e,pick.k))
    eq(log.map(t=>[t.why,t.action]),[[pick.k,strike]])
    const next=board(8,config)
    next.units[2].hp=4
    assert.equal(driver.next(next),later)
    assert.equal(driver.next(),end)
    assert.equal(plans[1],next)
    eq([plans.length,log.length],[2,1])
  }
})
test('a proposal at the margin leaves later choices open, including the timing interaction',()=>{
  // Feature 7 is round/30. The later timing feature is round/50 times
  // the indicator that both attack styles choose the same alternative.
  for(const m of [model(49,7,8/30),model(289,49+7*24,8/50)]){
    const v=board(8),next=board(9),a=event(first,3,v),b=event(later,11,next)
    eq(select(m,c,[a,b],true),{offset:11,k:'trade'})
    const {start,log}=play(m,true,[[first],[later]])
    assert.equal(start(v).next(),first)
    eq(start(next).next(),action(b,'trade'))
    eq(log.map(t=>t.round),[9])
  }
})
test('a malformed model cannot silently select a different feature head',()=>{
  const m=model(48)
  assert.throws(()=>select(m,c,[event()],false),/shape/)
  assert.throws(()=>play(m,true,[[first]]).start(board()).next(),/shape/)
})

const names=['timing','retained','protected','original','paired','rolling','guarded']
function row(win,changes={},extra=[]){
  const b={win,hash:'base'},r={b,extra}
  for(const name of names)r[name]={y:name in changes?{win:changes[name],hash:'other'}:b}
  return r
}
test('a veto can prevent a loss or discard a rescue and neither counts as a new game',()=>{
  const s={}
  tally(s,[row(true,{retained:false,rolling:false},[first]),row(false,{retained:true,rolling:true})])
  eq(s.all.created,1)
  for(const name of ['retained','rolling'])eq(s.all[name],{wins:1,saved:1,lost:1,moved:2})
  for(const name of ['protected','guarded'])eq(s.all[name],{wins:1,saved:0,lost:0,moved:0})
})
test('tallies count changed traces without flips, separate map sizes and accumulate shared trials once',()=>{
  const s={}
  tally(s,[row(true,{timing:true}),row(false,{paired:true,original:true},[later])])
  tally(s,[row(false,{timing:false}),row(true,{paired:false}),row(false,{guarded:true},[first,later])])
  eq([s.all.maps,s.all.seats,s.all.base,s.all.created],[2,5,2,3])
  eq(s.all.timing,{wins:2,saved:0,lost:0,moved:2})
  eq(s.players2.paired,{wins:2,saved:1,lost:0,moved:1})
  eq(s.players3.paired,{wins:0,saved:0,lost:1,moved:1})
  eq(s.all.guarded,{wins:3,saved:1,lost:0,moved:1})
  for(const a of Object.values(s))for(const k of names)eq(a[k].wins,a.base+a[k].saved-a[k].lost)
})
