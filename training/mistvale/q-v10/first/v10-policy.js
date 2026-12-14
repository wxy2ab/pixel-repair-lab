// V10 keeps V9's legal turn search, then considers nearby, safer
// approaches and a final evacuation before handing over to three opponents.
;(()=>{
  'use strict'
  const M=globalThis.MV,{stats,distance:d,economy:E}=M
  const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0)
  const near=(p,xs)=>xs.reduce((n,x)=>Math.min(n,d(p,x)),96)
  const keys=['wood','stone','metal','gem','crystal']
  const move=(u,p)=>({kind:'move',id:u.id,x:p.x,y:p.y,z:0})
  const act=(op,type,data)=>({kind:'economy',op,type,...data})
  const item=(u,item,kind='use')=>({kind,item,id:u.id})
  const amount=n=>n>=5?5:n>=3?3:1
  const steps=n=>Math.floor(n/5)+Math.floor(n%5/3)+(n%5)%3
  const price=(s,k)=>E.prices(s,k)
  // One quote at a time. Keep all the inputs of the intended order, even
  // when selling stock to buy the last missing ingredient.
  function pay(s,a,cost,keep=0){
    const shop=a.kind==='economy'
    if(shop&&M.townBlocked(s,a.op))return
    const stock=M.ecoStock(s,0),cash=s.gold[0]
    let needed=cost.gold??0,buy,n=0
    const offers=[]
    for(const k of keys){
      const extra=stock[k]-(cost[k]??0)
      if(extra>0)offers.push({k,extra,rate:price(s,k).sell})
      if(extra<0){
        needed-=extra*price(s,k).buy
        n+=steps(-extra)
        buy??=act('buy',k,{amount:amount(-extra)})
      }
    }
    const raised=cash+sum(offers,q=>q.rate*q.extra)
    if(raised<needed+keep)return
    if(!buy&&cash>=needed)return !shop||E.quote(s,a)?a:undefined
    if(M.townBlocked(s,'trade'))return
    const lim=M.townLimits(s),used=M.townCounts(s)
    const room=Math.min(lim.trade?lim.trade-used.trade:Infinity,
      lim.actions?lim.actions-used.actions-Number(shop):Infinity)
    if(n>room)return
    let gap=needed-cash,sale
    while(gap>0){
      if(++n>room)return
      let max=0,pick,size
      for(const q of offers){
        const lot=amount(q.extra),gold=q.rate*lot
        if(q.extra&&gold>max){pick=q;size=lot;max=gold}
      }
      if(!pick)return
      if(gap<=pick.rate)size=1
      else if(size>3&&gap<=3*pick.rate)size=3
      sale??=act('sell',pick.k,{amount:size})
      pick.extra-=size
      gap-=size*pick.rate
    }
    const trade=sale??buy
    if(trade&&E.quote(s,trade))return trade
  }
  function craft(s,type,keep=0){
    const r=E.recipes[type]
    if(!E.has(s,0,r.need,r.branch,r.level))return
    return pay(s,act('craft',type),r.cost,keep)
  }
  function lesson(s,u,type,keep=0){
    const r=E.courses[type]
    if(u.training?.[r.slot]||!E.has(s,0,r.need,r.branch,r.level))return
    return pay(s,act('train',type,{id:u.id}),r.cost,keep)
  }

  function evacuate(live,risk){
    const s=M.v4Visible(live),c=M.v7Context(s)
    const {line,chief,foes,range,own}=c
    const t=s.round
    if(foes.length===0||t>20)return
    const rates=new Map(own.map(u=>[u,M.v10Risk(M.v10RiskFactors(c,u),risk)]))
    const threats=M.v9Exposure(c)
    for(const u of line)if(!threats.some(v=>v.u===u)&&rates.get(u)>.06)threats.push({u,cost:.7+rates.get(u)})
    threats.sort((a,b)=>rates.get(b.u)-rates.get(a.u))
    for(const {u,cost} of threats){
      const r=range.get(u)
      if(rates.get(u)<.08&&cost<.95)continue
      if(u.hp<r.hp-3){
        const a=M.usable(s,u,'potion')?item(u,'potion'):craft(s,'potion')
        if(a)return a
      }
      if(!u.training?.attribute){
        const a=lesson(s,u,'vigor')
        if(a)return a
      }
      if(!u.gear&&M.usable({...s,bag:{...s.bag,cloak:1}},u,'cloak')){
        const a=M.usable(s,u,'cloak')?item(u,'cloak','equip'):craft(s,'cloak')
        if(a)return a
      }
      if(u===chief||cost<.91)continue
      // A horn restores the action but leaves movement at zero.
      // Have enough for the follow-up elixir before crafting one.
      if(u.acted){
        if(M.usable(s,u,'skyhorn'))return item(u,'skyhorn')
        const a=craft(s,'skyhorn',26)
        if(a)return a
      }else{
        if(!u.mp){
          if(M.usable(s,u,'elixir'))return item(u,'elixir')
          const a=craft(s,'elixir')
          if(a)return a
        }else{
          let winner,high=-999
          for(const p of M.moves(live,u.id,true)){
            if(foes.some(v=>d(v,p)<=range.get(v).reach+(v.type==='leader'||v.guard?0:range.get(v).mp)))continue
            const m=near(p,foes)-d(p,u)*2+sum(own,v=>v!==u&&d(v,p)<=2)*2+M.terrainInfo(s,p.x,p.y,u,0,r).defense*.1
            if(m>high){winner=move(u,p);high=m}
          }
          if(winner)return winner
        }
      }
    }
  }
  function approach(live,a,risk){
    // Keep the opening, defense of our keep and a direct finish intact.
    if(live.round<7||live.round>14)return a
    const s=M.v4Visible(live),c=M.v7Context(s),{foes,range,chief,line}=c
    const u=line.find(u=>u.id===a.id)
    if(!u||d(a,chief)<15||d(a,chief)<d(u,chief))return a
    const r=range.get(u)
    const hits=foes.filter(v=>M.inReach(s,a,v,r.reach))
    if(hits.some(v=>v.type==='leader'))return a
    const danger=p=>M.v10Risk(M.v10RiskFactors(c,u,p),risk)
    const fatal=danger(a)
    if(fatal<.46)return a
    // Changing the firing lane costs tempo. The V9 pending attack is
    // revalidated against the new location, never forced through.
    let high=fatal*24,best=a
    for(const p of M.moves(live,a.id,true)){
      const shift=d(a,p)
      if(shift>Math.min(high+1,6)||!shift||d(p,chief)<d(u,chief))continue
      const retreat=hits.some(v=>d(p,v)>d(a,v)||!M.inReach(s,p,v,r.reach))
      const loss=shift+danger(p)*24+(retreat?6:0)
      if(loss+.1<high){high=loss;best={...a,x:p.x,y:p.y}}
    }
    return best
  }
  function screen(s,turn,risk){
    if(!turn)return null
    const round=s.round
    let leaving=false,remaining=20
    return {...turn,index:7,plan:{name:M.v10Names[7]},next(live=s){
      if(live.phase!=='playing'||live.side||live.round!==round)return null
      const action=leaving?{kind:'end'}:turn.next(live)
      if(action.kind==='move')return approach(live,action,risk)
      if(action.kind!=='end'||remaining--<=0)return action
      leaving=true
      return evacuate(live,risk)||action
    }}
  }
  M.v10Turn=function(s,model=M.v10Model,search=true,running){
    if(!model||!M.v7Supported(s))return null
    if(running&&!running())return Promise.resolve(null)
    const full=search&&s.gold.length===4&&M.mapOf(s).fog?.mode==='all'
    const lim=M.townLimits(s)
    if(full&&(lim.actions>0&&lim.actions<=3||!lim.actions&&lim.trade>0&&lim.trade<=2)){
      return M.v10Guide(s,M.v10Choice(M.v10Context(s),model),running)
    }
    if(!full||lim.actions||lim.trade)return M.v10Guide(s,0,running,search)
    const turn=M.v10Guide(s,0,running)
    return running?turn.then(t=>screen(s,t,model.risk)):screen(s,turn,model.risk)
  }
})()
