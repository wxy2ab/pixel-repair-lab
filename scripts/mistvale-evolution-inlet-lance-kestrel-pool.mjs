// One terminal at a time. No outcome or true command count is visible
// during selection. Only completed common controls may fan out to other seats.
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {menu} from './mistvale-evolution-inlet-lance-kestrel-policy.mjs'
import {validate} from './mistvale-evolution-inlet-lance-kestrel-schedule.mjs'
const equal=(p,q)=>['hash','actions','rounds','winner','timeout'].every(k=>p[k]===q[k])
function setup({id,offers,read}){
  const n=offers.length
  const rows=offers.map(({seat,b,incumbent,quotes,c},k)=>{
    validate(b,k,n)
    if(seat!==k||c.n!==n||quotes.length!==4||!menu.includes(incumbent)||
      new Set(quotes.map(q=>q.arm)).size!==4||quotes.some(t=>t.arm===incumbent||
      !menu.includes(t.arm)||!Number.isFinite(t.priority)||t.priority<=0||!Number.isFinite(t.cost)||t.cost<=0))
      throw Error('Malformed quotes')
    return {seat,b,incumbent,best:b,bestArm:incumbent,results:{},hits:0}
  })
  const state={id,cap:rows.reduce((s,t)=>s+2*t.b.actions,0),spent:0,rows,calls:[],shared:0}
  const attempts=rows.map(()=>0)
  function accept(k,a,y,paid,from){
    const t=rows[k]
    if(t.incumbent===a||t.results[a])throw Error('Duplicate branch')
    validate(y,k,n)
    t.results[a]=y
    const hit=strict(t.best,y)
    if(hit){t.best=y;t.bestArm=a;t.hits++}
    state.calls.push({k,a,paid,from,hit})
  }
  function share(k,b,prepaid){
    for(const r of rows){
      if(r.incumbent==='base'){
        if(!equal(r.b,b))throw Error('Conflicting originals')
      }else if(r.seat!==k){
        const y=read.base(r.seat,k,prepaid)
        if(!equal(y,b))throw Error('Conflicting controls')
        accept(r.seat,'base',y,0,k);state.shared++
      }
    }
  }
  const original=rows.find(t=>t.incumbent==='base')
  if(original)share(original.seat,original.b,true)
  function bid(room,mode,explore){
    let chosen,high=-Infinity
    for(const [k,t] of rows.entries()){
      const options=offers[k].quotes,used=Object.keys(t.results).length
      for(const [j,q] of options.entries()){
        if(t.results[q.arm]||q.arm==='base'&&k!==0)continue
        const coverage=q.arm==='base'?offers.reduce((s,p)=>s+p.quotes.find(u=>u.arm==='base').priority,0):q.priority
        const priority=coverage*Math.min(1,room/q.cost)**2/(1+.19*used)
        let value=priority
        if(mode==='rescue'&&!t.best.win)value*=1.45
        if(mode==='even'||mode==='rescue'||mode==='refine'||mode==='repeat'){
          value*=Math.sqrt((state.cap/2+1)/(state.spent+state.cap/4+1))
          if(!attempts[k])value*=1.35
        }
        if(!state.spent&&explore>=0&&k===explore%n&&j===explore%4)value+=1
        if(t.hits){
          // A costly early victory is a candidate for a cleaner line.
          // An already fast, lossless victory is hard to improve again.
          const roomToImprove=(t.best.losses===0?.25:.55)+.35*Math.min(1,t.best.rounds/32)
          if(mode==='refine'||mode==='repeat')value*=roomToImprove*(mode==='repeat'?.8:.42)
          else value-=4
        }
        if(value>high){high=value;chosen={k,a:q.arm,priority,value,improved:t.hits>0}}
      }
    }
    return chosen
  }
  function execute({k,a},room){
    const {cost,y}=read.pay(k,a,room)
    if(!Number.isSafeInteger(cost)||cost<1||cost>room||(!y?cost!==room:y.actions!==cost))throw Error('Invalid charge')
    state.spent+=cost
    attempts[k]++
    if(!y)state.calls.push({k,a,paid:cost,cut:true})
    else{
      accept(k,a,y,cost,null)
      if(a==='base')share(k,y,false)
    }
    return cost
  }
  return {state,bid,execute}
}
export const modes=['local','round','even','value','rescue','refine','repeat']
export function pool(items,mode,explore=-1){
  if(!items.length||!modes.includes(mode)||new Set(items.map(t=>t.id)).size!==items.length)
    throw Error('Invalid pool')
  const c=items[0].offers[0].c
  if(items.some(t=>t.offers.some(p=>p.c.n!==c.n||p.c.goal!==c.goal)))throw Error('Different scenarios')
  const list=items.map(setup)
  const cap=list.reduce((s,t)=>s+t.state.cap,0)
  const timeline=[]
  let spent=0
  while(spent<cap){
    let target,offer,high=-Infinity
    for(const u of list){
      const {state:s}=u
      const room=mode==='local'?s.cap-s.spent:cap-spent
      if(!room)continue
      const q=u.bid(room,mode,explore)
      if(!q)continue
      // Every active board gets a first trial before any board gets a
      // second. Strictly improved seats can return after the first pass.
      let value=q.value
      if(mode==='round')value=-s.spent/s.cap-10*(+q.improved)
      if(!s.spent)value+=100
      if(value>high){target=u;offer=q;high=value}
    }
    if(!target)break
    const s=target.state,room=mode==='local'?s.cap-s.spent:cap-spent
    const cost=target.execute(offer,room)
    timeline.push([s.id,offer.k,offer.a,cost])
    spent+=cost
  }
  if(spent>cap||list.some(t=>t.state.calls.reduce((s,a)=>s+a.paid,0)!==t.state.spent))
    throw Error('Broken budget')
  return {cap,spent,timeline,boards:list.map(t=>t.state)}
}
export function stats(board){
  const out={hits:0,rescued:0,polished:0,again:0,spent:board.spent,cap:board.cap,
    cuts:0,wasted:0,complete:0,shared:board.shared}
  for(const t of board.rows){
    if(!t.hits)continue
    out.hits++;out.again+=t.hits-1
    if(t.b.win)out.polished++
    else out.rescued++
  }
  for(const t of board.calls){
    if(t.cut){out.cuts++;out.wasted+=t.paid}
    else if(t.paid)out.complete++
  }
  return out
}
