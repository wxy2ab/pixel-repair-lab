// Browser-safe. This module accepts only own faction, published rules and
// the public snapshot for the *current* decision. No trace or result API.
export const routes=['base','guild','line','caravan','foundry']
export function publicTerms(x,rule,race,kind){
  if(!x||![1,2,3,4].includes(x.actions)||!Number.isInteger(race)||race<0||race>5)
    throw Error('Incomplete public position')
  const tight=Number(x.actions===1),last=Number(rule==='leaders')
  const k=['all','turn/'+tight,'win/'+last,'turnWin/'+tight+last]
  if(kind==='quota')return k
  k.push('army/'+race,'armyWin/'+race+last,'armyTurn/'+race+tight,'limit/'+x.actions,
    'players/'+x.players,'supply/'+x.rich,'mode/'+x.city,'fog/'+(x.full?2:x.fog))
  if(kind==='army')return k
  k.push('trade/'+x.trade,'train/'+x.train,'income/'+Math.min(4,Math.floor(x.income/5)),
    'funds/'+Math.min(4,Math.floor(x.gold/10)),'free/'+Math.min(3,x.free),
    'pressure/'+Number(x.approach<=2)+Number(x.backup<=3),
    'walls/'+Number(x.sheltered>0)+Number(x.heal>0),'range/'+Number(x.ranged>=3),
    'timing/'+x.first,'visible/'+Number(x.visible>0),'team/'+Number(x.team>=7),
    'safety/'+Number(x.direct>0)+Number(x.shooters>0),'open/'+Number(x.obstacles>=6),
    'stock/'+Number(x.stock_gem>=2)+Number(x.stock_wood>=7)+Number(x.stock_metal>=3))
  return k
}
export function prices(head,x,rule,race){
  const keys=publicTerms(x,rule,race,head.kind)
  const out={base:0}
  for(const a of head.arms){
    let score=0
    for(const k of keys)score+=head.weights[k]?.[a]??0
    out[a]=score
  }
  return out
}
export function best(prices,arms){
  let winner=arms[0]
  for(const a of arms)if(prices[a]>prices[winner])winner=a
  return winner
}
export function openPlan(model,x,rule,race){
  if(!x)return 'base'
  const head=model.open
  const p=prices(head,x,rule,race)
  const arm=best(p,['base',...head.arms])
  if(p[arm]<=model.margin)return 'base'
  return arm
}
export function draftPlan(model,x,rule,race){
  if(!x)return 'base'
  const p=prices(model.draft,x,rule,race)
  const a=best(p,['base','guild','line'])
  return p[a]>model.margin?a:'base'
}
export function selectPlan(model,t){
  const a=openPlan(model,t.invest,t.rule,t.race)
  if(a==='base'&&model.defer)return draftPlan(model,t.enlist,t.rule,t.race)
  return a
}
export function driverFor(model,look,build,base,record){
  // A deferred plan invokes exactly the same controller as the baseline
  // until round five. No future observation is available on the first turn.
  let driver,wait=false
  return v=>{
    if(!driver){
      if(v.round!==1)return base(v)
      const {race,victory}=v.config
      const x=look(v,'invest')
      const arm=openPlan(model,x,victory,race)
      record({stage:'purse',window:'invest',arm,x,race,rule:victory})
      wait=arm==='base'&&model.defer
      driver=arm==='base'?base:build(arm)
    }
    if(wait&&v.round>=5){
      wait=false
      if(v.round===5){
        const {race,victory}=v.config
        const x=look(v,'enlist')
        const arm=draftPlan(model,x,victory,race)
        record({stage:'purse',window:'enlist',arm,x,race,rule:victory})
        if(arm!=='base')driver=build(arm)
      }
    }
    return driver(v)
  }
}
