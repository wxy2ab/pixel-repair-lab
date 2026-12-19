// Share the price of a town slot across player counts and victory rules.
// Train on paired terminal differences. Route only on public limits and
// the public city rule, using the same two windows as the portable player.
import assert from 'node:assert/strict'
import {bins,select,path} from './mistvale-evolution-inlet-grid-player.mjs'
import {improves} from './mistvale-evolution-estuary-learn.mjs'

export const arms=['base','guild','line','caravan','foundry']
export const families=['leaders','eliminate'].flatMap(v=>[2,3,4].map(k=>v+'/limited/'+k))
const sum=(ts,f)=>ts.reduce((s,t)=>s+f(t),0)
const fixed=n=>Math.round(n*1e6)/1e6
const coord=(x)=>Math.min(3,x.actions)
const score=(t,k)=>Number(t.results[k].win)-.25*Number(t.results[k].timeout&&!t.film[k].fallen)
function assess(rows,w,a){
  // Credit the ordinary opening with what the previous deployment could
  // actually choose on turn five, not the best continuation in hindsight.
  const ref=t=>w==='invest'?t.continuation:'base'
  const gain=t=>score(t,a)-score(t,ref(t))
  const blocks=k=>Array.from(Map.groupBy(rows,t=>t[k]).values(),ts=>sum(ts,gain))
  const maps=blocks('i'),batches=blocks('index'),net=sum(rows,gain)
  const saved=rows.filter(t=>t.results[a].win&&!t.results[ref(t)].win).length
  const lost=rows.filter(t=>!t.results[a].win&&t.results[ref(t)].win).length
  const positive=batches.filter(x=>x>0).length
  const noise=Math.sqrt(sum(maps,x=>x*x))
  const supported=batches.length>=3&&positive>=2&&saved>lost&&net>0
  const effect=Math.sign(net)*Math.max(0,Math.abs(net)-.65*noise)
  return {seats:rows.length,maps:maps.length,batches:batches.length,positive,net,saved,lost,
    supported,margin:fixed(effect),rate:fixed(effect/(rows.length+12))}
}
function fitWindow(rows,w){
  const actions=w==='invest'?arms.slice(3):arms.slice(1,3)
  const staged=rows.filter(t=>t.windows[w]?.x)
  const pooled=[],local=[],stats=[]
  for(const slots of [1,2,3]){
    const sample=staged.filter(t=>coord(t.windows[w].x)===slots)
    for(const arm of actions){
      const prior=assess(sample,w,arm)
      const price=prior.supported?prior.rate:0
      const cities=[0,1].map(city=>assess(sample.filter(t=>t.windows[w].x.city===city),w,arm))
      const values=cities.map(e=>{
        if(e.batches<3||!e.supported&&!price)return price
        // A local loss can overrule a good average. The owning city and
        // open field share a prior worth 24 seats, never a future label.
        return Math.max(0,fixed((24*price+e.margin)/(24+e.seats)))
      })
      stats.push({slots,arm,prior,cities,values})
      const head=(a,b)=>{
        const offset={}
        for(const free of [0,1])offset['town'+slots+'.'+free]=2
        for(const city of [0,1])for(const rich of [1,2,3])for(const fog of [0,1,2]){
          const key=bins({city,rich,fog,full:fog===2},w)[0]
          offset[key]=city?b:a
        }
        // Keys outside this slot count get a strictly negative score.
        return {arm,bias:-2,offset}
      }
      if(price>0)pooled.push(head(price,price))
      if(values.some(x=>x>0))local.push(head(...values))
    }
  }
  return {stats,pooled,local}
}
const wrap=(index,invest,enlist)=>({index,groups:Object.fromEntries(families.map(g=>[g,{invest,enlist}]))})
export function train(rows,index){
  assert.ok(rows.every(t=>t.index<index&&families.includes(t.group)&&arms.slice(0,3).includes(t.continuation)))
  const invest=fitWindow(rows,'invest'),enlist=fitWindow(rows,'enlist')
  const player=wrap(index,invest.local,enlist.local)
  const pooled=wrap(index,invest.pooled,enlist.pooled)
  return {index,player,pooled,stats:{invest:invest.stats,enlist:enlist.stats}}
}
export function play(model,group,windows){
  const active=path(model.player,group,windows)
  const pooled=path(model.pooled,group,windows)
  // This separate continuation is for post-batch training labels only.
  // Do not consult a round-five snapshot from an arm we never reached.
  return {active,pooled}
}
export function continuation(model,t){
  return select(model.player,t.group,'enlist',t.windows.enlist?.x)
}

// For retries the entire ordinary V13.12 game is already paid. Leave
// residual wins to the next attempt, including when the start already
// shares the ordinary trajectory. Never inspect an unplayed alternative.
export function examples(rows,index){
  assert.ok(rows.every(t=>t.index<index))
  return rows.map(t=>{
    const {actions,city}=t.windows.invest.x
    const hashes=new Set()
    const results={}
    for(const k of arms){
      const {hash,win,timeout,rounds,losses}=t.results[k]
      hashes.add(hash)
      results[k]={hash:[...hashes].indexOf(hash),win,timeout,rounds,losses}
    }
    return {index:t.index,slots:Math.min(3,actions),city,group:t.group,results}
  })
}
export function pair(history,ctx,read){
  const {group,active,x,index}=ctx
  assert.ok(history.every(t=>t.index<index))
  const available=arms.filter(k=>k!=='base'&&k!==active)
  const played=read(active)
  const base=active==='base'?played:read('base')
  function rank(one,partner,previous){
    let value=0,mass=0
    for(const t of history){
      const r=t.results,y=r[active],option=r[one],other=r[partner]
      if(y.win!==played.win)continue
      let w=t.slots===coord(x)?1:.15
      if(t.city!==x.city)w*=.45
      if(group!==t.group)w*=group.split('/')[0]===t.group.split('/')[0]?.55:.3
      if(played.timeout!==y.timeout)w*=.65
      if(r.base.win!==base.win)w*=.25
      if(previous){
        if(previous.win!==other.win)w*=.05
        if(previous.timeout!==other.timeout)w*=.6
        if((previous.hash===played.hash)!==(other.hash===y.hash))w*=.3
      }
      const hit=improves(y,option),second=improves(y,other)
      const gain=previous?(second?Number(improves(other,option)):+hit):
        Number(hit||second)+.22*Number(hit)
      const copies=Number(option.hash===y.hash||option.hash===r.base.hash||option.hash===other.hash)
      value+=w*(gain-.13*copies-.04*Number(option.timeout))
      mass+=w
    }
    return fixed((.5+value)/(3+mass))
  }
  const firstScores={},secondScores={}
  for(const a of available)
    firstScores[a]=Math.max(...available.filter(b=>b!==a).map(b=>rank(a,b,null)))
  const first=available.sort((a,b)=>firstScores[b]-firstScores[a])[0]
  const result=read(first)
  for(const a of available)if(a!==first)secondScores[a]=rank(a,first,result)
  const second=Object.keys(secondScores).sort((a,b)=>secondScores[b]-secondScores[a])[0]
  return {tried:[first,second],firstScores,secondScores}
}
