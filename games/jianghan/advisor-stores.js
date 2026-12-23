import {D,cities,cityName,factionName} from './core.js'
import {willing} from './politics-shared.js'
import {quote} from './trade.js'
import {objectives,standing} from './realm.js'

// Export orders take effect next month. A major ally can win the war
// before our second ballot. Keep treaty obligations and civilian trade;
// stockpile war supplies instead of declaring war on a pivotal backer.
export function militaryStores(s,offer,ctx){
  const {a,f,own,reserve,zh,en,goal}=ctx
  const rules=objectives(s)
  const war=rules.find(g=>g.id==='military')
  if(s.month<war.open_month-war.streak)return
  const politics=rules.find(g=>g.id==='politics')
  const rivals=Object.values(s.factions).filter(g=>g.alive&&g.id!==a&&g.aim==='military'&&willing(s,a,g.id,'commerce'))
    .map(g=>({id:g.id,towns:cities(s,g.id)})).sort((l,r)=>r.towns.length-l.towns.length)
  for(const {id,towns} of rivals){
    const seats=towns.filter(c=>c.seat).length
    const name=factionName(zh,id),title=factionName(en,id)
    if(seats>=war.target_a&&towns.length>=war.target_b*.6){
      for(const c of own)for(const item of ['horse','iron']){
        if(c.sale[item]?.off||c.saleNext[item]||!c.market.level)continue
        const good=D.market.find(x=>x.item===item)
        offer({type:'politics.sell',city:c.id,item,min:c.sale[item]?.min||0,off:true},
          name+'已据 '+seats+' 座郡治、'+towns.length+' 城。'+cityName(zh,c.id)+'下月起暂停对外出售'+good.zh+'，留作军备，维持盟约。',
          title+' holds '+seats+' seats and '+towns.length+' towns. Suspend '+good.en+' exports from '+cityName(en,c.id)+' next month for our reserves. Keep existing pacts.')
      }
    }
    // Make at most two purchases, only at a qualifying first election.
    // Stock a single depot up to twice its normal target. Count unfilled
    // orders in full, preserve payroll and allow for the trade they generate.
    if(s.month%12!==9||f.streak?.politics||towns.length<war.target_b-2||seats<war.target_a-1||
       !willing(s,a,id,'alliance')||f.rep<politics.target_c||s.letters.some(m=>m.kind==='truce'&&m.a===a&&m.b===id))continue
    const state=standing(s,a)
    if(state.votes<politics.target_a||state.trade>=goal.target_a*.45||!state.seats||f.alerts?.includes('economy')||
       s.factions[id].alerts?.includes('economy')||[...s.sentOrders,...s.standing].some(o=>o.item==='horse'))continue
    const depot=own.find(c=>c.seat&&c.market.level&&c.horse<c.market.target.horse)
    if(!depot)continue
    let room=Math.min(2*depot.market.target.horse,depot.market.cap.horse)-depot.horse,orders=0
    for(const c of towns){
      if(orders===2||room<=0||f.cash<=reserve)break
      const req={from:c.id,to:depot.id,item:'horse',n:Math.min(room,depot.market.target.horse)}
      const q=quote(s,req,Math.min(1600,f.cash-reserve))
      if(q.error||q.risk||q.n<10)continue
      if(offer({type:'politics.buy',city:depot.id,...req,n:q.n,min:1,limit:q.total,path:q.path},
        name+'已据 '+towns.length+' 城，距军事城数门槛只差 '+Math.max(0,war.target_b-towns.length)+' 城。'+cityName(zh,depot.id)+'从'+cityName(zh,c.id)+'购战马 '+q.n+' 匹备防，上限 '+q.total+' 文。此单也会增加双方成交。',
        title+' holds '+towns.length+' of '+war.target_b+' towns. Buy '+q.n+' horses from '+cityName(en,c.id)+' for '+cityName(en,depot.id)+' for up to '+q.total+' coins. This adds trade for both realms.')){
        room-=q.n
        orders++
      }
    }
  }
}
