import assert from 'node:assert/strict'
import test from 'node:test'
import {opportunity,player,driver,scores,width} from '../scripts/mistvale-evolution-inlet-rung-policy.mjs'
import {fit,proposal,label,advance,outcomes} from '../scripts/mistvale-evolution-inlet-rung-learn.mjs'
import {check} from '../scripts/mistvale-evolution-inlet-rung-play.mjs'
import {guarded,size,vector} from '../scripts/mistvale-evolution-inlet-rung-stop-policy.mjs'
import {fit as fitStop,evaluate,summary} from '../scripts/mistvale-evolution-inlet-rung-stop-learn.mjs'
const eq=assert.deepEqual
const c={sides:3,victory:'leaders',mode:'city',fog:'off'}
const a={kind:'attack',id:1,target:2,attack:0},changed={...a,target:3}
const units=[
  {side:0,hp:18,id:1,type:'foot',x:1,y:0},{side:1,hp:24,id:2,type:'foot',x:2,y:0},
  {side:2,hp:9,id:3,type:'bow',x:0,y:0},{side:0,hp:22,id:4,type:'mend',x:3,y:0}]
const board=(round=8)=>({round,config:c,phase:'playing',side:0,units})
const M={mapOf:()=>({w:4,h:1,tiles:['....']}),v4Visible:s=>s,
  distance:(a,b)=>Math.abs(a.x-b.x),sight:()=>true,stats:t=>({reach:2,attacks:[{reach:2}],heal:t.type==='mend'?3:0}),
  formation:t=>t.type==='foot'?'line':t.type,preview:()=>({}),forecast:()=>({}),
  terrainInfo:(_s,x)=>({defense:x===2?50:25}),exchangeOdds:(u,t)=>({
    dealt:t.id===3?9:2,taken:0,kill:+(t.id===3),loss:0,revive:0,enemyRevive:0})}
const first={live:[.1,...Array(32).fill(0)],margin:.04}
const clean=fit(first,[],{bad:0,dry:0}),q=()=>opportunity(M,board(),a,null,1)
const p=(_M,ctx)=>()=>({next(){ctx.notify({stage:'old',action:a});return a}})
const fallback=()=>({next:()=>a})
test('two distinct continuations can follow the initial edit, then stop and replan',()=>{
  const logs=[],start=player(p,clean.model)(M,{notify:t=>logs.push(t)},fallback)
  for(let i=0;i<4;i++)eq(start(board(3+i)).next(),i===3?a:changed)
  eq(logs.map(t=>t.level),[0,1,2,undefined])
  eq(logs.at(-1).stage,'old')
  const only=driver(p,clean.model,{cap:0})(M,{notify:()=>{}},fallback)(board())
  eq(only.next(),changed)
  eq(only.next(),a)
})
test('after round 21 a dormant primary is bypassed, scheduled exploration cannot change live decisions',()=>{
  const model={...clean.model,live:null,margin2:2},ctx={notify:()=>{}}
  const start=driver(p,model,{cap:1,override:{level:1,position:1,k:'trade'}})(M,ctx,fallback)
  eq(start(board(21)).next(),a)
  eq(start(board(22)).next(),a)
  eq(start(board(23)).next(),changed)
  eq(player(p,model)(M,ctx,fallback)(board(23)).next(),a)
})
test('the continuation includes current protection, terrain and visibility, never a map identifier',()=>{
  const e=q()
  eq(e.options.length,1)
  const [t]=e.options
  eq(t.v.length,width)
  eq(t.v[36],1)
  const v=board()
  v.config={...c,seed:42}
  eq(opportunity(M,v,a,null,1),e)
  const alone={...v,units:v.units.slice(0,-1)}
  eq(opportunity(M,alone,a,null,1).options[0].v[36],0)
  assert.notDeepEqual(opportunity({...M,terrainInfo:()=>({defense:5})},v,a,null,1),e)
  eq(opportunity({...M,v4Visible:s=>({...s,units:s.units.filter(t=>t.id!==3)})},v,a,null,1),null)
})
const b={win:true,rounds:20,losses:9,actions:120},y={...b,losses:8}
test('only causal labels train the live model, even though the teacher receives all branches',()=>{
  const e={...q(),offset:9}
  const [t]=proposal([e],b,clean)
  eq([t.fast,t.live,t.ranked],[true,true,true])
  const batch=[label({...t,y,arm:'x'},b,{i:7,players:3},0,1)]
  const model=fit(first,batch,{bad:0,dry:0})
  const future=label({...t,fast:false,live:false,y:{...y,win:false},arm:'z'},b,{i:7,players:3},0,1)
  const more=fit(first,[...batch,future],{bad:0,dry:0})
  eq(more.model,model.model)
  assert.notDeepEqual(more.refine,model.refine)
  eq([more.n,more.observed],[1,2])
  assert.ok(scores(more.model,t.v).better>0)
  const cautious=fit(first,batch,{bad:2,dry:3})
  assert.ok(cautious.wide&&cautious.model.penalty>model.model.penalty)
})
test('late alternatives can be added without looking ahead for the first decision',()=>{
  const event={...q(),offset:11},late={...q(),offset:33,round:19}
  const next=proposal([event,late],b,{...clean,wide:true})
  eq(next.map(t=>[t.live,t.fast]),[[true,true],[false,false]])
  const losing=proposal([event,late],{...b,win:false},{...clean,wide:true})
  eq(losing.map(t=>t.live),next.map(t=>t.live))
})
test('later win changes use the single-edit game as the parent and keep equal resource caps',()=>{
  const lost={...b,win:false},steps=[{b,trials:[{y,fast:true,ranked:false},{y:{...y,actions:241},ranked:true}]}]
  const {total:r,bad}=advance({dry:2,bad:1},[{b:lost,single:b,end:lost,changes:2,steps}])
  eq([r.gain,r.loss,r.laterLoss,r.found,r.ranked,r.fast,r.second,bad],[0,0,1,1,0,1,1,2])
  eq(outcomes(b,{...b,losses:6,rounds:21}).better,0)
})
test('the second intervention cannot silently alter a preceding command or the battle stream',()=>{
  const data={terrain:'t',combat:4,trace:[[1,3,a],[0,4,a]],repairs:[]}
  const parent={one:{data,orders:[[]]}},t={k:'trade',prior:a,action:changed,offset:1,round:4}
  const item={receipt:{repairs:0},one:{orders:[[{...t,stage:'command/rung',level:1}]],
    data:{...data,trace:[data.trace[0],[0,4,changed]]}}}
  check(parent,item,0,t,1)
  for(const corrupt of [x=>x.one.data.combat++,x=>x.one.data.trace[0]=[1,3,changed],x=>x.one.orders[0][0].level=2]){
    const copy=structuredClone(item)
    corrupt(copy);assert.throws(()=>check(parent,copy,0,t,1))
  }
})
test('stopping keeps the untouched parent and the existing order queue permanently',()=>{
  const stop=fitStop([]),log=[],start=guarded(p,{...clean.model,stop})(M,{notify:t=>log.push(t)},fallback)
  eq(start(board()).next(),a)
  stop.weights[0]=1
  eq(start(board(22)).next(),a)
  eq(log.map(t=>t.stage),['old','old'])
})
test('a partial policy first accepts a target, then stops without resurrecting the old turn',()=>{
  const stop=fitStop([]),logs=[]
  stop.weights[width]=1
  const start=guarded(p,{...clean.model,stop})(M,{notify:t=>logs.push(t)},fallback)
  const turn=start(board())
  eq(turn.next(),changed)
  eq(turn.next(),a)
  eq(start(board(11)).next(),a)
  eq(logs.map(t=>t.stage),['rung','old'])
})
test('credit propagates only through the older policy, never the best suffix in hindsight',()=>{
  const stop=fitStop([]),start={y:b},x=q().options[0].v
  const changes=[{level:0,v:vector(x,0),result:{y:{...b,win:false}}},{level:1,v:vector(x,1),result:{y}}]
  const old=evaluate(start,changes,stop,2)
  eq(old.labels.map(t=>t.target),[-1,1])
  eq(old.final,start)
  stop.weights[width+1]=.5
  const allowLater=evaluate(start,changes,stop,2)
  eq(allowLater.labels.map(t=>[t.now,t.target]),[[-1,.12],[1,1]])
  eq(allowLater.final,start)
  eq(summary([{start,changes,...allowLater}]).credit,1)
  stop.weights[width]=.5
  eq(evaluate(start,changes,stop,2).index,2)
  eq(fitStop(allowLater.labels).weights.length,size)
})
