import test from 'node:test'
import assert from 'node:assert/strict'
import {setPriority,constants} from 'node:os'
import {digest,get} from '../scripts/mistvale-evolution-inlet-purse-data.mjs'
import {native} from '../scripts/mistvale-evolution-toll-eval-control.mjs'
import {artifact} from '../scripts/mistvale-evolution-inlet-grid-snap.mjs'
import {installKnownForts} from '../scripts/mistvale-evolution-known-forts.mjs'
import {protectedView} from '../scripts/mistvale-evolution-inlet-sight.mjs'
import {open} from '../scripts/mistvale-v138-ffa.mjs'
import {assess,reply,choose} from '../scripts/mistvale-evolution-inlet-ford-strike-policy.mjs'
import {arms,root,summarize} from '../scripts/mistvale-evolution-inlet-ford-strike.mjs'
import {load,readTrial,outcome,classify,output,count} from '../scripts/mistvale-evolution-inlet-ford-strike-audit.mjs'
setPriority(0,constants.priority.PRIORITY_BELOW_NORMAL)
const eq=assert.deepEqual
import {dir} from '../scripts/mistvale-evolution-inlet-ford-strike-reply.mjs'
const {jobs,rows,plan,key}=load()
const full=test
full('Frozen duel panel, all physical seats, strict wins and non-inferiority on both cost measures',()=>{
  eq(key,'dfa8d547bd21c99b1780cfd93719c4a412c2be95757ae27fbae59bd5091f5131')
  eq([plan.split,plan.sources.map(t=>t.index),jobs.length,rows.length],['search',[201,202,203,204],24,48])
  eq(arms,['direct','screen','brace'])
  eq(rows.filter(t=>t.limited).length,32)
  const b={win:true,rounds:12,losses:1}
  eq(classify(b,{win:true,rounds:9,losses:2}),'tradeoff')
  eq(classify(b,{win:true,rounds:12,losses:0}),'polish')
  eq(classify(b,{win:false,timeout:true}),'lost')
  eq(classify({win:false,timeout:true},b),'saved')
  const summary=get(root,'summary')
  eq(digest(summary),'7d8b6601bc08742a6ca9fa5ee2af6984b2a928aed0152488a996d6dc31cf1473')
  eq(summarize(rows),summary.stats)
})
test('Defer a dangerous isolated attack, take a safe formation or immediate lord opportunity',()=>{
  const good={support:1,cover:1,heals:1,ground:15,chief:false,kill:.3,loss:0,
    gain:10,score:12,risk:5,prior:4,hp:30,ready:3}
  assert.ok(assess(good)>0)
  eq(assess({...good,risk:20}),null)
  eq(assess({...good,support:0,cover:0,heals:0}),null)
  eq(assess({...good,ready:1}),null)
  eq(assess({...good,loss:.2}),null)
  assert.ok(assess({...good,ready:1,chief:true,kill:.7})>0)
})
test('Next enemy activation uses detached legal paths, a native ray and only explored steps',()=>{
  const own={id:0,hp:15,x:0,y:0,side:0},enemy={id:9,hp:20,x:3,y:0,side:1,mp:0,acted:true}
  const s={units:[own,enemy],side:0,seat:1,config:{},phase:'playing',round:6,fog:true}
  const M={
    distance:(a,b)=>Math.abs(a.x-b.x),explored:(s,u)=>u.x!==2,mapOf:()=>({tiles:['....']}),
    moves:(q,id)=>{assert.notEqual(q.config,s.config);eq([id,q.side,q.round],[9,1,7])
      return [{x:1,y:0,cost:2,path:[{x:2,y:0},{x:1,y:0}]}]},
    skillTurn:()=>{},stats:()=>({mp:2,reach:1,attacks:[{reach:1}]}),
    preview:()=>({}),exchangeOdds:()=>({dealt:10,kill:0})
  }
  const before=digest(s)
  eq(reply(M,s,0,null).risk,0)
  M.explored=()=>true
  eq(reply(M,s,0,null).risk,10)
  eq(reply(M,s,0,{taken:4,target:9,kill:.5}).risk,5)
  M.preview=()=>null
  eq(reply(M,s,0,null).risk,0)
  eq(digest(s),before)
})
full('Every trial links the same base, records its own first departure and all launch orders',()=>{
  let n=0
  for(const [j,{map,group,j:task}] of jobs.entries()){
    const ref=artifact(group,task,'base')
    for(const seat of map.seats){
      const row=rows[2*j+seat]
      eq([map.i,seat,ref.link],[row.i,row.seat,row.source])
      for(const a of arms){
        const t=row[a],one=readTrial(map,key,seat,a,t,ref.one.data)
        eq(t.diff===null,t.y.hash===row.base.hash)
        if(t.launch)assert.ok(t.launch.round>=6&&t.launch.round<=20)
        if(!t.orders)eq(one.data.trace,ref.one.data.trace)
        n++
      }
    }
  }
  eq(n,144)
})
full('A real brace decision can be recovered just from its prefix under protected sight',()=>{
  const {map,j,group}=jobs[0],row=rows[0],t=row.brace
  const ref=artifact(group,j,'base')
  const one=readTrial(map,key,row.seat,'brace',t,ref.one.data)
  const M=native(),undo=installKnownForts(M),mask=protectedView(M),g=open(map.config)
  try{
    const {offset}=one.observations[0]
    for(const [seat,r,a] of ref.one.data.trace.slice(0,offset)){
      eq([g.side,g.s.round],[seat,r]);assert.ok(g.act(a))
    }
    const v=g.view()
    v.config.seed=0
    const before=digest(v)
    const call=mask.wrap(q=>({next:()=>choose(M,q)}))
    eq(call(v).next(v),t.launch.choice)
    eq(digest(v),before)
    eq([g.side,v.round],[row.seat,t.launch.round])
    const actual=get(output,'all').find(t=>t.i===map.i&&!t.seat&&t.arm==='brace')
    eq(outcome(map,row.seat,one),actual.result)
  }finally{g.dispose();mask.close();undo()}
})
full('False alarms count direct exchange events separately from campaign outcomes',()=>{
  const summary=get(output,'summary'),all=get(output,'all')
  eq(digest(summary),'98ef1a916ae49ab30249aa9da0367430979ac1b6d89885b11d4a640a7acdb2ef')
  eq([summary.key,summary.rows,summary.all,all.length],[key,digest(rows),digest(all),144])
  eq([summary.cases,summary.novel],[digest(get(output,'cases')),digest(get(output,'novel'))])
  for(const a of arms)eq(count(all.filter(t=>t.arm===a)),summary.stats.arms[a])
})
test('Post-hoc lord attack order and missed responses stay separate from public features',()=>{
  const journals=get(output,'journals'),summary=get(output,'summary'),misses=get(dir,'unexpected')
  eq(digest(journals),summary.journals)
  eq(digest(misses),'59c5fdce6ed0ff859d766cf05f64c9b1e205db979789f6890986d468a296a3b2')
  eq(misses.summary,digest(summary))
  const item=journals.find(t=>t.i===7332&&t.seat===0)
  eq(item.base.filter(t=>t.a.kind==='attack'&&t.a.target===7).map(t=>t.a.id),[6,6,3])
  eq(item.brace.filter(t=>t.a.kind==='attack'&&t.a.target===7).map(t=>t.a.id),[3,3])
  eq(misses.events.filter(t=>!t.checkpoints.before.visible.length).length,3)
  assert.ok(misses.events.find(t=>t.i===7320).orders.some(t=>t.a.order==='march'))
})
