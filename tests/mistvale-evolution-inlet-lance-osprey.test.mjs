import test from 'node:test'
import assert from 'node:assert/strict'
import {labels} from '../scripts/mistvale-evolution-inlet-lance-osprey-data.mjs'
import {driver,select,options} from '../scripts/mistvale-evolution-inlet-lance-osprey-live.mjs'
import {fresh,routes,plan,spend,teach,tally,totals} from '../scripts/mistvale-evolution-inlet-lance-osprey-train.mjs'
import {improvement} from '../scripts/mistvale-evolution-inlet-lance-osprey-moves.mjs'
import {proof} from '../scripts/mistvale-evolution-inlet-lance-osprey-trial.mjs'
import {checkpoint} from '../scripts/mistvale-evolution-inlet-lance-osprey-school.mjs'
const eq=assert.deepEqual
const c={n:3,goal:'leaders',round:8,keep:1,mobile:1,count:2,risk:.5,load:1.5,phase:'end'}
const end={kind:'end'},action={kind:'move',id:1,x:2,y:1,z:0}
const pick={kind:'evade',action,before:{load:1},after:{load:0}}
const offer={ctx:c,pick,offset:3,choice:['evade','initiative'],proposed:end,round:8}
const offers={evade:offer,initiative:offer}
const b={hash:'b',win:false,actions:100,rounds:26,losses:13,timeout:false}
const w={hash:'w',win:true,actions:105,rounds:22,losses:10,timeout:false}
test('end-command targets wrap physical seats and stop at the next activation',()=>{
  const run=(a,d)=>labels(4,{id:5,tick:19},new Map([[5,a]]),new Map([[5,d]]))
  eq(run([19,20],22),[1,1,1])
  eq(run([19,23],23),[0,0,1])
  eq(run([],31),[0,0,0])
  assert.throws(()=>run([],18))
  eq([48,71,72,95,96,359].map(checkpoint),[48,48,72,72,96,336])
})
test('the trained risk estimate cannot authorize an equally exposed tile',()=>{
  const a={lost:.6,attack:.8,later:.7,max:.5,load:1}
  const safe={lost:.1,attack:.2,later:.2,max:.05,load:.1}
  assert.ok(improvement(a,safe,.1)>.2)
  eq(improvement(a,{...safe,load:1},.1),-1)
  eq(improvement(a,{...safe,lost:.62},.1),-1)
  eq(improvement(a,{...safe,max:.7},.1),-1)
})
test('opening selection must be synchronous even before next, only stale commands are dropped',()=>{
  const messages=[],routes=[],v={round:8}
  const build=(M,ctx,base,record)=>s=>{
    record({stage:'routing',window:'opening'})
    return {next(){ctx.notify({stage:'original',action:end});return end}}
  }
  const ask=()=>({ctx:c,evade:pick,initiative:pick})
  const start=driver(build,{arm:'initiative'},ask)({}, {notify:e=>messages.push(e.stage)},null,e=>routes.push(e.stage))
  const first=start(v)
  eq(routes,['routing'])
  eq(first.next(),action);eq(first.next(),end)
  eq(messages,['osprey'])
  for(let round=9;round<=11;round++)eq(start({round}).next(),round===11?end:action)
  eq(messages,['osprey','osprey','osprey','original'])
})
test('a spent target disappears or changes between shots. Query the actual second view once',()=>{
  const first={kind:'attack',id:2,target:9},second={kind:'attack',id:4,target:9}
  const result={ctx:c,initiative:{kind:'focus',action:first,pool:[2,4]}}
  const notes=[],v={round:8},live={round:8,hp:13}
  const t=driver(()=>()=>({next:()=>({kind:'skill',id:1})}),{arm:'once'},()=>result,(m,s)=>{
    eq(s,live);return second
  })({}, {notify:e=>notes.push(e.stage)},()=>({next:()=>end}))(v)
  eq([t.next(),t.next(live),t.next(live)],[first,second,end])
  eq(notes,['osprey','osprey-second'])
})
test('only identical one-shot proposals share an episode. No active strategy can query later offers',()=>{
  eq(routes(offers),{evade:'evade',escort:'keep',once:'evade',initiative:'initiative'})
  eq(routes({...offers,evade:{...offer,offset:4}}).once,'once')
  const model=fresh()
  model.player.all={escort:{count:10,sum:10,flips:0}}
  eq(select(model.player,c,offer.choice),'initiative')
  eq(plan(model,offers,b).arm,plan(model,offers,w).arm)
  eq(plan(model,{},b).queue,[])
  assert.throws(()=>driver(null,{arm:'unrecognized'}))
})
test('a truncated result cannot influence either model beyond its paid cost',()=>{
  const fit=y=>{
    const model=fresh(),p=plan(model,offers,b),ys={initiative:w,evade:y}
    const learned=spend(b,ys,p.queue)
    eq(learned.spent,200)
    eq(learned.paid.map(e=>e.complete),[true,false])
    teach(model,{b,p,ys,offers,learned})
    eq(Object.keys(model.player.all),['initiative'])
    return model
  }
  eq(fit({...b,actions:1000}),fit(w))
})
test('an improvement found offline is counted separately from the deployed choice',()=>{
  const p=plan(fresh(),offers,b),ys={initiative:b,evade:w,keep:b}
  const run=spend(b,ys,['evade','initiative'])
  const trials={evade:{before:{lost:true},after:{lost:false}},initiative:{before:{lost:true},after:{lost:true}}}
  const t=totals()
  tally(t,{b,ys,p,offers,trials,learned:run,fixed:run,long:run})
  eq([t.games,t.attainable,t.auto.wins,t.once.saved,t.learned.gains],[2,1,0,1,1])
  eq(options.map(k=>t[k].wins),[1,0,1,0])
})
test('witness pins the original command and prefix as well as the actual intervention',()=>{
  const a={...pick,stage:'command/osprey',offset:3,round:8,arm:'evade',proposed:end,ctx:c}
  const one={orders:[[a]],data:{hash:'w',trace:[[],[],[],[0,8,action]]}}
  const ref={data:{trace:[[],[],[],[0,8,end]]}}
  const check=()=>proof(one,ref,0,'evade',{off:3,y:w,link:'l'},offer)
  eq(check().events,[a]);one.data.trace[0]=['bad'];assert.throws(check)
  one.data.trace[0]=[];a.offset=0;assert.throws(check)
})
