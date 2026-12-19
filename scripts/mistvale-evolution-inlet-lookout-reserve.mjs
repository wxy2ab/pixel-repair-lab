// A pause requires both a weak observation and room for a whole second
// branch. Finish that alternative before resuming the paused iterator.
// One interruption per seat. Routes are never discarded for a low score.
import {improves} from './mistvale-evolution-inlet-shoal-policy.mjs'
import {signal} from './mistvale-evolution-inlet-lookout-search.mjs'

export function allow(c,base,active,next,p,remaining){
  if(!next||p.turn<10||p.spent<.13*base.actions)return false
  if(remaining<base.actions*next.cost*.8)return false
  const time=Math.max(.08,active.cost-p.spent/base.actions)
  const pressure=next.p/(.25+next.cost)
  const hold=active.p*Math.max(.1,p.prob*c.n)/(.25+time)
  // In a win, equal round and loss counts are not enough. Do not wait
  // for the finish if the current branch is already over the deadline.
  return p.prob*c.n<.7&&hold<pressure
}
export function reserve({c,base,order,model},open){
  const cap=2*base.actions
  if(!Number.isSafeInteger(cap)||cap<=0||new Set(order.map(t=>t.k)).size!==order.length)throw Error('Invalid budget')
  const queue=order.map(item=>({item,used:0})),best=[],log=[]
  let spent=0,champion=base,swapped=false
  const handles=[]
  try{
    while(queue.length&&spent<cap){
      const current=queue[0],k=current.item.k
      if(champion.win&&current.turn>champion.rounds){queue.shift();continue}
      if(!current.reader){
        current.reader=open(k)
        handles.push(current.reader)
      }
      const {paid,point,y}=current.reader.advance(cap-spent)
      if(!Number.isSafeInteger(paid)||paid<=0||paid>cap-spent)throw Error('Overdraft')
      spent+=paid;current.used+=paid
      let event='cap',value
      if(y){
        if(point||y.actions!==current.used)throw Error('Unpaid terminal')
        queue.shift()
        event='done'
        if(improves(champion,y)){
          best.push(k);champion=y;event='improved'
        }
      }else if(point){
        if(point.spent!==current.used||point.round<=(current.turn??0))throw Error('Stale point')
        current.turn=point.round;value=signal(model,point)
        event='checkpoint'
        if(champion.win&&point.round>champion.rounds){queue.shift();event='late'}
        else if(!swapped&&allow(c,base,current.item,queue[1]?.item,value,cap-spent)){
          swapped=true
          queue.splice(0,2,queue[1],current)
          event='pause'
        }
      }else if(spent!==cap)throw Error('Missing receipt')
      log.push({k,paid,spent,event,...(value?{point:value}:{})})
    }
    return {spent,best,log,swapped}
  }finally{for(const h of handles)h.close?.()}
}
