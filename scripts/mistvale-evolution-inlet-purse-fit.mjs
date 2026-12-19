import assert from 'node:assert/strict'
import {routes,publicTerms,selectPlan} from './mistvale-evolution-inlet-purse-policy.mjs'

export const families=['quota','army','state','defer','joint']
const sum=(ts,f)=>ts.reduce((n,t)=>n+f(t),0)
const fixed=v=>Math.round(v*1e7)/1e7
const score=y=>Number(y.win)-.18*Number(y.timeout)
const learnable=k=>k==='all'?16:k.startsWith('turn')||k.startsWith('win/')?38:
  k.startsWith('army')?120:k.startsWith('limit/')?95:260

// Coordinate descent on paired reward differences with separate shrinkage
// for broad rules, own faction and local facts. Weight maps equally.
export function head(history,window,kind,arms,ref){
  const columns=new Map(),labels=[],weights={}
  for(const t of history){
    if(!t[window])continue
    const x=publicTerms(t[window],t.rule,t.race,kind)
    const prior=score(t.results[ref(t)])
    const y=arms.map(a=>score(t.results[a])-prior)
    const point={y,mass:3/t[window].players}
    labels.push(point)
    for(const k of x){
      if(!columns.has(k))columns.set(k,{samples:[],mass:0,beta:new Float64Array(arms.length)})
      const c=columns.get(k)
      c.samples.push(point);c.mass+=point.mass
    }
  }
  for(let sweep=0;sweep<40;sweep++){
    let delta=0
    for(const [k,c] of columns)for(let a=0;a<arms.length;a++){
      const cost=learnable(k)
      const gradient=sum(c.samples,t=>t.mass*t.y[a])-cost*c.beta[a]
      const change=gradient/(c.mass+cost)
      for(const t of c.samples)t.y[a]-=change
      c.beta[a]+=change
      delta=Math.max(Math.abs(change),delta)
    }
    if(delta<1e-7)break
  }
  for(const [key,c] of columns)weights[key]=Object.fromEntries(arms.map((a,j)=>[a,fixed(c.beta[j])]))
  return {kind,arms,n:labels.length,weights}
}
export function fit(history,index){
  assert.ok(history.every(t=>t.index<index&&routes.includes(t.continuation??'base')))
  const base=()=> 'base'
  const models={}
  for(const kind of ['quota','army','state']){
    const open=head(history,'invest',kind,routes.slice(1),base)
    models[kind]={open,defer:false,margin:.012}
  }
  const draft=head(history,'enlist','state',['guild','line'],base)
  // The comparison arm is what was actually predicted by a previous
  // policy on that map. It must never be the best of the three results.
  for(const mode of ['defer','joint']){
    const open=head(history,'invest',mode==='defer'?'quota':'army',routes.slice(3),t=>t.continuation)
    models[mode]={open,draft,defer:true,margin:.012}
  }
  return models
}
export function promote(past,index){
  assert.ok(past.every(t=>t.index<index))
  const keys=['grid','base',...families,'mixed'],byRule={}
  for(const rule of ['leaders','eliminate']){
    const data=past.filter(t=>t.rule===rule)
    const report={}
    for(const k of keys){
      const delta=t=>score(t.y[k])-score(t.y.grid)
      const maps=Array.from(Map.groupBy(data,t=>t.i).values(),ts=>sum(ts,delta))
      const days=Array.from(Map.groupBy(data,t=>t.index).values(),ts=>sum(ts,delta))
      const wins=sum(data,t=>Number(t.y[k].win)-Number(t.y.grid.win))
      const timeout=sum(data,t=>Number(t.y[k].timeout)-Number(t.y.grid.timeout))
      const positive=days.filter(a=>a>0).length
      const net=sum(maps,a=>a),noise=Math.sqrt(sum(maps,a=>a*a))
      const edge=positive>=3&&wins>0&&days.length>=4?Math.max(0,net-.9*noise):0
      report[k]={wins,timeout,positive,net:fixed(net),noise:fixed(noise),edge:fixed(edge)}
    }
    const chosen=keys.slice().sort((a,b)=>report[b].edge-report[a].edge)[0]
    byRule[rule]={chosen,report}
  }
  return byRule
}

export function label(t,models,selected){
  const a={base:'base',grid:t.grid}
  for(const k of families)a[k]=selectPlan(models[k],t)
  a.mixed=t.invest.actions===1?a.quota:a.army
  a.chosen=a[selected[t.rule].chosen]
  return a
}
export function improves(b,y){
  return y.win&&(!b.win||y.rounds<=b.rounds&&y.losses<=b.losses&&(y.rounds<b.rounds||y.losses<b.losses))
}
export function performance(rows){
  const n=f=>rows.filter(f).length
  const stats={}
  for(const k of ['base','grid',...families,'mixed','chosen']){
    const win=t=>t.y[k].win
    stats[k]={seats:rows.length,wins:n(win),timeouts:n(t=>t.y[k].timeout),
      changed:n(t=>t.y[k].hash!==t.y.grid.hash),gain:n(t=>win(t)&&!t.y.grid.win),lost:n(t=>!win(t)&&t.y.grid.win),
      quality:n(t=>t.y.grid.win&&improves(t.y.grid,t.y[k]))}
  }
  return stats
}
