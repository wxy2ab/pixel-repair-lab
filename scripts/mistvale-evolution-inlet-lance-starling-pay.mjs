// The only terminal label shared across seats is the exact native
// all-V13.12 control. Never infer it from a similar non-baseline route.
import {arms} from './mistvale-evolution-inlet-lance-starling-policy.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
const sum=(a,f)=>a.reduce((s,t)=>s+f(t),0)
function valid(y,k,n){
  return Number.isSafeInteger(y.actions)&&y.actions>0&&Number.isSafeInteger(y.rounds)&&y.rounds>0&&
    Number.isSafeInteger(y.losses)&&y.losses>=0&&(y.winner===null?y.timeout:Number.isInteger(y.winner)&&y.winner>=0&&y.winner<n)&&
    typeof y.win==='boolean'&&typeof y.timeout==='boolean'&&y.win===(y.winner===k)&&!(y.win&&y.timeout)&&!!y.hash
}
export const methods=['serial','share','price','rescue']
export function simulate(parents,mode,read){
  const n=parents.length
  if(!methods.includes(mode)||n<3||n>4)throw Error('Invalid multi-seat experiment')
  const work=parents.map(({seat,incumbent,b,rank},k)=>{
    if(seat!==k||!arms.includes(incumbent)||rank.length!==4||
      new Set(rank.map(t=>t.arm)).size!==4||rank.some(t=>!arms.includes(t.arm)||t.arm===incumbent||
      !Number.isFinite(t.value)||!Number.isFinite(t.cost)||t.cost<=0)||!valid(b,k,n))throw Error('Invalid alternatives')
    return {seat,b,incumbent,rank,results:{},best:b,bestArm:incumbent,hits:0,jobs:0}
  })
  const cap=sum(work,t=>t.b.actions*2),calls=[]
  let spent=0,shared=0,basePaid=false
  function accept(t,arm,y,from){
    const {seat,results}=t
    if(results[arm]||arm===t.incumbent||!valid(y,seat,n))throw Error('Invalid returned label')
    results[arm]=y
    const hit=strict(t.best,y)
    if(hit){t.best=y;t.bestArm=arm;t.hits++}
    if(from!==null){shared++;calls.push({seat,arm,from,paid:0,hit})}
    return hit
  }
  function expose(seat){
    if(basePaid)throw Error('Double charge for base')
    basePaid=true
    // One receipt carries all seat-specific loss totals. The reader has
    // to authenticate this common physical trajectory before sharing it.
    for(const t of work){
      if(t.seat===seat||t.incumbent==='base')continue
      const y=read.control(t.seat,seat)
      const b=work[seat].incumbent==='base'?work[seat].b:work[seat].results.base
      if(y.hash!==b.hash||y.actions!==b.actions||y.winner!==b.winner||y.rounds!==b.rounds||
        y.timeout!==b.timeout)throw Error('Unrelated control')
      accept(t,'base',y,seat)
    }
  }
  const common=mode!=='serial',initial=work.find(t=>t.incumbent==='base')
  if(common&&initial)expose(initial.seat)
  while(spent<cap){
    let selected,offer,top=-Infinity
    const room=cap-spent
    for(const t of work){
      const a=t.rank.find(q=>!t.results[q.arm])
      if(!a)continue
      let score=-t.jobs
      if(mode==='price'||mode==='rescue'){
        const ratio=Math.min(1,room/a.cost)
        const copy=a.arm==='base'&&!basePaid?n:1
        score=a.value*copy*ratio**2/(Math.max(1,a.cost)**.45*(1+.25*t.jobs))
        if(mode==='rescue'&&!t.best.win)score+=1
      }
      if(t.hits)score-=10
      if(score>top){top=score;selected=t;offer=a}
    }
    if(!selected)break
    const t=selected,{seat}=t,{arm}=offer
    const {cost,y}=read.pay(seat,arm,room)
    if(!Number.isSafeInteger(cost)||cost<1||cost>room||(!y?cost!==room:cost!==y.actions))
      throw Error('Invalid charge or unpaid label')
    spent+=cost;t.jobs++
    if(!y){calls.push({seat,arm,paid:cost,cap:true});break}
    const hit=accept(t,arm,y,null)
    calls.push({seat,arm,paid:cost,hit})
    if(common&&arm==='base')expose(seat)
  }
  if(spent!==sum(calls,t=>t.paid)||spent>cap)throw Error('Broken meter')
  const rows=work.map(({seat,incumbent,b,best,bestArm,hits,results})=>({seat,incumbent,b,best,bestArm,hits,results}))
  return {cap,spent,shared,calls,rows}
}
