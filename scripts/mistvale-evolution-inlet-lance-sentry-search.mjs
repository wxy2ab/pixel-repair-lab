// Offline optimization only. The two parent records must refer to the very
// same complete trajectory. Different candidate orders NEVER share a suffix.
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {actions} from './mistvale-evolution-inlet-ferry-lineup.mjs'
import {choose} from './mistvale-evolution-inlet-lance-breakwater-duel-search.mjs'

export const rules=['alternate','common','rescue','forecast']
const total=(a,f)=>a.reduce((s,t)=>s+f(t),0)
const cut=(s,start)=>start===1?0:s.offset[start]
const logRatio=(a,b)=>Math.abs(Math.log((1+a)/(1+b)))
// Condition the next attempt on what was actually observed. A timed-out
// or uncompleted alternative cannot stand in for a free label.
function forecast(past,s,room,through){
  const keys=['late','nearEnemy','thirdEnemy','behind','wall','join','one','reserve','together','bowCover','enemyPower','lead','exposed']
  const {b,f,paid,offset}=s,done=Object.keys(paid)
  const w=past.map(t=>{
    const dist=total(keys,k=>Math.min(1,(f[k]-t.f[k])**2))
    let score=Math.exp(-dist*.4-logRatio(b.actions,t.b.actions)-.6*logRatio(b.rounds,t.b.rounds))*
      (f.city===t.f.city?1:.4)*(b.win===t.b.win?1:.08)
    let champ=t.b
    for(const k of done){
      const q=t.ys[k]
      score*=(paid[k].win===q.win?1:.3)*Math.exp(-.6*logRatio(q.actions,paid[k].actions))
      if(strict(champ,q))champ=q
    }
    return {score,t,champ}
  })
  const n=total(w,v=>v.score)
  let best=-1,name
  for(const a of actions){
    if(paid[a.name])continue
    const credit=Math.min(cut({offset},a.start),through)
    let wins=.24,spent=Math.min(b.actions,room)*1.5
    for(const {score,t,champ} of w){
      const y=t.ys[a.name]
      const cost=Math.max(1,y.actions*(b.actions/t.b.actions)**.35-credit)
      wins+=score*Number(strict(champ,y))*Math.min(1,(room/cost)**3)
      spent+=score*Math.min(room,cost)
    }
    const merit=wins/(n+1.5)/Math.max(1,spent/(n+1.5))**.72
    if(merit>best){best=merit;name=a.name}
  }
  return name
}
export function allocate(past,both,rule,reader){
  if(!rules.includes(rule)||both.length!==2||both[0].b.hash!==both[1].b.hash||
    both[0].b.actions!==both[1].b.actions||both.some((t,k)=>t.seat!==k))
    throw Error('Expected the two seats of one control')
  const common=rule!=='alternate',cap=4*both[0].b.actions
  const slots=both.map(({b,x,f,offset,seat})=>({b,x,f,offset,seat,best:[],spent:0,paid:{},log:[],current:b,through:0}))
  let through=0,room=cap,attempt=0
  while(room>0){
    const candidates=slots.filter(t=>t.log.length<actions.length)
    if(!candidates.length)break
    // Rescue mode keeps searching the failed seat up to the first win.
    // Other rules prioritize a first improvement on either seat, then
    // revisit the least explored seat. No result from another policy.
    const priority=t=>[Number(t.best.length>0),
      rule==='rescue'?+t.current.win:0,t.log.length,+t.current.win,t.spent,t.seat]
    const order=(a,b)=>{
      const A=priority(a),B=priority(b)
      for(const [i,x] of A.entries())if(x!==B[i])return x-B[i]
      return 0
    }
    const s=candidates.sort(order)[0],covered=common?through:s.through
    const name=rule==='forecast'?forecast(past,s,room,covered):
      choose(past,s.x,s.b,s.paid,room,covered,s.offset,'adaptive')
    if(s.paid[name])throw Error('Duplicate charge')
    const offset=cut(s,actions.find(a=>a.name===name).start)
    if(!Number.isSafeInteger(offset)||offset<0||offset>=s.b.actions)throw Error('Invalid cut')
    const prefix=Math.min(room,Math.max(0,offset-covered))
    through=Math.max(through,offset)
    s.through=Math.max(s.through,offset)
    room-=prefix
    const {paid,y}=room?reader(s.seat,name,offset,room):{paid:0}
    if(!Number.isSafeInteger(paid)||paid<0||paid>room||
      (y?paid<=0||paid+offset!==y.actions:paid!==room))throw Error('Invalid charge or cutoff')
    s.spent+=prefix+paid
    room-=paid
    const hit=y&&strict(s.current,y)
    s.log.push({attempt:attempt++,name,prefix,paid,status:y?hit?'hit':'miss':'cap'})
    if(!y)break
    s.paid[name]=y
    if(hit){s.best.push(name);s.current=y}
  }
  if(total(slots,s=>s.spent)!==cap-room)throw Error('Pool mismatch')
  return slots.map(({spent,log,best})=>({spent,log,best}))
}
