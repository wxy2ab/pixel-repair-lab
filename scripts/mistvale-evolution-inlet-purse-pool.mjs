// Offline search only. One all-default game is charged per map. Each
// subsequent substitution is a distinct paid game, even for an identical trace.
import assert from 'node:assert/strict'
import {routes} from './mistvale-evolution-inlet-purse-policy.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'
const alternatives=routes.slice(1)
const other=(s,a)=>!s.paid.has(a)
const unused=s=>alternatives.filter(a=>other(s,a))
const won=s=>[...s.paid.values()].filter(y=>y.win)
const equal=(a,b)=>a.hash===b.hash
const duplicate=(s,y)=>[...s.paid.values()].some(x=>equal(x,y))
const success=(s,y)=>{
  const wins=won(s)
  if(!y.win||duplicate(s,y))return false
  // Beating a discarded plan or merely tying a frontier point earns no
  // improvement. A trade-off is retained, but does not count as a hit.
  const frontier=wins.filter(w=>!wins.some(v=>improves(w,v)))
  return !wins.length||frontier.some(w=>improves(w,y))
}
const round=x=>Math.round(x*1e6)/1e6
function starter(q,y){
  assert.ok(routes.includes(q.active))
  return {...q,paid:new Map([['base',y]]),extra:[],hit:false}
}
function opening(s,read){
  const menu=s.active==='base'?alternatives:[s.active,...unused(s).filter(a=>a!==s.active)]
  for(const a of menu.slice(0,2))s.paid.set(a,read(s,a))
  s.type=won(s).length?'quality':'rescue'
}
function features(s,a){
  const {rule,race,players,tight,active}=s
  const ys=[...s.paid.values()],base=ys[0],wins=won(s)
  const end=ys.map(y=>y.rounds),loss=ys.map(y=>y.losses)
  const band=(v,d)=>Math.min(4,Math.floor(v/d))
  const progress=ys.map(y=>y.win?'w':y.timeout?'t':'l').join('')
  const baseWon=Number(base.win),limit=Number(tight)
  return ['all','arm/'+a,'players/'+players,'rule/'+rule,'tight/'+limit,'race/'+race,
    'active/'+active,'pattern/'+progress,'fallback/'+baseWon,'wins/'+wins.length,
    'outcomes/'+new Set(ys.map(y=>y.winner)).size,'hashes/'+new Set(ys.map(y=>y.hash)).size,
    'draw/'+ys.filter(y=>y.timeout).length,'time/'+band(Math.min(...end),12),
    'span/'+band(Math.max(...end)-Math.min(...end),7),'slow/'+band(Math.max(...end),15),
    'lost/'+band(Math.min(...loss),12),'cost/'+band(Math.max(...loss),18),
    'diff/'+band(Math.max(...loss)-Math.min(...loss),12),
    'rulePlayers/'+rule+players,'ruleLimit/'+rule+limit,'armRule/'+a+rule,
    'armLimit/'+a+limit,'armRace/'+a+race,'armActive/'+a+active,'armPattern/'+a+progress]
}
export const context=t=>({i:t.i,seat:t.seat,active:t.a.mixed,rule:t.rule,race:t.race,
  players:t.invest.players,tight:t.invest.actions===1})
// Fit marginal gain, including examples conditioned on the fourth game
// failing. Only fully observed earlier panels can supply these labels.
export function fitExtra(history,index){
  const cases={quality:[],rescue:[]}
  for(const t of history){
    assert.ok(t.index<index,'Future batch')
    const s=starter(context(t),t.results.base)
    opening(s,(_,a)=>t.results[a])
    function sample(a,weight){
      const y=t.results[a]
      cases[s.type].push({x:features(s,a),weight,
        target:Number(success(s,y))-.04*Number(duplicate(s,y))})
    }
    for(const a of unused(s)){
      sample(a,1)
      const y=t.results[a]
      if(success(s,y))continue
      s.paid.set(a,y)
      sample(unused(s)[0],.5)
      s.paid.delete(a)
    }
  }
  const models={}
  for(const [type,points] of Object.entries(cases)){
    const weights={},columns=new Map()
    for(const p of points)for(const k of p.x){
      if(!columns.has(k))columns.set(k,[])
      columns.get(k).push(p)
    }
    for(let epoch=0;epoch<16;epoch++)for(const [k,lst] of columns){
      const reg=k==='all'?1:k.startsWith('arm')?50:90,prev=weights[k]??0
      let sum=-prev*reg,mass=reg
      for(const p of lst){sum+=p.target*p.weight;mass+=p.weight}
      const delta=sum/mass
      for(const p of lst)p.target-=delta
      weights[k]=prev+delta
    }
    models[type]=Object.fromEntries(Object.entries(weights).map(([k,v])=>[k,round(v)]))
  }
  return {index,models}
}
const price=(head,s,a)=>round(features(s,a).reduce((n,k)=>n+(head.models[s.type][k]??0),0))
export const strategies={rotate:{learn:false,period:3},balanced:{learn:true,period:3},
  rotateSave:{learn:false,period:6},save:{learn:true,period:6},
  rotateRefine:{learn:false,period:2},refine:{learn:true,period:2}}
// The only access to the current results is by these two paid callbacks.
export function schedule(tasks,head,style,baseline,play){
  const {learn,period}=strategies[style]
  const states=[],calls=[],maps=Map.groupBy(tasks,q=>q.i)
  for(const [i,group] of maps){
    const seats=group.map(t=>t.seat)
    assert.deepEqual([...seats].sort((a,b)=>a-b),Array.from({length:group[0].players},(_,k)=>k))
    const ys=baseline(i,seats)
    assert.equal(ys.length,group.length)
    const fields=y=>[y.hash,y.winner,y.timeout,y.rounds,y.actions]
    for(const [j,q] of group.entries()){
      assert.deepEqual(fields(ys[j]),fields(ys[0]))
      assert.equal(ys[j].win,ys[j].winner===q.seat)
      states.push(starter(q,ys[j]))
    }
    calls.push({i,arm:'base',commands:ys[0].actions})
  }
  function buy(s,a){
    assert.ok(alternatives.includes(a)&&other(s,a))
    const y=play(s.i,s.seat,a)
    calls.push({i:s.i,seat:s.seat,arm:a,commands:y.actions})
    return y
  }
  for(const s of states)opening(s,buy)
  const n=states.length-maps.size
  const checkpoints=[]
  function snapshot(){
    let solved=0,better=0,upgraded=0,repeat=0,rescued=0,quality=0
    for(const s of states){
      const first=s.paid.get(s.active)
      solved+=Number(won(s).length>0)
      better+=Number(first.win&&won(s).some(y=>improves(first,y)))
      upgraded+=Number(s.type==='quality'&&s.hit)
      rescued+=Number(s.type==='rescue'&&s.hit)
      quality+=s.type==='quality'?s.extra.length:0
      repeat+=s.paid.size-new Set([...s.paid.values()].map(y=>y.hash)).size
    }
    return {games:calls.length,commands:calls.reduce((n,c)=>n+c.commands,0),
      solved,better,upgraded,rescued,quality,repeat}
  }
  const core=snapshot(),limit=Math.floor(core.commands*1.2)
  let capped=core
  checkpoints.push(core)
  // Carry all known wins forward. A success ends this batch's retries
  // for this seat. Failed fourth choices can still try the fifth route.
  for(let step=1;step<=n;step++){
    let pending=states.filter(s=>!s.hit&&s.paid.size<routes.length)
    if(!pending.length)pending=states.filter(s=>s.paid.size<routes.length)
    const goal=step%period===0?'quality':'rescue'
    if(pending.some(s=>s.type===goal))pending=pending.filter(s=>s.type===goal)
    const offers=pending.flatMap(s=>unused(s).map(a=>({s,a,bid:learn?price(head,s,a):0})))
    offers.sort((x,y)=>y.bid-x.bid||x.s.extra.length-y.s.extra.length)
    const {s,a,bid}=offers[0],y=buy(s,a)
    s.hit||=success(s,y)
    s.extra.push({a,bid})
    s.paid.set(a,y)
    const now=snapshot()
    // A prefix comparison. A game straddling the command limit cannot
    // supply a label. Never skip expensive games to fit a cheaper one.
    if(now.commands<=limit)capped=now
    if(step===Math.floor(n/2)||step===n)checkpoints.push(now)
  }
  assert.equal(calls.length,tasks.length*3)
  const rows=states.map(s=>({i:s.i,seat:s.seat,arms:[...s.paid.keys()],extra:s.extra,type:s.type,hit:s.hit}))
  return {calls,checkpoints,limit,capped,rows}
}
