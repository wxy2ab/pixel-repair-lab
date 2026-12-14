// Full-turn options for open surface games. Recruit and fund a particular
// formation, then re-evaluate commands on the actual live unit positions.
;(()=>{
  'use strict'
  const M=globalThis.MV
  const names=Object.freeze(['ordinary','volley','swift','line','siege','counter'])
  const styles=['balanced','balanced','raider','balanced','raider','balanced']
  const stat=(s,type)=>M.stats(M.twilightUnit(s,{type,side:0}))
  const stockKeys=['crystal','gem','metal','stone','wood']
  function muster(s,mode,capSales){
    const foes=s.units.filter(u=>u.side),own=s.units.filter(u=>!u.side)
    if(!foes.length||own.length>=12)return
    const cells=M.recruitCells(s)
    if(!cells.length)return
    const map=M.mapOf(s),city=map.rules.city
    const nearest=p=>Math.min(...foes.map(v=>M.distance(v,p)))
    const keep=own.find(u=>u.type==='leader')
    const danger=nearest(keep)<8||own.length<=5
    const left=map.limit-s.round+1
    if(left<2||left<=4&&!danger)return
    if(!danger&&own.length>=8&&foes.length<4)return
    const quote=a=>M.economy.quote(s,a)
    const market={kind:'economy',op:'build',type:'market'}
    if(!danger&&s.round<=2&&quote(market))return market
    const stock=M.ecoStock(s,0)
    const works=city&&(M.ecoCount(s,0)<map.rules.buildings||map.rules.project!=='off'&&M.projectLevel(s,0)<3)
    const reserve=works&&!danger?3:works?1:0
    const sales=[]
    let budget=s.gold[0]
    for(const type of stockKeys){
      const spare=stock[type]-reserve-(['stone','wood'].includes(type)?(works?3:2):0)
      const amount=spare>=5?5:spare>=3?3:spare>=1?1:0
      if(!amount)continue
      const action={kind:'economy',op:'sell',type,amount}
      const q=quote(action)
      if(q){budget+=q.gold;sales.push({action,price:q.gold})}
    }
    sales.sort((a,b)=>b.price-a.price)
    // Quotes are legal in isolation. Only count the sales that still fit
    // in this turn's shared town and trade budgets. The historical sampler
    // can replay its older unrestricted estimate for archived trajectories.
    if(capSales&&sales.length){
      const limit=M.townLimits(s),used=M.townCounts(s)
      const remaining=k=>limit[k]?Math.max(0,limit[k]-used[k]):Infinity
      const available=Math.min(remaining('actions'),remaining('trade'))
      budget=sales.slice(0,available).reduce((sum,sale)=>sum+sale.price,s.gold[0])
    }
    const want=mode===1||mode===4
    const choices=M.recruitTypes(s).map(type=>{
      const r=stat(s,type),reach=r.reach,air=!!r.mobility.fly
      const power=Math.max(...r.attacks.map(a=>a.damage*a.strikes*(a.magic?1.12:1)))
      const value=power+r.hp*(mode===3 ? .55:.19)+r.mp*(mode===2?3:1.2)+
        (reach-1)*(want?17:mode===2?4:2)+(air?mode===2?11:3:0)
      const counter=mode!==5?0:foes.reduce((n,u)=>n+Math.max(...r.attacks.map(a=>M.matchup(a,u)+(a.magic?6:0)+(a.reach-1)*6)),0)/foes.length
      const cost=r.cost
      return {type,cost,score:(value+counter)/Math.pow(cost,mode===3?1.2:.75)}
    }).filter(v=>v.cost<=budget).sort((a,b)=>b.score-a.score)
    const pick=choices[0]
    if(!pick)return
    if(s.gold[0]<pick.cost)return sales[0]?.action
    cells.sort((a,b)=>nearest(a)-nearest(b))
    return {kind:'recruit',type:pick.type,...cells[0]}
  }
  function companyCommands(s,mode,capSales=true){
    if(!Number.isInteger(mode)||!names[mode])throw Error('Invalid company')
    const round=s.round,orders={style:styles[mode],heroMode:'assist',focus:0}
    let preparing=!!mode
    return function next(board=s){
      if(board.phase!=='playing'||board.side||board.round!==round)return null
      if(preparing){
        const buy=muster(board,mode,capSales)
        if(buy)return buy
        preparing=false
      }
      const base=M.ai(board,orders)
      return base
    }
  }
  Object.assign(M,{companyNames:names,companyCommands})
})()
