// Portable, seat-relative public policy. R1 never requires a shadow view.
export const recruit=['base','guild','line'],production=['caravan','foundry']
export const menu=[...recruit,...production],first=['wait',...production]
export const initial=a=>recruit.includes(a)?'wait':a
export const deferred=a=>recruit.includes(a)?a:'base'
export const keyed=(xs,f)=>Object.fromEntries(xs.map((a,i)=>[a,f(a,i)]))

// Costs of the first market and quarry, in replacement gold, after
// reserving a hall. The sales spread matters with a trade quota.
export function economics(c,x){
  const stock=k=>x['shop_stock_'+k],flow=k=>x['shop_flow_'+k]
  const missing=(wood,stone,gem)=>[['wood',wood],['stone',stone],['gem',gem]]
    .reduce((s,[k,v])=>s+Math.max(0,v-stock(k))*x['shop_buy_'+k],0)
  const spare=x.shop_gold-x.shop_cheap,credit=x.shop_income+2
  const market=missing(5,4,1),quarry=missing(7,7,1)
  const reserve=x.shop_heroPrice+Math.max(0,x.shop_cheap-x.shop_income)
  const shortage=reserve+market-x.shop_gold
  const exposure=x.nearPath/Math.max(1,x.army_speed)-x.shop_slots*.25
  const out=[+(shortage>0),+(shortage>2*credit),+(market>spare),+(quarry>spare),
    +(stock('gem')+flow('gem')>=2),+(exposure<4),+(x.shop_slots<=2),
    +(x.army_healing>0),+(x.army_shielded<x.army_ranged),+(x.army_quick>0)]
  if(![spare,market,quarry,credit,reserve,exposure].every(Number.isFinite))throw Error('Missing economic inputs')
  return out.join('')
}
export function keys(c,x,t){
  const g=c.goal==='leaders'?'L':'E',d=c.n===2?'D':'M',k=c.slots===1?1:2
  const h=+(c.fog==='all'),f=c.fog==='off'?0:h?2:1
  const e=economics(c,x)
  const z=t??x,seen=+(z.enemy_n>0),gap=+(z.eta<3)
  const weak=+(z.army_front+z.army_shielded<z.army_ranged)
  const risk=+(z.matrix_danger>0||z.matrix_adverse>z.matrix_favorable)
  const fast=+(x.nearPath<=24),close=+(x.nearMeet<4)
  const bins=[
    '*',g+k,'size'+d+k,g+d+k,g+'.'+c.n+k,g+k+':f'+f,
    'town'+k+c.rich+c.city,'race'+k+c.race,'lead'+g+c.first+k,'cap'+k+c.trade+c.build,
    g+k+'r'+c.rich,g+k+'t'+c.city,g+d+':'+c.race,
    'mist'+d+f+k,'time'+g+fast+close,'def'+g+weak+e[7],
    'hold'+k+e.slice(0,3),'mine'+k+e.slice(3,5),
    'expo'+g+e.slice(5,7),'roles'+k+e.slice(7),
    'land'+g+(+(z.contactCover>.18))+(+(z.terrain_goodMeeting>=1)),
    'post'+g+seen+gap+risk
  ]
  if(t){
    const cash=+(t.shop_gold>=t.shop_heroPrice+t.shop_cheap)
    bins.push('army'+g+weak+(+(t.army_healing>0)),'cover'+d+risk+(+(t.matrix_isolated>0)),
      'cost'+k+cash+(+(t.shop_slots>0)),'reserve'+g+cash+(+(t.shop_gold>x.shop_gold)),
      'sight'+d+seen+(+(t.enemy_n>x.enemy_n)),'press'+g+gap+(+(t.army_lordHp<x.army_lordHp)))
  }
  return bins
}
export const configs={
  hold:['hold','hold'],rules:['rules','hold'],field:['field','hold'],
  observe:['hold','field'],route:['field','field'],cautious:['safe','safe'],
  flexible:['blend','blend'],reserve:['wait','field'],base:['base','base']
}
export function vote(table,options,ks,anchor,method){
  if(method==='hold')return anchor
  if(method==='wait'||method==='base')return method
  const source=options.indexOf(anchor)
  if(source<0)throw Error('Invalid incumbent')
  const score=keyed(options,()=>0)
  const keep=method==='safe'?.045:.018
  for(const [j,k] of ks.entries()){
    const bucket=table[k]
    if(!bucket||method==='rules'&&j>13)continue
    const factor=j===0?.045:j===1?.17:j===3?.15:j<14?.056:.053
    for(const [i,a] of options.entries()){
      if(i===source)continue
      const v=bucket[source*3+i]
      if(!v)continue
      const [n,delta,late,drop]=v
      score[a]+=factor*(delta-.22*late-(method==='safe'?.18:0)*drop)/(n+(method==='blend'?44:20))
    }
  }
  let pick=anchor,top=keep
  for(const a of options){
    if(!Number.isFinite(score[a]))throw Error('Bad opening score')
    if(score[a]>top){pick=a;top=score[a]}
  }
  return pick
}
export function begin(model,{c,x,incumbent},name=model.pick[c.n]){
  if(!c.slots||!x||!menu.includes(incumbent))return incumbent
  const a=vote(model.early,first,keys(c,x),initial(incumbent),configs[name][0])
  return a==='wait'?deferred(incumbent):a
}
export function finish(model,v,arm,name=model.pick[v.c.n]){
  if(!recruit.includes(arm)||!v.c.slots||!v.x||!v.now)return arm
  return vote(model.late,recruit,keys(v.c,v.x,v.now),arm,configs[name][1])
}
export function decide(model,v){
  return finish(model,v,begin(model,v))
}
