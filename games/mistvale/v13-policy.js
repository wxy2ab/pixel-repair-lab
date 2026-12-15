// Re-evaluate public strategic state on every activation. The macro net
// estimates the return of staging, pushing and fast supply independently.
// No seed, map identity, opposing treasury or hidden garrison is an input.
;(()=>{
  'use strict'
  const M=globalThis.MV,{distance:d}=M
  const sum=(xs,f)=>xs.reduce((a,b)=>a+f(b),0)
  const norm=x=>Math.round(Math.max(-3,Math.min(3,+x))*1000)/1000
  M.v13Names=Object.freeze(['muster','pressure','supply'])
  M.v13State=live=>{
    const s=M.v4Visible(live),c=M.v7Context(s)
    const {map,chief,own,foes,range,threats,ranked}=c,r=map.rules
    const max=u=>Math.max(...range.get(u).attacks.map(w=>w.damage*w.strikes))
    const ehp=u=>{
      const a=range.get(u)
      return u.hp/Math.max(.25,1-M.evasion(s,u)/125)/Math.max(.5,1-(a.magicDefense+a.physicalDefense)/200)
    }
    const caps=M.townLimits(s),near=M.v11Orders.near
    const home=map.spawns.filter(p=>p.type==='leader')
    const gap=near(home.find(p=>!p.side),home.filter(p=>p.side))
    const ownHp=sum(own,ehp),foeHp=sum(foes,ehp)
    const reach=u=>range.get(u).reach
    const impact=(a,b,mobile)=>sum(a,u=>near(u,b)<=reach(u)+(mobile?range.get(u).mp:0)?max(u):0)
    const q=M.ecoStock(s,0)
    return [s.round/map.limit,(map.limit-s.round)/32,(s.gold.length-2)/2,r.city,
      r.victory==='leaders',r.richness/3,map.w/41,gap/36,!!s.fog,
      (s.fog?.[0]?.split('1').length-1)/(map.w*map.h)||0,caps.actions===1,
      (caps.actions||0)/3,!!caps.trade,M.capitalLevel(s)/4,M.ecoCount(s,0)/6,M.projectLevel(s,0)/3,
      s.gold[0]/60,M.income(s,0)/25,q.gem/6,q.crystal/5,q.metal/5,q.wood/12,q.stone/10,
      chief.hp/range.get(chief).hp,threats.length/4,near(chief,foes)/24,
      own.length/16,foes.length/24,ownHp/900,foeHp/900,impact(own,foes,true)/240,
      impact(foes,own,true)/240,impact(own,foes,false)/160,impact(foes,own,false)/160,
      sum(own,u=>+(reach(u)>=3))/8,sum(own,u=>+(d(chief,u)<=4))/9,
      sum(own,u=>+!!u.branch)/8,ranked[0].near/28,!!ranked[0].lord,
      ranked[0].guarded/6,(s.bag.tailwind||0)/4,EHas(s,1),EHas(s,2),
      sum(own,u=>+!!u.gear)/8,sum(own,u=>range.get(u).mp)/100].map(norm)
  }
  const EHas=(s,b)=>M.economy.has(s,0,'sanctum',b,2)
  M.v13Model=Object.freeze({version:'13',combat:M.v13Tactical,policy:M.v13Weights})
  M.v13Pick=(s,x,model)=>{
    const caps=M.townLimits(s),map=M.mapOf(s)
    // A wind cloister and a hall of valor are mutually exclusive. Preserve
    // an airborne supply chain until the assault has had time to arrive.
    if(s.gold.length===2&&map.rules.victory==='leaders'&&!caps.actions&&!caps.trade&&s.round<=10&&!x[42])return 2
    const scores=model.policy?M.v13Predict(model.policy,x):[0,-.1,-.2]
    if(x[42]||s.round>=12)scores[2]=-Infinity
    return scores.indexOf(Math.max(...scores.slice(0,3)))
  }
  M.v13Option=(s,index,model=M.v13Model,search=true)=>{
    const t=index===2?M.v13SupplyTurn(s):M.v13Command(s,index,model.combat,search)
    return {...t,index,plan:{name:M.v13Names[index]}}
  }
  M.v13Turn=function(s,model=M.v13Model,search=true,running){
    if(!model||!M.v7Supported(s)||!s.units.some(u=>!u.side&&u.type==='leader'))return null
    if(running&&!running())return Promise.resolve(null)
    const x=M.v13State(s),k=M.v13Pick(s,x,model)
    const t=M.v13Option(s,k,model,search)
    if(!running)return t
    return Promise.resolve(running()?{...t,next:live=>running()?t.next(live):null}:null)
  }
})()
