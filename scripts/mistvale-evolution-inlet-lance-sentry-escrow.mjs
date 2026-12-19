// Preserve each seat's original first-improvement search. Lend its
// unspent balance once that first improvement is certain. A paused suffix
// has a command count but NO result until it is fully paid for.
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {actions} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {choose} from './mistvale-evolution-inlet-lance-breakwater-duel-search.mjs'

export function pool(past,pair,read,shared=true){
  if(pair.length!==2||pair[0].b.hash!==pair[1].b.hash||pair[0].b.actions!==pair[1].b.actions||
    pair.some((t,k)=>t.seat!==k||t.order.length!==actions.length||new Set(t.order).size!==actions.length))
    throw Error('Invalid paired control')
  const quota=2*pair[0].b.actions
  let room=2*quota,common=0,sequence=0
  const slots=pair.map(({seat,x,b,offset,order})=>({seat,x,b,offset,order,current:b,log:[],best:[],
    paid:{},through:0,spent:0,remaining:quota,pending:null}))
  function step(t,protectedPhase){
    const budget=protectedPhase?t.remaining:room
    const {x,b,paid,offset,order,seat}=t,n=Object.keys(paid).length
    const name=t.pending?.name??(b.win?order[n]:choose(past,x,b,paid,budget,t.through,offset,'adaptive'))
    if(paid[name])throw Error('Already searched')
    const start=actions.find(v=>v.name===name).start
    const cut=start===1?0:offset[start]
    if(!Number.isSafeInteger(cut)||cut<0||cut>=b.actions)throw Error('Invalid prefix')
    const before=t.through
    const virtual=Math.min(budget,Math.max(0,cut-before))
    t.through+=virtual
    const prefix=shared?Math.max(0,t.through-common):virtual
    common=Math.max(common,t.through)
    const left=budget-virtual,done=t.pending?.done??0
    // The reader is resumable. It can only charge the unexecuted suffix.
    const {cost,y}=left?read(seat,name,cut,done,left):{cost:0}
    if(!Number.isSafeInteger(cost)||cost<0||cost>left||
      (y?cost===0||cut+done+cost!==y.actions:cost!==left))throw Error('Invalid metering')
    t.spent+=prefix+cost
    room-=prefix+cost
    if(protectedPhase)t.remaining-=virtual+cost
    if(room<0||t.remaining<0)throw Error('Exceeded quota')
    const hit=y&&strict(t.current,y)
    t.log.push({seq:sequence++,name,phase:protectedPhase?'original':'donated',prefix,virtual,
      paid:cost,continued:done,status:y?hit?'hit':'miss':'cap'})
    t.pending=y?null:{name,done:done+cost}
    if(y)t.paid[name]=y
    if(hit){t.best.push(name);t.current=y}
  }
  const open=t=>Object.keys(t.paid).length<actions.length
  for(const t of slots)while(t.remaining&&open(t)&&!t.best.length)step(t,true)
  // No pending job is discarded. Finish missing first wins first, then
  // revisit successful routes, giving the cheaper original run priority.
  while(room>0){
    const t=slots.filter(open).sort((a,b)=>a.best.length-b.best.length||
      +a.current.win- +b.current.win||a.spent-b.spent||a.seat-b.seat)[0]
    if(!t)break
    step(t,false)
  }
  return slots.map(({log,best,spent,pending})=>({log,best,spent,pending}))
}
