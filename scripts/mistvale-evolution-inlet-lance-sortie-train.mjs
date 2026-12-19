import assert from 'node:assert/strict'
import {near,decide,modes} from './mistvale-evolution-inlet-lance-sortie-pick.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
const eq=assert.deepEqual
const map=(keys,f)=>Object.fromEntries(keys.map(a=>[a,f(a)]))
export function init(){
  return {history:[],credit:map(modes,()=>({gain:0,lost:0,delay:0})),dry:0}
}
export function exportPolicy(state){
  // Before there is evidence against it, deploy the conservative estimate.
  let pick='guarded',best=0
  for(const [name,v] of Object.entries(state.credit)){
    const score=v.gain-1.1*v.lost-.12*v.delay-.8*Math.sqrt(v.gain+v.lost)
    if(name==='guarded'&&score<0&&best===0)pick='base'
    if(score>best){pick=name;best=score}
  }
  return {pick,rows:state.history.map(({x,weight,labels})=>({x,weight,
    labels:map(Object.keys(labels),a=>({swing:labels[a].swing,delay:labels[a].delay}))}))}
}
export function example(x,b,arms,results,weight=1){
  for(const y of [b,...arms.map(a=>results[a])]){
    assert.ok(y&&typeof y.win==='boolean'&&typeof y.timeout==='boolean')
    assert.ok(Number.isInteger(y.actions)&&y.actions>0&&Number.isFinite(y.rounds)&&Number.isFinite(y.losses))
  }
  const labels=map(arms,a=>{
    const y=results[a]
    return {swing:+y.win- +b.win,delay:+y.timeout- +b.timeout,y}
  })
  return {x,b,labels,weight}
}
export function teach(state,model,rows){
  eq(exportPolicy(state),model)
  // Validate the complete board before updating either learner.
  const samples=rows.map(({x,arms,plan,results})=>{
    eq(plan,decide(model,x,arms))
    return example(x,results.base,arms,results)
  })
  for(const [k,t] of samples.entries()){
    const r=rows[k]
    for(const name of modes){
      const y=t.labels[r.plan.routes[name]],c=state.credit[name]
      c.gain+=+(y?.swing===1);c.lost+=+(y?.swing===-1);c.delay+=y?.delay??0
    }
    state.dry=r.runs.adaptive.best.length?0:state.dry+1
    state.history.push(t)
  }
}
const diff=(x,z)=>Math.min(2,Math.abs(Math.log((1+x)/(1+z))))
export function priority(state,x,b,paid,room,arms){
  const known=Object.keys(paid)
  const cases=state.history.map(t=>{
    let w=t.weight*near(x,t.x)*(t.x.race===x.race?1:.06)*(t.x.n===x.n?1:.15)*
      (b.win===t.b.win?1:.14)*Math.exp(-.55*diff(b.actions,t.b.actions)-.3*diff(b.losses,t.b.losses))
    let parent=t.b
    for(const a of known){
      const y=t.labels[a]?.y
      if(!y){w*=.25;continue}
      if(strict(parent,y))parent=y
      w*=(paid[a].win===y.win?1:.25)*Math.exp(-diff(y.actions,paid[a].actions))
    }
    return {w,t,parent}
  })
  const list=arms.filter(a=>!paid[a]).map(a=>{
    let n=0,hits=0,cost=0
    for(const {w,t,parent} of cases){
      const y=t.labels[a]?.y
      if(!y)continue
      const bill=y.actions*(b.actions/t.b.actions)**.4
      n+=w;hits+=w*strict(parent,y)*Math.min(1,room/bill)**2;cost+=w*Math.min(bill,room)
    }
    const extra=(state.dry>=4?.36:.04)/Math.sqrt(1+n)
    const rank=((.35+hits)/(2+n)+extra)/((cost+2*Math.min(b.actions,room))/(2+n))**.65
    return {a,n,hits,rank}
  })
  return list.sort((a,b)=>b.rank-a.rank)
}
export function replay(state,x,b,arms,read,adaptive){
  let left=2*b.actions,parent=b
  const paid={},best=[],log=[]
  while(left>0&&log.length<arms.length){
    const a=adaptive?priority(state,x,b,paid,left,arms)[0].a:arms[log.length]
    assert.ok(!paid[a])
    const {cost,y}=read(a,left)
    assert.ok(Number.isSafeInteger(cost)&&cost>0&&cost<=left)
    left-=cost
    if(!y){eq(left,0);log.push({a,cost,status:'cap'});break}
    eq(y.actions,cost)
    paid[a]=y
    const hit=strict(parent,y)
    if(hit){best.push(a);parent=y}
    log.push({a,cost,status:hit?'hit':'miss'})
  }
  return {spent:2*b.actions-left,best,log}
}
export function score(rows){
  const play={},search={}
  let n=0,alternatives=0,commands=0,cap=0,distinct=0
  for(const t of rows){
    const b=t.results.base
    n++;cap+=2*b.actions
    distinct+=new Set(Object.values(t.results).map(r=>r.hash)).size-1
    for(const a of t.arms){commands+=t.results[a].actions;alternatives++}
    for(const [name,a] of Object.entries({...t.plan.routes,...t.compare})){
      const r=play[name]??={wins:0,gain:0,lost:0,timeout:0,changed:0},y=t.results[a]
      r.wins+=+y.win;r.gain+=+(!b.win&&y.win);r.lost+=+(b.win&&!y.win)
      r.timeout+=+y.timeout;r.changed+=+(y.hash!==b.hash)
    }
    for(const [name,v] of Object.entries(t.runs)){
      const r=search[name]??={spent:0,rescue:0,polish:0,again:0}
      r.spent+=v.spent;r.rescue+=+(!b.win&&!!v.best.length)
      r.polish+=+(b.win&&!!v.best.length);r.again+=Math.max(0,v.best.length-1)
    }
  }
  return {n,alternatives,commands,distinct,cap,play,search}
}
