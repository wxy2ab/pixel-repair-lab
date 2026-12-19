import {entries} from './mistvale-evolution-inlet-lance-harbor-policy.mjs'
import {observe,menu,vector} from './mistvale-evolution-inlet-lance-delay-policy.mjs'
import {scale,advance,select,credit,exportPolicy} from './mistvale-evolution-inlet-lance-delay-learn.mjs'
import {better,update} from './mistvale-evolution-inlet-lance-market-learn.mjs'
import {effects,augmented,evaluate} from './mistvale-evolution-inlet-lance-harbor-effect.mjs'
export const modes=['board','shared','wide','blend','both','veto','agree']
function ridge(stats,single=false,penalty=12){
  const n=stats.keys.length+1,zeros=()=>Array(n).fill(0)
  const C=zeros().map((_,i)=>zeros().map((_,j)=>i===j?1/(i?n*penalty:100):0))
  return {stats,C,w:single?zeros():entries(menu,zeros),count:0}
}
export function init(rows){
  const data=rows.filter(t=>t.view.now&&t.x)
  const shared=data.flatMap(({view,x})=>Object.values(effects(view,x)))
  return {board:ridge(scale(data.map(t=>observe(t.view)),'joint')),
    wide:ridge(scale(data.map(t=>augmented(t.view,t.x)),'joint')),
    shared:ridge(scale(shared,'rules'),true,15),
    credit:entries(modes,()=>({wins:0,losses:0,timeouts:0,changes:0}))}
}
export const exportPlayer=(s,pick=select(s.credit))=>({pick,board:exportPolicy(s.board),wide:exportPolicy(s.wide),
  shared:{...s.shared.stats,w:s.shared.w.slice()}})
const advantage=(a,b)=>+a.win- +b.win-.18*(+a.timeout- +b.timeout)+
  .025*(a.win&&b.win?+better(b,a)- +better(a,b):0)
export function teach(s,{view:v,x},labels,record,w=3/v.c.n){
  if(!x||!v.now)return
  for(const a of menu)if(typeof labels[a]?.win!=='boolean')throw Error('Missing alternative')
  if(record)for(const k of modes){
    const alt=record[k]
    if(alt!==v.incumbent)credit(s.credit[k],labels[v.incumbent],labels[alt])
  }
  const values=entries(menu,a=>menu.reduce((t,b)=>t+advantage(labels[a],labels[b]),0)/3)
  advance(s.board,observe(v),values,w)
  advance(s.wide,augmented(v,x),values,w)
  const q=effects(v,x)
  for(const a of menu)update(s.shared,vector(s.shared.stats,q[a]),values[a],w)
}
export function predict(player,{view:v,x}){
  const q=evaluate(player,v,x),keep=v.incumbent
  const routes={keep,...(q?.routes??entries(modes,()=>keep))}
  routes.auto=routes[player.pick]
  return {routes,scores:q?.scores??null}
}
