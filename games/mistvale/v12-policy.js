// Duel-only contextual option values, fitted from both seats against V11.
// No private opponent data or random stream is consulted at inference.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const {near,craft,lesson,item}=M.v11Orders
  function equipFront(c,live,k){
    const {s,chief,line,foes,range}=c
    if(s.round<4||M.townBlocked(s,'train')||!foes.length)return
    const gap=near(chief,foes)
    if(gap<=8&&(!chief.gear||chief.hp<36)){
      if(!chief.gear&&M.usable(s,chief,'cloak'))return item(chief,'cloak','equip')
      if(!chief.gear){
        const a=craft(s,'cloak')
        if(a?.op==='craft')return a
      }
      if(chief.hp+10<range.get(chief).hp){
        if(M.usable(s,chief,'potion'))return item(chief,'potion')
        const a=craft(s,'potion')
        if(a?.op==='craft')return a
      }
    }
    const army=line.filter(u=>!u.guard&&!u.acted&&near(u,foes)<=range.get(u).reach+u.mp+1)
    const rank=u=>range.get(u).reach*12+(u.branch?14:0)+range.get(u).mp-near(u,foes)
    army.sort((a,b)=>rank(b)-rank(a))
    if(k!==2&&s.round<8)return
    for(const u of army){
      if(range.get(u).reach<2)continue
      if(!u.gear){
        for(const g of ['drakeplate',k===1?'prism':'cloak']){
          if(M.usable(s,u,g))return item(u,g,'equip')
          const a=craft(s,g)
          if(a?.op==='craft')return a
        }
      }
      for(const t of k===1?['flurry','vigor']:['vigor','flurry']){
        const a=lesson(s,u,t)
        if(a?.op==='train')return a
      }
    }
  }
  function limitedPlan(s,k,running){
    const turn=M.v11Turn(s,M.v11Model,true,running)
    // Keep a frozen comparator among the four legal macro-actions.
    if(k===0)return turn
    const augment=base=>{
      if(!base)return null
      const round=s.round
      let ready=5
      const next=(live=s)=>{
        if(live.phase!=='playing'||live.side||live.round!==round)return null
        if(ready>0){
          --ready
          const a=equipFront(M.v7Context(M.v4Visible(live)),live,k)
          if(a)return a
          ready=0
        }
        return base.next(live)
      }
      return {...base,next}
    }
    return running?turn.then(augment):augment(turn)
  }
  M.v12LimitedPlan=limitedPlan
  const names=['sortie7','sortie8','sortie9','sortie10','incumbent','latePower','earlyCover','lateCover']
  M.v12Names=Object.freeze([...M.v11Names,...names])
  M.v12Kernel=(x,y,m)=>{
    let d=0
    for(let i=0;i<x.length;i++)d+=m.metric[i]*(x[i]-y[i])**2
    return Math.exp(-d/m.width)
  }
  M.v12Values=(x,m)=>{
    const q=m.base.slice()
    for(const [p,w] of m.units){
      const r=M.v12Kernel(x,p,m)
      for(let i=0;i<q.length;i++)q[i]+=r*w[i]
    }
    return q
  }
  M.v12Eligible=s=>{
    if(!M.v7Supported(s)||s.gold.length!==2)return false
    const r=M.mapOf(s).rules
    return !r.city&&r.victory==='leaders'
  }
  M.v12Turn=function(s,model=M.v12Model,search=true,running){
    if(!model||!M.v7Supported(s))return null
    if(running&&!running())return Promise.resolve(null)
    if(!search||!M.v12Eligible(s))
      return M.v11Turn(s,M.v11Model,search,running)
    const lim=M.townLimits(s),cap=!!(lim.actions||lim.trade)
    const q=M.v12Values(M.v12Features(s),cap?model.capped:model.open)
    const k=q.indexOf(Math.max(...q)),index=M.v11Names.length+(cap?4:0)+k
    const driver=cap?limitedPlan(s,k,running):M.v12Sortie(s,k)
    const label=t=>t&&{...t,index,plan:{name:M.v12Names[index]}}
    if(running&&cap)return driver.then(t=>running()?label(t):null)
    const turn=label(driver)
    return running?Promise.resolve(running()?turn:null):turn
  }
})()
