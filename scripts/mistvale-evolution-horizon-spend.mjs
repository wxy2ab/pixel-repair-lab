// One public, executable order. No speculative transactions or private streams.
export function spend(M,live,original,style){
  if(!live?.eco||live.phase!=='playing'||live.side!==0||
      (style!=='reserve'&&style!=='growth'))return null
  const recruit=original?.kind==='recruit'
  if(!recruit&&(original?.kind!=='economy'||
      !['sell','buy','build','upgrade'].includes(original.op)))return null
  const s=M.v4Visible(live),map=M.mapOf(s),E=M.economy
  const known=p=>p&&(!s.fog||M.explored(s,p))
  const chief=s.units.find(u=>!u.side&&u.type==='leader')
  if(!chief||!map.economy)return null
  const left=map.limit-s.round,gold=s.gold[0],stock=M.ecoStock(s,0)
  const missing=M.stats(chief).hp-chief.hp
  // Conservative reach envelope. An obstacle can make a visible threat
  // less immediate, but an economic override should err on the safe side.
  const danger=s.units.some(u=>{
    if(!u.side||u.hp<=0)return false
    const r=M.stats(u)
    return M.distance(u,chief)<=r.mp+r.reach
  })
  if((danger||missing>=12)&&(recruit||style==='growth'))return null
  const quote=a=>E.quote(s,a)
  const order=(op,type,extra)=>({kind:'economy',op,type,...extra})
  let before
  if(recruit){
    const cell=M.recruitCells(s).find(p=>known(p)&&p.x===original.x&&
      p.y===original.y&&(original.z??p.z)===p.z)
    if(!cell||!M.recruitTypes(s).includes(original.type))return null
    const cost=M.stats(M.twilightUnit(s,{...cell,type:original.type,side:0})).cost
    if(cost>gold)return null
    before={cost:{gold:cost}}
  }else{
    if(original.op==='upgrade'||original.op==='build'){
      const i=original.op==='build'?E.plotIndex(s,original.type):original.index
      if(!known(map.economy.plots[i]))return null
    }
    before=quote(original)
    if(!before)return null
  }
  const materials=['wood','stone','metal','gem','crystal']
  const price=Object.fromEntries(materials.map(k=>[k,E.prices(s,k).sell]))
  const value=c=>(c.gold??0)+materials.reduce((n,k)=>n+(c[k]??0)*price[k],0)
  const cash=q=>gold+(q.gold??0)-(q.cost.gold??0)
  const gap=(cost,q)=>materials.reduce((n,k)=>n+Math.max(0,
    (cost[k]??0)-stock[k]+(q?.cost[k]??0)),0)
  const same=q=>before.site&&q.site&&before.index===q.index&&
    before.site.branch===q.site.branch
  function propose(action,q,reason,details={}){
    if(!q||same(q)||action.op===original.op&&action.type===original.type&&
        !q.site&&(action.amount??1)===(original.amount??1))return null
    return {action,features:{style,reason,left,danger,missing,gold,
      goldAfter:cash(q),originalGoldAfter:cash(before),cost:{...q.cost},...details}}
  }

  // Keep one dose, never a stack. A potion restores 18 HP and 3 SP.
  // Wind dew can restore movement only, so it never displaces urgent care.
  const needs=type=>!s.bag?.[type]&&E.has(s,0,E.recipes[type].need,E.recipes[type].branch)
  const healing=needs('potion'),urgent=danger||missing>=12
  if(style==='reserve'){
    for(const type of ['potion','elixir']){
      if(!needs(type)||type==='elixir'&&urgent)continue
      const action=order('craft',type),q=quote(action)
      if(!q)continue
      const shortfall=gap(q.cost,before)
      if(urgent||shortfall||left>0&&(type==='potion'||!before.site))
        return propose(action,q,'supply',{shortfall})
    }
    if(urgent)return null
  }
  if(!(left>1))return null

  // Compare incremental production at today's posted sale prices. Material
  // output needs trading slots to realize, so discount surplus and never
  // assume a future exchange upgrade. A lost yield is charged in full.
  const projects=[]
  const limits=M.townLimits(s)
  const scarce=limits.actions===1||limits.trade===1
  const income=E.production(s,0)
  function invest(action,old={}){
    const q=quote(action)
    if(!q)return
    const next=E.rankOf(q.site).output,pricePaid=value(q.cost)
    const goldGain=(next.gold??0)-(old.gold??0)
    let gain=goldGain
    for(const k of materials){
      const d=(next[k]??0)-(old[k]??0)
      const surplus=income[k]>0&&stock[k]>=5
      const factor=d<=0?1:surplus?0.3:scarce?0.55:0.8
      gain+=d*price[k]*factor
    }
    if(gain<=0)return
    const payback=Math.ceil(pricePaid/gain)
    // Avoid extrapolating ownership and demand over the whole match.
    const score=gain*Math.min(8,left)-pricePaid
    if(payback>=left||score<=0)return
    projects.push({action,q,score,pricePaid,gain,goldGain,payback})
  }
  if(!M.townBlocked(s,'build')){
    for(const [index,p] of map.economy.plots.entries()){
      if(!known(p))continue
      const site=s.eco.sites[index]
      if(!site){
        if(p.home===0)invest(order('build',p.type))
      }else if(site.side===0){
        const old=E.rankOf(site).output
        for(const branch of site.branch?[site.branch]:[1,2])
          invest(order('upgrade',site.type,{index,branch}),old)
      }
    }
  }
  projects.sort((a,b)=>b.score-a.score)
  const prior=projects.find(p=>same(p.q))
  const tonic=healing?E.recipes.potion.cost:{}
  if(style==='growth'){
    const best=projects.find(({q})=>gap(tonic,q)<=gap(tonic)&&
      (!recruit||cash(q)>=before.cost.gold))
    if(!best||prior&&best.score<=prior.score+1)return null
    const {action,q,pricePaid,gain,goldGain,payback}=best
    return propose(action,q,'income',{pricePaid,gain,goldGain,payback})
  }

  // Reserve a productive upgrade and a healing dose together. Change the
  // sale lot only if the same cash target is achievable from true surplus.
  const next=projects.find(p=>p.action.op==='upgrade'&&gap(tonic,p.q)===0)
  const reserve=Object.fromEntries(materials.map(k=>[k,
    (tonic[k]??0)+(next?.q.cost[k]??0)]))
  const shortfall=gap(reserve,before)-gap(reserve)
  if(shortfall<=0)return null
  if(original.op==='sell'){
    let best
    for(const type of materials)for(const amount of [1,3,5]){
      if(stock[type]-amount<reserve[type])continue
      const action=order('sell',type,{amount}),q=quote(action)
      if(!q||q.gold<before.gold)continue
      const score=q.gold-before.gold+amount/(1+income[type])
      if(!best||score<best.score)best={action,q,score}
    }
    if(best)return propose(best.action,best.q,'surplus',{shortfall})
  }
  if(next&&(!prior||prior.score<next.score)){
    const {action,q,pricePaid,gain,goldGain,payback}=next
    return propose(action,q,'secure-upgrade',{shortfall,pricePaid,gain,goldGain,payback})
  }
  return null
}
