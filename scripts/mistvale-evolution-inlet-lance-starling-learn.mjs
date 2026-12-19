// All updates use only the control and completed paid branches returned by
// simulate(). Other arms and player outcomes are reserved for evaluation.
import {arms,early,later,keys,features,entries,playScore} from './mistvale-evolution-inlet-lance-starling-policy.mjs'
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {update} from './mistvale-evolution-inlet-lance-market-learn.mjs'

const clamp=x=>Math.max(-2,Math.min(2,x))
function head(n,penalty){
  const w=Array(n).fill(0)
  return {w,C:w.map((_,i)=>w.map((_,j)=>i===j?1/(i?penalty:10):0)),count:0}
}
export function empty(){
  return {boards:0,early:{},late:{},hit:{},cost:{},dry:0,labels:0,reset:0,
    credit:entries(keys,k=>({saved:0,lost:0,late:0,n:0}))}
}
export function player(s){
  const trim=h=>Object.fromEntries(Object.entries(h).map(([k,q])=>[k,{w:q.w.slice(),n:q.count}]))
  let pick='keep',best=0
  for(const [k,{saved,lost,late,n}] of Object.entries(s.credit)){
    const m=(saved-lost-.15*late-.65*Math.sqrt(saved+lost))/(n+30)
    if(m>best){best=m;pick=k}
  }
  return {early:trim(s.early),late:trim(s.late),pick,boards:s.boards}
}
function vectors(view,b,arm){
  const now=later.includes(view.incumbent)&&later.includes(arm)?view.now:null
  // A non-deferred opening is compared before its first order. Do not
  // extract R5 signals from the base rollout for these comparisons.
  const z=features(view,now)
  const x=features(view)
  const facts=[+b.win,+b.timeout,(b.rounds-24)/18,(b.losses-18)/20,Math.log((1+b.actions)/1400),
    ...[0,1,2,3].map(i=>+(b.winner===i)),...(now?z.slice(-6):Array(6).fill(0))]
  return {x:[...x,...facts.map(clamp)],z,late:!!now}
}
const which=(b,arm)=>(b.win?'polish/':'rescue/')+arm
function forecast(s,view,b,arm){
  const {x,z,late}=vectors(view,b,arm)
  const h=s.hit[which(b,arm)],c=s.cost[arm]
  const prob=playScore(h,x)+.22
  const use=late?s.late[arm]:s.early[arm]
  const live=playScore(use,z)
  const price=Math.exp(Math.max(-1,Math.min(1,playScore(c,x))))
  const value=Math.max(.015,Math.min(1,prob+(b.win?.06:.34)*live))
  const cost=Math.round(Math.max(1,b.actions*price))
  return {arm,cost,value,score:value/price**.48}
}
export function rank(s,view,b,seat){
  const q=arms.filter(a=>a!==view.incumbent).map(a=>forecast(s,view,b,a))
  const rot=(s.boards+seat)%q.length
  const order=q.slice(rot).concat(q.slice(0,rot)).sort((a,b)=>b.score-a.score)
  // After a run of fruitless maps try the least observed action first
  // on a rotating seat. Do not select an alternative from its own result.
  if(s.dry>=4&&s.boards%view.c.n===seat){
    const count=t=>s.hit[which(b,t.arm)]?.count??0
    order.sort((a,b)=>count(a)-count(b))
  }
  return order
}
function fit(bag,key,x,y,l){
  const h=bag[key]??=head(x.length,l)
  if(h.w.length!==x.length||!Number.isFinite(y))throw Error('Invalid training record')
  update(h,x,y,1)
}
export function learn(s,views,decisions,paid){
  if(paid.length!==views.length||paid.length<3||paid.length>4||
     paid.some((t,j)=>j!==t.seat||t.incumbent!==views[j].incumbent||views[j].c.n!==views.length))
    throw Error('Unsealed group')
  if(s.dry===4)s.reset++
  for(const [seat,{incumbent,b,results}] of paid.entries()){
    for(const [arm,y] of Object.entries(results)){
      const {x,z,late}=vectors(views[seat],b,arm)
      const value=+y.win- +b.win-.15*(+y.timeout- +b.timeout)
      if(late)fit(s.late,arm,z,value,100)
      else if(early.includes(arm)||arm==='base'&&early.includes(incumbent))fit(s.early,arm,z,value,140)
      fit(s.hit,which(b,arm),x,+strict(b,y)-.22,120)
      fit(s.cost,arm,x,clamp(Math.log(y.actions/b.actions)),90)
      s.labels++
    }
    for(const k of keys){
      const a=decisions[seat][k]
      const y=a===incumbent?b:results[a]
      if(!y)continue
      const t=s.credit[k]
      t.saved+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win);t.late+=+y.timeout- +b.timeout;t.n++
    }
  }
  s.dry=paid.some(t=>t.hits)?0:s.dry+1
  s.boards++
}
