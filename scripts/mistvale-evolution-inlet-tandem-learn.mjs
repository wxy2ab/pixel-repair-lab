// Feedback between the player and the searcher. New proposals are
// nominated only by actual rescues, then checked against the full older
// panel, including seats that would lose by switching. Never fit on dev.
import assert from 'node:assert/strict'
import {fit as gridFit,searchModel,remaining,propose} from './mistvale-evolution-inlet-grid-fit.mjs'
import {fit as plans,utility} from './mistvale-evolution-inlet-horizon-fit.mjs'
import {fit as secondFit,alternatives} from './mistvale-evolution-inlet-switch-model.mjs'
import {windowFor} from './mistvale-evolution-inlet-grid-view.mjs'
import {path} from './mistvale-evolution-inlet-grid-player.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

const sum=xs=>xs.reduce((p,x)=>p+x,0)
const options=['trained','fixed','learned','wide']
const constant=arm=>[{arm,bias:1,offset:{}}]
function proposal(g,a){
  // A recruitment choice executes ordinary base until the fifth round.
  // A selected short attack must hand back control at round seven.
  if(g.includes('/limited/'))return ['line','guild'].includes(a)?
    {invest:[],enlist:constant(a)}:{invest:constant(a),enlist:[]}
  if(g.startsWith('eliminate/'))return {commit:constant(a),pursue:[]}
  return {march:constant(a)}
}
function tally(ts,fn){
  const batch=Array.from(Map.groupBy(ts,t=>t.index).values(),rs=>sum(rs.map(fn)))
  const maps=Array.from(Map.groupBy(ts,t=>t.i).values(),rs=>sum(rs.map(fn)))
  const net=sum(batch),positive=batch.filter(t=>t>0).length
  const margin=net-Math.sqrt(sum(maps.map(v=>v*v)))
  return {net,positive,negative:batch.filter(t=>t<0).length,batches:batch.length,
    eligible:batch.length>=3&&positive>=2&&margin>0,margin}
}
export function feedback(history,index,groups){
  assert.ok(history.every(t=>t.index<index))
  const player=structuredClone(groups),audit={}
  for(const [g,ts] of Map.groupBy(history,t=>t.group)){
    const rescue=new Map()
    for(const t of ts)for(const a of t.tried){
      if(t.results[t.played].win||!t.results[a].win)continue
      if(!rescue.has(a))rescue.set(a,new Set())
      rescue.get(a).add(t.index)
    }
    const trials={},val=(t,k)=>utility(t.results[k],t.film[k])
    let chosen=null,best=0
    for(const [a,days] of rescue){
      if(days.size<2)continue
      const predicted=t=>path({groups},g,t.windows)
      // Compare against predictions made before the past batches. Also
      // veto a proposal beaten by the newest parent on these same seats.
      const full=tally(ts,t=>val(t,a)-val(t,t.parent))
      const check=tally(ts,t=>val(t,a)-val(t,predicted(t)))
      const wins=sum(ts.map(t=>Number(t.results[a].win)-Number(t.results[t.parent].win)))
      trials[a]={rescuesIn:days.size,full,check,wins}
      if(full.eligible&&check.net>0&&wins>0&&full.margin>best){
        chosen=a;best=full.margin
      }
    }
    if(chosen)player[g]=proposal(g,chosen)
    const batches=[...Map.groupBy(ts,t=>t.index).values()]
    const stalled=batches.length>=3&&batches.slice(-3).every(rs=>
      !rs.some(t=>!t.results[t.played].win&&t.outcomes[t.rule]))
    const subset=ts.filter(t=>!t.results[t.played].win)
    const evidence={}
    // The simple family switch is an explicit baseline. Its future
    // performance and the no-switch ablation are always both recorded.
    let rule='fixed',score=0
    for(const k of options){
      const e=tally(subset,t=>Number(t.outcomes[k])-Number(t.outcomes.fixed))
      evidence[k]=e
      if(e.eligible&&e.margin>score){score=e.margin;rule=k}
    }
    if(stalled&&rule==='fixed')rule='wide'
    audit[g]={chosen,trials,rule,evidence,stalled}
  }
  return {player:{index,groups:player},audit}
}
export function next(history,index){
  const grid=gridFit(history,index).model
  const {launch}=plans(history,grid,index)
  const {player,audit}=feedback(history,index,launch.groups)
  const bandit=searchModel(history,index)
  const response=secondFit(history.map(t=>({...t,outcomes:t.results})),index)
  return {index,player,launch,grid,audit,bandit,response}
}
export function query(model,ctx,read){
  const {group,active,index,gate,x}=ctx
  assert.equal(model.index,index)
  const base=read(active)
  const first=propose(model.bandit,ctx,base).arm
  const result=read(first)
  const second=propose(model.bandit,ctx,base,{arm:first,result}).arm
  const q={index,group,active,gate,first,second,city:x?.city??-1,rich:x?.rich??-1}
  const {notes,...rest}=alternatives(model.response,q,base,result)
  const rule=model.audit[group]?.rule??'fixed'
  const choices={trained:second,...rest}
  assert.ok(Object.values(choices).every(k=>k!==first&&remaining(group,active,gate).includes(k)))
  return {rule,first,choices}
}
export function evaluate(model,t){
  const {i,index,seat,group,windows,results:y,gate}=t
  const grid=path(model.grid,group,windows),parent=path(model.launch,group,windows)
  const played=path(model.player,group,windows)
  assert.equal(grid,t.former)
  const x=windows[windowFor(group)[0]]?.x
  // Every treatment has the same archived reference(s), the selected
  // player game and exactly two extra choices. No more labels in query().
  const paid=new Set(['base',played])
  if(y.prior)paid.add('prior')
  const reads=[]
  const {rule,first,choices}=query(model,{index,group,active:played,gate,x},a=>{
    assert.ok(reads.length===0?a===played:reads.length===1&&!paid.has(a))
    reads.push(a)
    return y[a]
  })
  assert.deepEqual(reads,[played,first])
  const tried=[first,choices[rule]],outcomes={},kept=[...paid].some(a=>y[a].win)
  const won=y[played].win
  for(const k of options)outcomes[k]=y[first].win||y[choices[k]].win
  const solved=kept||outcomes[rule]
  const better=won&&tried.some(a=>improves(y[played],y[a]))
  return {i,index,seat,group,parent,grid,played,won,kept,tried,choices,rule,outcomes,solved,better,
    parentWin:y[parent].win,gridWin:y[grid].win,timeout:y[played].timeout,changed:y[played].hash!==y[parent].hash,
    gains:!won&&outcomes[rule],newWin:!kept&&outcomes[rule],
    unique:new Set([...paid,...tried].map(a=>t.links[a])).size}
}
