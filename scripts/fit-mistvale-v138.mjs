// Paired semi-Markov policy improvement. All continuations in one game
// share a fold, including the reference and every intervention.
import assert from 'node:assert/strict'
import {M} from './mistvale-v138-runtime.mjs'
import {panel,write,rng,json} from './mistvale-v138-maps.mjs'
import {output,sha} from './mistvale-parallel.mjs'
const round=x=>Math.round(1e6*x)/1e6
const sum=(a,f)=>a.reduce((n,t)=>n+f(t),0)
const mean=(a,f)=>sum(a,f)/Math.max(1,a.length)
const discount=.996
const folds=4
const features=['round','left','sides','one','fog','city','eliminate','troops','hp','lord','missing','foes',
  'opposition','threats','pressure','income','gold','materials','distance','guard','approach','shots',
  'castle','targets','push','home','speed','range','wind','order','unmet','heroes','shooters','slot',
  'hall','contact','exposed','fronts','seen','best','promoted','army','risk','local','bows','cash',
  'overlap','strength','loss','closing','pressureChange','rangeChange','approachChange','trade',
  'previousLevy','previousAdvance']
export function reward(result,seat){
  if(result.winner===seat)return 1
  // An unresolved but living army has a small salvage value. There is no
  // reward for dying early to turn a probable timeout into a defeat.
  if(result.reason==='timeout'&&result.outAt[seat]===null)return .075
  return 0
}
// Extremely randomized regression trees with shrunken leaves. Forests
// for the value function stay in Node. Only action advantages ship.
export function forest(rows,key,critic=false,count=40){
  const random=rng('forest/'+key),min=critic?34:Math.max(10,Math.ceil(rows.length*.075))
  const reg=critic?4:22,depth=critic?6:3
  function grow(a,level,prior){
    const total=sum(a,b=>b.y),n=a.length,leaf=(total+reg*prior)/(n+reg)
    if(n<min*2||level===depth)return round(leaf)
    let gain=0,test
    for(let i=0;i<(critic?24:9);i++){
      const k=random.pick(features),q=random.pick(a).x[k]
      let l=0,left=0
      for(const t of a)if(t.x[k]<=q){left+=t.y;l++}
      if(l<min||n-l<min)continue
      const improvement=(left-l*total/n)**2*n/(l*(n-l))
      if(improvement>gain){gain=improvement;test=[k,q]}
    }
    if(!test)return round(leaf)
    const [k,q]=test,L=[],R=[]
    for(const r of a)(r.x[k]<=q?L:R).push(r)
    return [k,q,grow(L,level+1,leaf),grow(R,level+1,leaf)]
  }
  return Array.from({length:count},()=>{
    const sample=rows.filter(()=>random.u()<.82)
    return grow(sample,0,critic?.3:0)
  })
}
const fold=t=>t.config.seed%folds
const runs=t=>[t.root,...t.trials]
function states(games){
  const rows=[]
  for(const g of games)for(const a of runs(g)){
    for(const [,x] of a.seq)rows.push({x,y:discount**(a.result.rounds-x.round)*reward(a.result,g.seat)})
  }
  return rows
}
// Multi-turn return. Bootstrap after the entire intervention from a
// critic that has never seen this terrain, its winner or its other forks.
function returns(g,a,at,span,value){
  const x=a.seq[at][1],r=a.result
  const mc=discount**(r.rounds-x.round)*reward(r,g.seat)
  const next=a.seq.slice(at+1).find(([,s])=>s.round>=x.round+span)?.[1]
  if(!next)return mc
  const td=discount**(next.round-x.round)*M.v138Value(next,value)
  return .64*mc+.36*td
}
function pairs(games,epoch){
  const rows=[]
  for(let i=0;i<folds;i++){
    const value=forest(states(games.filter(t=>fold(t)!==i)),epoch+'/critic/'+i,true,28)
    for(const t of games.filter(t=>fold(t)===i)){
      if(!t.trials.length)continue
      const {at,duration}=t.trials[0]
      const [original,x]=t.root.seq[at]
      const options=[{a:t.root,name:original,index:at},...t.trials.map(a=>({a,name:a.arm,index:0}))]
      const reserve=options.find(p=>p.name==='reserve')
      assert.ok(reserve)
      const target=p=>returns(t,p.a,p.index,duration,value)
      const win=p=>+(p.a.result.winner===t.seat)
      const timeout=p=>+(p.a.result.reason==='timeout')
      for(const q of options)if(q!==reserve){
        rows.push({x,fold:i,name:q.name,y:target(q)-target(reserve),
          win:win(q)-win(reserve),timeout:timeout(q)-timeout(reserve),
          changed:q.a.hash!==reserve.a.hash})
      }
    }
  }
  return rows
}
function actor(rows,key){
  const trees={}
  for(const name of [...new Set(rows.map(t=>t.name))].sort()){
    const a=rows.filter(t=>t.name===name)
    if(a.length>=24)trees[name]=forest(a,key+'/'+name)
  }
  return {trees}
}
function describe(rows){
  return {pairs:rows.length,changed:sum(rows,t=>+t.changed),gained:sum(rows,t=>+(t.win===1)),
    lost:sum(rows,t=>+(t.win===-1)),timeoutsDelta:sum(rows,t=>t.timeout),meanAdvantage:round(mean(rows,t=>t.y))}
}
export function fit(epoch,games){
  const rows=pairs(games,epoch)
  const actions={}
  for(const name of [...new Set(rows.map(t=>t.name))].sort()){
    const a=rows.filter(t=>t.name===name)
    actions[name]={all:describe(a),early:describe(a.filter(t=>t.x.round<16)),late:describe(a.filter(t=>t.x.round>=25))}
  }
  const weights={epoch,...actor(rows,epoch)}
  return {epoch,discount,folds,maps:games.length,actions,weights}
}
export function publish(weights){
  const text='// Generated by scripts/fit-mistvale-v138.mjs\n;globalThis.MV.v138Weights='+JSON.stringify(weights)+'\n'
  output(new URL('../games/mistvale/v138-weights.js',import.meta.url),text)
  return {bytes:Buffer.byteLength(text),sha:sha(text)}
}
if(import.meta.main){
  const n=+process.argv[2],ids=Array.from({length:n},(_,i)=>'train/'+(i+1))
  const games=ids.flatMap(panel)
  const model=fit(n,games)
  write('fit/'+n,{inputs:ids.map(id=>json(id).sha),...model})
  console.table(Object.fromEntries(Object.entries(model.actions).map(([k,t])=>[k,t.all])))
  if(process.argv.includes('--publish'))console.log(publish(model.weights))
}
