import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {active,position,depth} from './mistvale-evolution-inlet-lance-merlin-halt.mjs'
export const create=()=>({gate:{},stop:{},search:{},dry:0,rotations:0,seen:0})
const utility=(b,y)=>+y.win- +b.win-.18*(+y.timeout- +b.timeout)+
  .1*(y.win&&b.win?+strict(b,y)- +strict(y,b):0)
function add(t,keys,value,bill=1){
  for(const key of keys){
    const r=t[key]??={n:0,value:0}
    r.value+=value;r.n+=bill
  }
}
const contexts=(r,k)=>['all',r.players,r.goal].map(z=>[+r.b.win,z,k].join('/'))
export function bid(s,r,events){
  const queue=[]
  for(let k=2;k<events.length;k++)queue.push(k)
  const score=k=>contexts(r,k).reduce((n,key)=>{
    const entry=s.search[key]
    return n+(1+(entry?.value??0))/(5+(entry?.n??0))
  },0)
  queue.sort((a,b)=>score(b)-score(a)||a-b)
  const explore=s.dry>=3&&queue.length>1
  if(explore){
    const k=2+s.rotations%queue.length
    queue.unshift(...queue.splice(queue.indexOf(k),1))
  }
  const selected=depth(s,events)
  return {queue,explore,selected,auto:active(s,r.players,r.goal)?selected:0}
}
export function teach(s,r,events,p,ys){
  if(!events.length)return
  for(let i=0;i<=events.length;i++)if(!ys[i]?.actions)throw Error('Missing stopping depth')
  const n=r.players,g=r.goal
  add(s.gate,['all','n/'+n,g,n+'/'+g],utility(r.b,ys[p.selected]))
  for(let k=1;k<events.length;k++){
    // Compare the terminal with the actual same prefix, once after
    // exactly one further intervention and once after continued play.
    const local=utility(ys[k],ys[k+1]),tail=utility(ys[k],ys[events.length])
    add(s.stop,position(events[k-1],k),.55*local+.45*tail)
  }
  for(const k of p.queue){
    const y=ys[k]
    add(s.search,contexts(r,k),+strict(r.b,y),Math.min(6,y.actions/r.b.actions))
  }
  if(p.explore)s.rotations++
  if(p.queue.length)s.dry=strict(r.b,ys[p.queue[0]])?0:s.dry+1
  s.seen++
}
