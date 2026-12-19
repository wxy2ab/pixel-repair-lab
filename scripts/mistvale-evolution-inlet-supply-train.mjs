import assert from 'node:assert/strict'
import {routes} from './mistvale-evolution-inlet-supply-view.mjs'
import {vector,choose} from './mistvale-evolution-inlet-supply-policy.mjs'
import {alternatives,ridge,retry} from './mistvale-evolution-inlet-pivot-train.mjs'
import {dot} from './mistvale-evolution-inlet-pivot-policy.mjs'
import {improves} from './mistvale-evolution-inlet-purse-fit.mjs'

const win=y=>Number(y.win)
const value=y=>win(y)-.25*Number(y.timeout)
const sum=(xs,f)=>xs.reduce((s,t)=>s+f(t),0)
const weight=t=>3/t.invest.players
const clamp=x=>Math.max(-2,Math.min(2,x))
const round=x=>Number(x.toFixed(6))

export function players(rows){
  const models={}
  for(const mode of ['context','quote','full']){
    const ts=rows.filter(t=>t.enlist&&t.offers).map(t=>({w:weight(t),v:vector(t,mode),t}))
    const head=ridge(ts,mode==='context'?120:220,({t})=>routes.map(k=>value(t.results[k])-value(t.results.base)))
    models[mode]={mode,head,margin:.035}
    if(mode!=='context')models[mode+'Safe']={mode,head,margin:.10}
  }
  return models
}
// Only for offline replay. The finished original and its own actual
// receipts may be used. No alternative results are taken as inputs.
function diagnosis(t){
  const b=t.results.base,p=t.paid
  const count=k=>p.town.filter(([,op])=>op===k).length
  const n=p.heroes.length,m=p.units.length
  return [Number(b.timeout),b.losses/35,(b.rounds-25)/16,b.actions/1900,
    b.losses/b.rounds,b.actions/b.rounds/40,Number(b.rounds<=14),Number(b.rounds>=35),
    n/5,m/6,Number(!n),Number(!m),new Set(p.units.map(a=>a[1])).size/4,
    p.heroes.filter(([r])=>r<=7).length/3,p.units.filter(([r])=>r<=7).length/3,
    count('sell')/5,count('buy')/4,count('train')/5,count('capital')/3,count('upgrade')/4,
    t.offers.guild.metrics.bodies-n/4,t.offers.line.metrics.bodies-m/4].map(clamp)
}
const modes=['public','replay']
function inputs(t,mode){
  const x=vector(t,'quote')
  return mode==='public'?x:[...x,...diagnosis(t)]
}
function reaction(t,prior){
  const b=t.results.base,y=prior
  return [Number(y.win),Number(y.timeout),Number(y.hash===b.hash),
    (y.rounds-b.rounds)/12,(y.losses-b.losses)/20,(y.actions-b.actions)/850,
    y.losses/y.rounds,y.actions/y.rounds/40].map(clamp)
}
const hit=(t,y)=>improves(t.results.base,y)
const merit=(t,y)=>Number(hit(t,y))-.06*Number(y.timeout)-.04*Number(y.hash===t.results.base.hash)
export function searchers(rows){
  const out={}
  for(const won of [true,false]){
    const ts=rows.filter(t=>t.enlist&&t.offers&&t.results.base.win===won)
    const group=out[won?'polish':'rescue']={}
    for(const mode of modes){
      const samples=ts.map(t=>({t,w:weight(t),v:inputs(t,mode)}))
      const primary=ridge(samples,170,({t})=>alternatives.map(k=>merit(t,t.results[k])))
      const follow={}
      // Model the remaining outcomes conditional on a miss. Each prior
      // has its own population, including failed first trials of wins.
      for(const first of alternatives){
        const subset=samples.filter(({t})=>!hit(t,t.results[first])).map(({t,v,w})=>({
          t,w,v:[...v,...reaction(t,t.results[first])]}))
        assert.ok(subset.length>20)
        follow[first]=ridge(subset,220,({t})=>alternatives.map(k=>merit(t,t.results[k])-
          .08*Number(t.results[first].hash===t.results[k].hash)))
      }
      group[mode]={primary,follow}
    }
  }
  return out
}
export function suggest(model,t,mode,prior){
  if(!t.enlist||!t.offers)return prior?.arm==='caravan'?'foundry':'caravan'
  const head=model[t.results.base.win?'polish':'rescue'][mode]
  const v=inputs(t,mode)
  if(prior)v.push(...reaction(t,prior.y))
  const weights=prior?head.follow[prior.arm]:head.primary
  const order=alternatives.map((k,j)=>({k,score:dot(weights[j],v)})).filter(t=>t.k!==prior?.arm)
  return order.sort((a,b)=>b.score-a.score)[0].k
}
export function sequence(method,t,model,old){
  if(modes.includes(method)){
    const a=suggest(model,t,method)
    return [a,prior=>suggest(model,t,method,{arm:a,y:prior})]
  }
  if(method==='previous'){
    const a=retry(old,t)
    return [a,()=>a==='guild'?'caravan':'guild']
  }
  const [a,b]=method.split('/')
  assert.ok(alternatives.includes(a)&&alternatives.includes(b)&&a!==b)
  return [a,()=>b]
}
export const fixed=alternatives.flatMap(a=>alternatives.filter(b=>a!==b).map(b=>a+'/'+b))
export const methods=['previous',...modes,...fixed]
export function trial(method,t,model,old){
  const [first,second]=sequence(method,t,model,old),y=t.results[first]
  const found=hit(t,y)
  const next=found?null:second(y)
  assert.ok(found||next&&first!==next)
  const after=found?null:t.results[next],success=found||hit(t,after)
  return {i:t.i,seat:t.seat,method,first,next,original:t.results.base.win,found,success,
    commands:y.actions+(after?.actions??0),cost:y.actions,
    timeouts:Number(y.timeout)+Number(!!after?.timeout),
    repeat:Number(y.hash===t.results.base.hash)+Number(!!after&&[t.results.base.hash,y.hash].includes(after.hash))}
}
export function count(xs){
  return {n:xs.length,one:sum(xs,x=>+x.found),two:sum(xs,x=>+x.success),
    tries:sum(xs,x=>1+Number(!!x.next)),commands:sum(xs,x=>x.commands),
    firstCommands:sum(xs,x=>x.cost),timeouts:sum(xs,x=>x.timeouts),repeat:sum(xs,x=>x.repeat)}
}
export function rates(rows,model){
  const xs=rows.map(t=>{
    const k=choose(model,t),a=t.results[k],b=t.results.base
    return {k,i:t.i,a,b,net:(value(a)-value(b))*weight(t)}
  })
  const maps=Array.from(Map.groupBy(xs,t=>t.i).values(),list=>sum(list,t=>t.net))
  return {wins:sum(xs,t=>win(t.a)),timeout:sum(xs,t=>+t.a.timeout),changed:sum(xs,t=>+(t.k!=='base')),
    gained:sum(xs,t=>+(!t.b.win&&t.a.win)),lost:sum(xs,t=>+(t.b.win&&!t.a.win)),
    polished:sum(xs,t=>+(t.b.win&&improves(t.b,t.a))),net:round(sum(maps,x=>x)),
    noise:round(Math.sqrt(sum(maps,x=>x*x)))}
}
export function evaluate(rows,heads){
  const live=Object.fromEntries(Object.entries({base:null,...heads.players}).map(([k,p])=>[k,rates(rows,p)]))
  const offline={rescue:{},polish:{}}
  for(const k of methods){
    const trials=rows.map(t=>trial(k,t,heads.search,heads.old))
    for(const group of Object.keys(offline))
      offline[group][k]=count(trials.filter(t=>t.original===(group==='polish')))
  }
  return {maps:new Set(rows.map(t=>t.i)).size,seats:rows.length,live,offline}
}
export function select(reports){
  assert.ok(reports.length)
  const live=Object.keys(reports[0].live).filter(k=>k!=='base')
  const score=(k,f)=>sum(reports,t=>t.live[k][f])
  const rank=k=>score(k,'net')-Math.sqrt(sum(reports,t=>t.live[k].noise**2))
  const eligible=live.filter(k=>score(k,'wins')>score('base','wins')&&rank(k)>0&&score(k,'timeout')<=score('base','timeout'))
  const order=xs=>xs.slice().sort((a,b)=>rank(b)-rank(a))
  const player=order(eligible)[0]??'base',challenger=order(live.filter(k=>k!=='context'))[0]
  const search={},control={}
  for(const group of ['polish','rescue']){
    const merit=k=>sum(reports,t=>{
      const x=t.offline[group][k]
      return x.two+.5*x.one-.06*x.timeouts-.03*x.repeat
    })
    const best=xs=>xs.slice().sort((a,b)=>merit(b)-merit(a))[0]
    control[group]=best(fixed)
    search[group]=best([...modes,'previous'])
  }
  return {player,challenger,search,control}
}
export function predict(rows,heads,selection){
  return rows.map(t=>{
    const {i,seat}=t,group=t.results.base.win?'polish':'rescue'
    const live=choose(heads.players[selection.player],t),proposed=choose(heads.players[selection.challenger],t)
    const attempt=k=>trial(k,t,heads.search,heads.old)
    return {i,seat,live,proposed,group,search:attempt(selection.search[group]),control:attempt(selection.control[group])}
  })
}
export function compare(choices){
  const out={}
  for(const group of ['rescue','polish']){
    const xs=choices.filter(x=>x.group===group)
    const search=count(xs.map(x=>x.search)),control=count(xs.map(x=>x.control))
    const byMap=Array.from(Map.groupBy(xs,t=>t.i).values(),ts=>sum(ts,t=>+t.search.success-Number(t.control.success)))
    out[group]={search,control,more:sum(xs,t=>+(t.search.success&&!t.control.success)),
      less:sum(xs,t=>+(!t.search.success&&t.control.success)),
      mapGain:sum(byMap,v=>+(v>0)),mapLost:sum(byMap,v=>+(v<0))}
  }
  return out
}
