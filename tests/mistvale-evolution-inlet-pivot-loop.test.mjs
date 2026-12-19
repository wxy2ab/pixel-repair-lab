import test from 'node:test'
import assert from 'node:assert/strict'
import {checked,promote,assign,score} from '../scripts/mistvale-evolution-inlet-pivot-stream.mjs'
import {schedule,blend,rank,assess} from '../scripts/mistvale-evolution-inlet-pivot-forks.mjs'
import {draft} from '../scripts/mistvale-evolution-inlet-pivot-policy.mjs'
import {combine} from '../scripts/mistvale-evolution-inlet-contact-index.mjs'
import {digest} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'

function report(){
  const live={},offline={}
  for(const k of ['base','frozen','pairedLate','conditionalLate','paired','conditional'])
    live[k]={wins:10,timeout:0,net:0,noise:0}
  for(const k of ['learned','guild','line','caravan','foundry'])offline[k]={gain:0,improved:0}
  return {live,offline}
}
const recent=n=>Array.from({length:n},report)
const win=(hash,rounds=20,losses=4)=>({hash:digest(hash),winner:0,win:true,timeout:false,rounds,losses,actions:45})
const lose=hash=>({...win(hash),win:false,winner:1})

test('live promotion requires three blocks, positive wins and a strict uncertainty margin',()=>{
  const rs=recent(3),live=rs[0].live
  Object.assign(live.frozen,{wins:17,timeout:1,net:6})
  Object.assign(live.pairedLate,{wins:10,net:5})
  Object.assign(live.conditionalLate,{wins:13,net:5,noise:3})
  rs[1].live.conditionalLate.noise=4
  Object.assign(live.paired,{wins:12,net:4,noise:1})
  Object.assign(live.conditional,{wins:16,net:6,noise:4})
  assert.equal(promote([]).player,'base')
  const early=promote(rs.slice(0,2))
  assert.equal(early.player,'base')
  assert.ok(early.diagnosis.every(v=>v.reason==='collect'))
  const result=promote(rs)
  assert.equal(result.player,'paired')
  assert.deepEqual(Object.fromEntries(result.diagnosis.map(v=>[v.k,v.reason])),
    {frozen:'timeouts',pairedLate:'wins',conditionalLate:'uncertain',paired:'eligible',conditional:'eligible'})
  assert.equal(result.diagnosis.find(t=>t.k==='conditionalLate').margin,0)
})

test('a timeout regression restores base and expires after six completed blocks',()=>{
  const rs=recent(7)
  for(const r of rs)Object.assign(r.live.frozen,{wins:11,net:1,noise:1})
  rs[0].live.frozen.timeout=1
  assert.equal(promote(rs.slice(0,6)).player,'base')
  assert.equal(promote(rs).player,'frozen')
  for(const r of rs)r.live.frozen.wins=9
  assert.equal(promote(rs).player,'base')
})

test('rescue and polish beat learned independently only with two or more extra successes',()=>{
  const rs=recent(3),a=rs[0].offline
  a.learned={gain:3,improved:4}
  a.line.gain=4
  a.guild.improved=6
  assert.equal(promote(rs.slice(0,2)).polish,'learned')
  assert.equal(promote(rs).rescue,'learned')
  assert.equal(promote(rs).polish,'guild')
  a.line.gain++
  assert.equal(promote(rs).rescue,'line')
  assert.equal(promote(rs).polish,'guild')
  assert.equal(promote([...rs,...recent(4)]).polish,'learned')
})

function rows(){
  return [0,1].map(seat=>{
    const base={...win('base'),win:seat===0}
    return {i:31,index:184,seat,terrain:'same',rule:'leaders',invest:{players:2},enlist:{},
      results:{base,line:{...win('line'+seat),winner:seat},guild:{...win('guild'+seat,19),winner:seat},
        caravan:base,foundry:base}}
  })
}

test('closed blocks reject incompatible base games, impossible timeouts and broken counts',()=>{
  assert.equal(checked(rows()).length,2)
  for(const change of [
    t=>t.results.base.winner=2,t=>t.results.base.actions++,t=>t.results.base.rounds++,t=>t.index++,
    t=>t.results.line.timeout=true,t=>delete t.results.line.timeout,t=>t.results.line.rounds=0,
    t=>t.results.line.losses=-1,t=>t.results.line.losses=.5
  ]){
    const sample=rows()
    change(sample[1])
    assert.throws(()=>checked(sample))
  }
})

test('the offline choice sees the baseline verdict only and counts attempts separately from live wins',()=>{
  const data=rows(),strategy={player:'base',rescue:'line',polish:'guild'}
  const choices=data.map(t=>assign({i:t.i,seat:t.seat,results:new Proxy(t.results,{
    get(o,k){assert.equal(k,'base');return {win:o.base.win}}
  })},{},null,strategy))
  assert.deepEqual(choices.map(t=>[t.live,t.extra]),[['base','guild'],['base','line']])
  assert.deepEqual(score(data,choices),{maps:1,seats:2,base:1,wins:1,rescued:1,improved:1,solved:2,orders:180})
  data[0].results.guild.losses++
  assert.equal(score(data,choices).improved,0)
  assert.throws(()=>score(data,choices.toReversed()))
  assert.equal(assign({...data[1],enlist:null},{},null,{...strategy,rescue:'learned'}).extra,'caravan')
})

// Only the intercept carries weight in this schedule fixture.
function fixture(i,actions,rule,players,won=false){
  const numeric=fields=>new Proxy(fields,{get:(v,k)=>v[k]??0})
  const invest=numeric({round:1,players,actions:1}),enlist={x:numeric({round:5,players}),stats:numeric({})}
  const unseen={hash:digest(i),get win(){assert.fail('unplayed candidate label queried')}}
  const base=won?win(i+'b'):lose(i+'b')
  return {i,seat:0,rule,race:0,invest,enlist,results:{base:{...base,actions},line:unseen}}
}
function model(t){
  const xs=draft(t.rule,t.race,t.invest,t.enlist)
  const vector=v=>v.map(c=>xs.map((_,j)=>j?0:c))
  return {keep:vector([1,0,0,1]),miss:vector([0,1,1,0])}
}

test('the promoted live player never branches on the completed result',()=>{
  const lost=fixture(1,21,'leaders',2),won=fixture(2,21,'leaders',2,true)
  const search=model(lost),strategy={player:'frozen',rescue:'learned',polish:'learned'}
  const frozen={margin:.025,draft:{arms:{guild:{delta:search.keep[0]}}}}
  const choose=t=>assign(t,{frozen},search,strategy)
  assert.deepEqual(choose(lost),{i:1,seat:0,live:'guild',extra:'line'})
  assert.deepEqual(choose(won),{i:2,seat:0,live:'guild',extra:'guild'})
})

test('all seats receive a first pass before reversing openings, interleaving modes and scenarios',()=>{
  const data=[fixture(5,42,'eliminate',2,true),fixture(4,25,'leaders',3),fixture(3,35,'eliminate',2),
    fixture(2,11,'leaders',2),fixture(1,10,'leaders',2)]
  const records=new Map(data.map(t=>[t.i+'/0',{frontier:[3,5].includes(t.i)?['prior']:[],
    attempts:Object.entries(t.results).map(([label,y])=>({hash:y.hash,label}))}]))
  const search=model(data[0]),jobs=schedule(data,records,search)
  assert.deepEqual(data.map(t=>t.i),[5,4,3,2,1])
  assert.deepEqual(jobs.slice(0,5).map(t=>t.i),[1,3,4,5,2])
  assert.deepEqual(jobs.slice(0,5).map(t=>t.mode),['rescue','polish','rescue','polish','rescue'])
  // Seat 3 lost the original but an earlier route already rescued it.
  assert.deepEqual(jobs.slice(0,5).map(t=>t.arm),['caravan','caravan','caravan','foundry','caravan'])
  assert.equal(jobs.length,10)
  for(let j=0;j<5;j++){
    const a=jobs[j],b=jobs[j+5]
    assert.deepEqual([a.pass,b.pass,a.i,a.seat],[0,1,b.i,b.seat])
    assert.notEqual(a.arm,b.arm)
  }
  const strategy={player:'base',rescue:'learned',polish:'learned'}
  assert.equal(assign(data[0],{},search,strategy).extra,'guild')
  assert.equal(assign(data[1],{},search,strategy).extra,'line')
  records.get('3/0').attempts.pop()
  assert.throws(()=>schedule(data,records,search))
})

test('the opening stops exactly when round five begins',()=>{
  const calls=[]
  const M={townLimits:v=>{calls.push(v.round);return {actions:0}}}
  const base=v=>v.round
  const early=blend('leaders/limited/2','caravan','base')(M,{},base,()=>{})
  const late=blend('leaders/limited/2','base','guild')(M,{},base,()=>{})
  for(const r of [4,5,6])assert.equal(early({round:r}),r)
  assert.deepEqual(calls,[4])
  calls.length=0
  for(const r of [4,5,6])assert.equal(late({round:r}),r)
  assert.deepEqual(calls,[5,6])
})

test('tail order depends only on the prior and previous visits with eight prior observations',()=>{
  const prior=[.25,.125,.04],history={guild:{count:8,total:-2},line:{count:2,total:2}}
  assert.deepEqual(rank(prior,{}).map(t=>t.arm),['guild','line','base'])
  const before=structuredClone(history),order=rank(prior,history)
  assert.deepEqual(order,[{arm:'line',value:.3},{arm:'base',value:.04},{arm:'guild',value:0}])
  assert.deepEqual(history,before)
  history.guild.total=8
  assert.equal(order[0].arm,'line')
  assert.equal(rank(prior,history)[0].arm,'guild')
  assert.deepEqual(rank([0,0,0],{}).map(t=>t.arm),['guild','line','base'])
})

test('frontier scoring requires a fresh win and strict improvement over a retained trace',()=>{
  const original=lose('lost'),old={frontier:[],traces:[original]},saved=win('saved')
  assert.deepEqual(assess(old,saved),{fresh:true,better:true,reward:1})
  const timeout={...lose('time'),timeout:true,winner:null}
  assert.deepEqual(assess(old,timeout),{fresh:true,better:false,reward:-.08})
  const failed=win('obsolete',30,10)
  const record={frontier:[saved.hash],traces:[original,saved,failed]}
  assert.deepEqual(assess(record,saved),{fresh:false,better:false,reward:-.1})
  for(const [rounds,losses,better] of [[19,4,true],[20,3,true],[19,5,false],[21,3,false],[20,4,false]])
    assert.equal(assess(record,win('other',rounds,losses)).better,better)
})

test('two tails with the same result keep both attempts and contribute one trace',()=>{
  const empty={i:7,seat:0,attempts:[],traces:[],frontier:[]},y=win('same')
  const attempts=['line','guild'].map(label=>({stream:'pivot-forks',label,y}))
  const result=combine(empty,attempts)
  assert.deepEqual(result.attempts.map(t=>t.weight),[1,0])
  assert.deepEqual(result.frontier,[y.hash])
  assert.equal(result.traces.length,1)
  assert.equal(assess(result,y).fresh,false)
  assert.throws(()=>combine(result,[{...attempts[0],y:{...y,losses:99}}]))
})
