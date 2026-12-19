// Separate live selection from retrospective budget allocation. Every seat
// on a map commits before any result on that map is used for an update.
import {strict} from './mistvale-evolution-inlet-contact-model.mjs'
import {features,options,select} from './mistvale-evolution-inlet-lance-osprey-live.mjs'
export const fresh=()=>({player:{},bid:{},dry:0,rotation:0})
export function routes(offers){
  const first=offers.initiative
  if(!first)return Object.fromEntries(options.map(k=>[k,'keep']))
  // A single end-of-turn intervention is identical to using that
  // end-only method once if the move and prefix are the same.
  const k=first.pick.kind,alias=offers[k]
  const same=alias&&alias.offset===first.offset&&alias.pick.action.id===first.pick.action.id&&
    alias.pick.action.x===first.pick.action.x&&alias.pick.action.y===first.pick.action.y
  return {evade:offers.evade?'evade':'keep',escort:offers.escort?'escort':'keep',
    once:same?k:'once',initiative:'initiative'}
}
const contexts=(c,b)=>features(c).map(k=>Number(b.win)+'/'+k)
export function plan(model,offers,b){
  const map=routes(offers),first=offers.initiative
  if(!first)return {arm:'keep',map,queue:[],explore:false}
  const arm=select(model.player,first.ctx,first.choice)
  const jobs=[...new Set(Object.values(map))].filter(k=>k!=='keep')
  const keys=contexts(first.ctx,b)
  function score(k){
    let v=0
    for(const key of keys){
      const t=model.bid[key]?.[k]
      v+=(.7+(t?.good??0))/(4+(t?.bill??0))
    }
    return v/keys.length+.035*Number(k===map[arm])
  }
  const queue=jobs.slice().sort((a,b)=>score(b)-score(a))
  const explore=model.dry>=3&&jobs.length>1
  if(explore)queue.unshift(...queue.splice(queue.indexOf(jobs[model.rotation%jobs.length]),1))
  return {arm,map,queue,explore}
}
export function spend(b,ys,queue){
  const cap=b.actions*2,paid=[],hits=[]
  let spent=0,best=b
  for(const k of queue){
    if(spent>=cap)break
    const y=ys[k],cost=Math.min(cap-spent,y.actions)
    spent+=cost
    const complete=cost===y.actions
    paid.push({k,cost,complete})
    if(!complete)break
    if(strict(best,y)){best=y;hits.push(k)}
  }
  return {paid,hits,win:best.win,cap,spent}
}
export function teach(model,r){
  const {offers,b,p,ys,learned}=r
  if(!offers.initiative)return
  const {ctx,choice}=offers.initiative
  for(const {k,cost,complete} of learned.paid){
    const good=complete&&strict(b,ys[k])
    for(const name of contexts(ctx,b)){
      const row=model.bid[name]??={},u=row[k]??={good:0,bill:0}
      u.good+=+good;u.bill+=cost/b.actions
    }
    if(!complete)continue
    const y=ys[k],flip=+y.win- +b.win
    const utility=flip-.15*(+y.timeout- +b.timeout)+.08*(b.win&&y.win?+good- +strict(y,b):0)
    for(const arm of options){
      if(p.map[arm]!==k||arm!=='once'&&!choice.includes(arm))continue
      for(const name of features(ctx)){
        const group=model.player[name]??={},u=group[arm]??={count:0,sum:0,flips:0}
        u.count++;u.sum+=utility;u.flips+=Math.abs(flip)
      }
    }
  }
  model.dry=learned.hits.includes(p.queue[0])?0:model.dry+1
  model.rotation+=+p.explore
}
export function tally(total,r){
  const {p,b,ys,offers,trials}=r
  total.seats++;total.base+=+b.win;total.offers+=+!!offers.initiative
  total.games+=p.queue.length
  total.attainable+=+(!b.win&&p.queue.some(k=>ys[k].win))
  for(const key of ['auto',...options]){
    const k=p.map[key==='auto'?p.arm:key]??'keep',y=ys[k]
    const t=total[key]??={wins:0,gain:0,lost:0,timeout:0,edits:0,better:0,saved:0,harmed:0}
    t.wins+=+y.win;t.gain+=+(!b.win&&y.win);t.lost+=+(b.win&&!y.win)
    t.timeout+=+y.timeout;t.edits+=+(b.hash!==y.hash);t.better+=+strict(b,y)
    if(k!=='keep'){
      const {before,after}=trials[k]
      t.saved+=+(before.lost&&!after.lost);t.harmed+=+(!before.lost&&after.lost)
    }
  }
  for(const name of ['fixed','long','learned']){
    const q=r[name],u=total[name]??={hit:0,gains:0,again:0,spent:0,cap:0}
    u.hit+=+(q.hits.length>0);u.gains+=+(!b.win&&q.win);u.again+=Math.max(0,q.hits.length-1)
    u.spent+=q.spent;u.cap+=q.cap
  }
}
export const totals=()=>({seats:0,base:0,offers:0,games:0,attainable:0})
