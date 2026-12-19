// A completed game can be reopened later on its winning line. A failed line
// is retained too, so the search can change an earlier decision on retry.
import {scan} from './mistvale-evolution-fork-source.mjs'
import {hero} from './mistvale-evolution-fork-hero.mjs'
import {formation} from './mistvale-evolution-fork-formation.mjs'
import {push} from './mistvale-evolution-fork-push.mjs'
import {state} from './mistvale-evolution-fork-points.mjs'
import {predict} from './mistvale-evolution-fork-learn.mjs'
import {better} from './mistvale-evolution-relay-learn.mjs'
import {digest} from './mistvale-v13-auto-jobs.mjs'

export const pathKey=chain=>digest(chain.map(({point,arm})=>[point.offset,point.options[arm]]))
export function bestIndex(list){
  let top=0
  for(let j=1;j<list.length;j++){
    const a=list[j].result,b=list[top].result
    if(a.win?better(a,b):!b.win&&(a.timeout!==b.timeout?!a.timeout:a.rounds>b.rounds))top=j
  }
  return top
}
function proposals(M,record,parent,tried,table,step){
  const choices=[],start=parent.chain.at(-1)?.point.round??0
  const seen=new Set(),limits={advance:0,purchase:0}
  scan(record,({offset,round,first,view,action})=>{
    if(round<=start||!view.units.some(u=>!u.side&&u.type==='leader'))return
    function offer(kind,options,features){
      const point={kind,offset,round,original:action,context:state(M,view),features,options}
      let offered=false
      for(const arm of Object.keys(options)){
        const chain=[...parent.chain,{point,arm}]
        const key=pathKey(chain)
        if(tried.has(key))continue
        const estimate=predict(table,parent.result.win,point,arm)
        const draw=parseInt(digest([step,key]).slice(0,8),16)/2**32
        const priority=estimate.priority+.025*draw
        choices.push({point,arm,key,estimate,priority,draw})
        offered=true
      }
      if(offered){limits[kind]++;seen.add(kind+round)}
    }
    if(first&&limits.advance<3){
      const plan=push(M,view)
      if(plan){
        const trio=plan.orders.map(t=>t.action)
        offer('advance',{duo:trio.slice(0,2),trio},plan)
      }
    }
    if(action.kind==='recruit'&&limits.purchase<3&&!seen.has('purchase'+round)){
      const h=hero(M,M.v4Visible(view),action)
      const f=formation(M,view,action)
      if(h||f){
        const options={},features={}
        if(h){options.hero=[h.action];features.hero=h.features}
        if(f){options.formation=[f.action];features.formation=f.features}
        offer('purchase',options,features)
      }
    }
  },['turn','recruit'])
  return choices
}
export function choose(M,history,load,table,step){
  const top=bestIndex(history),won=history[top].result.win
  // Try the current best, revisit a novel loss on stalls, then allow a
  // rewind to the original game. Never throw away a previous victory.
  const tail=history.map((t,i)=>i).reverse()
  const parents=won?[top,0,...tail]:step%3===0?[0,top,...tail]:[top,...tail]
  const tried=new Set(history.map(t=>pathKey(t.chain)))
  for(const parent of new Set(parents)){
    const record=load(history[parent])
    const moves=proposals(M,record,history[parent],tried,table,step)
    if(!moves.length)continue
    const explore=step%4===0
    moves.sort((a,b)=>explore?b.draw-a.draw:b.priority-a.priority)
    const queue=moves.map(({point,arm,key,estimate,priority})=>({arm,key,round:point.round,...estimate,priority}))
    const {point,arm}=moves[0]
    return {record,parent,explore,queue,point,arm,chain:[...history[parent].chain,{point,arm}]}
  }
  return null
}
