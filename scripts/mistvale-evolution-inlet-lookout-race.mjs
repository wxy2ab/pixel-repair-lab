// Compare two live executions at the same round. Probe the second only
// when enough budget is left to return to the first. Both probes count.
import {signal} from './mistvale-evolution-inlet-lookout-search.mjs'
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'

export function race({order,base,model},open,round){
  const cap=base.actions*2
  if(!Number.isSafeInteger(cap)||cap<=0||new Set(order.map(t=>t.k)).size!==order.length)throw Error('Invalid budget')
  let champion=base,spent=0,paired=false,swapped=false
  const queue=order.map(item=>({item,used:0})),log=[],best=[]
  function advance(q,target,ceiling=cap){
    const k=q.item.k
    while(spent<ceiling&&!q.done){
      if(champion.win&&q.point?.turn>champion.rounds){q.done=true;return}
      q.reader??=open(k)
      const {paid,point,y}=q.reader.advance(ceiling-spent)
      if(!Number.isSafeInteger(paid)||paid<1||paid>ceiling-spent)throw Error('Invalid charge')
      spent+=paid;q.used+=paid
      let event='cap',state
      if(y){
        if(y.actions!==q.used||point)throw Error('Unpaid terminal')
        q.done=true;event='done'
        if(improves(champion,y)){best.push(k);event='improved';champion=y}
      }else if(point){
        if(point.spent!==q.used||point.round<=(q.point?.turn??0))throw Error('Stale observation')
        state=q.point=signal(model,point);event='checkpoint'
        if(champion.win&&point.round>champion.rounds){q.done=true;event='late'}
      }else if(spent!==ceiling)throw Error('Unaccounted suffix')
      else if(spent!==cap)event='reserve'
      log.push({k,spent,paid,event,...(state?{state}:{})})
      if(state&&state.turn>=target)return
    }
  }
  try{
    if(queue.length>=2){
      const [a,b]=queue
      advance(a,round)
      // Keep the first branch's predicted cost to finish, plus a margin.
      // Neither actual duration nor eventual outcomes enter the cutoff.
      const reserve=Math.max(.18*base.actions,1.15*a.item.cost*base.actions-a.used)
      const ceiling=Math.floor(Math.min(cap-reserve,spent+base.actions*.62))
      if(!a.done&&a.point?.turn===round&&ceiling>spent+.05*base.actions){
        advance(b,round,ceiling)
        if(!b.done&&b.point?.turn===round){
          paired=true
          if(b.point.prob>a.point.prob+.03){
            swapped=true
            queue[0]=b;queue[1]=a
          }
        }
      }
    }
    for(const q of queue)advance(q,Infinity)
    return {spent,paired,swapped,best,log}
  }finally{for(const q of queue)q.reader?.close?.()}
}
