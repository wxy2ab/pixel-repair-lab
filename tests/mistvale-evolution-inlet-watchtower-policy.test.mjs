import assert from 'node:assert/strict'
import test from 'node:test'
import {decide,scores,rank,action} from '../scripts/mistvale-evolution-inlet-watchtower-policy.mjs'
import {intervene} from '../scripts/mistvale-evolution-inlet-watchtower-driver.mjs'
import {alternatives,features,choose} from '../scripts/mistvale-evolution-inlet-watchtower-choice.mjs'
import {samples,fit,decisions,report} from '../scripts/mistvale-evolution-inlet-watchtower-fit.mjs'
import {verifyPrefix} from '../scripts/mistvale-evolution-inlet-watchtower-trial.mjs'

const eq=assert.deepEqual
const prior={kind:'attack',id:1,target:2,attack:0}
const c={sides:3,mode:'city',victory:'leaders',fog:'all'}
const option=(target,x={})=>{
  const base={target,attack:0,lord:0,commander:0,healer:0,ranged:0,hero:0,ownLord:0,
    threat:0,pressure:0,hp:21,first:0,dealt:8,taken:2,kill:0,loss:0,revive:0,enemyRevive:0,...x}
  return {...base,...scores(base)}
}
const event={prior,index:0,hp:26,round:15,options:[option(2),option(3,{kill:1,dealt:19}),
  option(4,{kill:.85,dealt:16,threat:18,pressure:1})],picks:{trade:1,protect:2}}
test('two objectives can choose different legal attacks on the same turn',()=>{
  for(const style of ['trade','protect'])eq(rank(event.options,0,style),event.options[event.picks[style]])
  eq(action(event,'protect'),{...prior,target:4})
  eq(rank([option(2),option(3,{loss:.06,kill:1,dealt:18})],0,'trade'),null)
  eq(rank([option(2,{lord:1,commander:1,kill:.45}),option(3,{kill:1,dealt:80})],0,'trade'),null)
  eq(rank([option(2),option(3,{dealt:12})],0,'trade'),null)
  eq(rank([option(2),option(3,{dealt:13})],0,'trade').target,3)
})
test('hidden target, blocked line, illegal weapon and revival are handled before ranking',()=>{
  const units=[1,2,3,4,5].map((id,x)=>({id,x,y:0,hp:21,side:+(id!==1)}))
  const state={side:0,phase:'playing',round:6,config:c,fog:true,units}
  const calls=[]
  const M={v4Visible:s=>({...s,units:s.units.filter(t=>t.id!==4)}),
    explored:()=>true,mapOf:()=>({w:6,h:1,tiles:['......']}),distance:(u,t)=>Math.abs(u.x-t.x),
    stats:()=>({reach:5,attacks:[{reach:5},{reach:5}]}),sight:(s,u,t)=>t.id!==5,
    preview:(s,id,target,w)=>{calls.push(target);return w===1?null:{}},
    forecast:()=>null,formation:()=>'line',exchangeOdds:(u,t)=>({dealt:t.id===2?8:20,taken:1,loss:0,
      kill:0,enemyRevive:t.id===3?1:0,revive:0})}
  const q=decide(M,state,prior)
  eq(calls,[2,2,3,3])
  eq(q.options.map(t=>[t.target,t.attack,t.kill,t.enemyRevive]),[[2,0,0,0],[3,0,0,1]])
  eq(action(q,'trade').target,3)
  eq(decide(M,state,{...prior,target:4}),null)
  eq(decide(M,state,{kind:'end'}),null)
})
test('the driver changes only one command and replans on the resolved board',()=>{
  const accepted=[],observed=[]
  const build=(_M,ctx)=>v=>({next(){ctx.notify({action:prior,stage:'old'});return prior}})
  const base=v=>{observed.push(v.hp);return {next:()=>({kind:'end'})}}
  const turn=intervene(build,()=> 'trade',()=>event)({}, {notify:e=>accepted.push(e)},base,()=>{})
  const first=turn({round:15})
  eq(first.next(),{...prior,target:3})
  eq(first.next({hp:19}),{kind:'end'})
  eq(turn({round:16}).next(),prior)
  eq(observed,[19])
  eq(accepted.map(t=>t.stage),['watchtower','old'])
})
test('abstention passes through old notification and does not shop for another trigger',()=>{
  let calls=0
  const log=[]
  const original=(M,ctx)=>()=>({next(){ctx.notify({action:prior});return prior}})
  const start=intervene(original,()=> 'shoal',()=>{calls++;return event})({}, {notify:e=>log.push(e)},null,null)
  eq(start({}).next(),prior)
  eq(start({}).next(),prior)
  eq([log.length,calls],[2,1])
})
test('no map key, target identifier or archive label enters the live decision',()=>{
  const copy=structuredClone(event)
  copy.options.forEach(t=>t.target+=100)
  eq(features(c,event,'trade'),features({...c,seed:5,winner:2},copy,'trade'))
  const model=fit([])
  eq(decisions(model,c,event,true).live,decisions(model,c,event,false).live)
  eq(choose(model,c,event),'shoal')
  eq(choose(model,c,null,'rescue'),'shoal')
  eq(alternatives(null),[])
})
const won={win:true,timeout:false,rounds:30,losses:50,actions:130}
const lost={...won,win:false}
test('duplicate proposals provide one label, separate search heads and a signed live reward',()=>{
  const t={first:{...event,picks:{trade:1,protect:1}},players:3,from:{trade:'trade',protect:'trade'},
    results:{shoal:lost,trade:won,protect:won}}
  const labels=samples(c,t)
  eq(labels.length,1)
  eq(labels[0].w,1)
  const data=Array.from({length:30},()=>labels[0]),positive=fit(data)
  eq(choose(positive,c,t.first),'trade')
  eq(positive.refine,null)
  eq(choose(fit(data.map(q=>({...q,delta:-1}))),c,t.first),'shoal')
  eq(fit(data.slice(0,5)).live,null)
  eq(samples(c,{...t,first:null}),[])
})
test('search only counts Pareto improvements and separates spent commands from accepted games',()=>{
  const routes=decisions(fit([]),c,event,true)
  const r=report([{results:{shoal:won,trade:{...won,rounds:27,losses:52},protect:lost},
    routes:{...routes,trade:'trade',protect:'protect',shoal:'shoal'},from:{trade:'trade',protect:'protect'}}])
  eq([r.by.fixed.better,r.by.search.commands,r.by.live.commands,r.by.protect.loss],[0,130,0,1])
})
test('an earlier command difference or any native repair invalidates the pair',()=>{
  const a=action(event,'trade'),q={...event,offset:1},data={combat:4,trace:[[1,14,{kind:'end'}],[0,15,prior]]}
  const other={combat:4,repairs:[],trace:[data.trace[0],[0,15,a]]}
  verifyPrefix(data,other,0,q,a)
  assert.throws(()=>verifyPrefix(data,{...other,repairs:[1]},0,q,a))
  assert.throws(()=>verifyPrefix(data,{...other,trace:[[1,14,{kind:'move'}],other.trace[1]]},0,q,a))
})
