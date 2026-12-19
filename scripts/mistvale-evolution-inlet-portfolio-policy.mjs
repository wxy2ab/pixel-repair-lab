// Standalone inference. Each tree's split sample and its leaf-value
// sample are disjoint by map. No training examples are shipped.
import {look} from './mistvale-evolution-inlet-grid-view.mjs'
import {inspect} from './mistvale-evolution-inlet-pivot-view.mjs'
import {preview} from './mistvale-evolution-inlet-supply-view.mjs'

export const late=['guild','line'],early=['caravan','foundry']
export const arms=[...late,...early]
const fields=(x,names)=>names.split(' ').map(k=>x[k])
export function start(rule,race,x){
  if(x.round!==1||!['leaders','eliminate'].includes(rule)||!Number.isInteger(race)||race<0||race>=6)
    throw Error('Invalid opening')
  const v=[+(rule==='leaders'),...Array.from({length:6},(_,i)=>+(race===i)),
    ...fields(x,'players full city rich first actions trade train size gap team gold income cash capital known obstacles cover castle ranged heal sheltered free stock_wood stock_stone stock_gem stock_metal stock_crystal flow_wood flow_stone flow_gem flow_metal caravan_can caravan_trade foundry_can foundry_trade'),
    x.gold/(x.income+1),x.obstacles/(1+x.known),x.ranged/(1+x.sheltered)]
  if(!v.every(Number.isFinite))throw Error('Invalid opening feature')
  return v
}
export function draft(rule,race,invest,enlist,offers){
  const {x,stats:s}=enlist
  if(x.round!==5||x.players!==invest.players)throw Error('Not at the fifth turn')
  const v=[...start(rule,race,invest),
    ...fields(x,'team gold income cash capital free known obstacles cover ranged heal sheltered visible approach backup shooters direct stock_wood stock_stone stock_metal stock_gem stock_crystal'),
    x.team-invest.team,x.cash-invest.cash,x.income-invest.income,
    ...fields(s,'hall market academy heroes affordable shortfall cheapest injured walls medics shelteredBack restoredWall quick far powerNow enemyPower potionStock windStock'),
    s.walls/(1+x.team),s.shelteredBack/(1+x.ranged),s.restoredWall/(1+s.walls)]
  const metrics=late.map(k=>offers[k].metrics)
  for(const m of metrics){
    v.push(...fields(m,'cash cost used left free clear traded bodies guards medics shots screened sustained hp healing speed power pressured'),
      m.guards*(x.ranged-s.shelteredBack),m.medics*(s.walls-s.restoredWall),
      m.power/(1+Math.max(0,m.cost)),m.cash+x.income,m.cash-x.gold)
  }
  for(const k of ['cash','cost','bodies','guards','medics','shots','power','screened','sustained'])
    v.push(metrics[0][k]-metrics[1][k])
  if(!v.every(Number.isFinite))throw Error('Invalid proposal')
  return v
}
export function predict(forest,v){
  if(forest.width!==v.length||!forest.trees.length)throw Error('Model input width')
  const y=Array(forest.outputs).fill(0)
  for(let t of forest.trees){
    while(Array.isArray(t))t=v[t[0]]<=t[1]?t[2]:t[3]
    for(let j=0;j<y.length;j++)y[j]+=t.y[j]
  }
  return y.map(a=>a/forest.trees.length)
}
function pick(scores,menu,margin,offers){
  let best='base'
  for(let j=0;j<menu.length;j++){
    const k=menu[j]
    if(scores[j]>margin&&!offers?.[k].metrics.failed){best=k;margin=scores[j]}
  }
  return best
}
export function chooseOpen(model,rule,race,x){
  if(!model?.early||!x)return 'base'
  return pick(predict(model.early,start(rule,race,x)),early,model.margin)
}
export function chooseLate(model,rule,race,x,enlist,offers){
  if(!model?.late||!x||!enlist||!offers)return 'base'
  return pick(predict(model.late,draft(rule,race,x,enlist,offers)),late,model.margin,offers)
}
export function decide(model,t){
  const {rule,race,invest}=t
  const k=chooseOpen(model,rule,race,invest)
  return k!=='base'?k:chooseLate(model,rule,race,invest,t.enlist,t.offers)
}
export function launch(M,ctx,base,record,make,model){
  let invest,active=base,waiting=false
  return v=>{
    const {victory:rule,race}=v.config
    if(v.round===1&&!invest){
      invest=look(M,v,'invest')
      const k=chooseOpen(model,rule,race,invest)
      waiting=!!(invest&&model?.late&&k==='base')
      if(k!=='base')active=make(k)(M,ctx,base,record)
      record({stage:'portfolio',round:1,arm:k})
    }
    if(waiting&&v.round>=5){
      waiting=false
      if(v.round===5){
        const enlist=inspect(M,v),offers=enlist?preview(M,v):null
        const k=chooseLate(model,rule,race,invest,enlist,offers)
        if(k!=='base')active=make(k)(M,ctx,base,record)
        record({stage:'portfolio',round:5,arm:k})
      }
    }
    return active(v)
  }
}
