import {D,pop,cities,around,level,regular,hostile,log,cityName,factionName} from './core.js'
import {affinity,freePerson,release,support,willing} from './politics-shared.js'

export const rulers=['F1','F2','F3','F4','F5','F6']
const sum=(list,get)=>list.reduce((v,r)=>v+get(r),0)
export const objectives=s=>s.classic?D.victory:D.victory.map(v=>D.balanced.find(a=>a.id===v.id)||v)
export function votes(s){
  const list=[]
  for(const c of Object.values(s.cities)){
    const home=c.owner
    const candidate=support(s,home)||(rulers.includes(home)?home:'')
    const valid=pop(c)>0&&c.approval>=55&&c.order>=50&&!c.foodGap
    const district=list[Number(c.county.slice(1))-1]??={id:c.county,name:c.region,ballots:[],winner:''}
    district.ballots.push({id:c.id,choice:valid?candidate:''})
    if(valid&&candidate&&district.ballots.filter(v=>v.choice===candidate).length>=2)district.winner=candidate
  }
  return list
}
export function standing(s,id,ballots=votes(s)){
  const f=s.factions[id], own=cities(s,id).filter(c=>pop(c)>0)
  const seat=own.filter(c=>c.seat), secure=seat.filter(c=>c.order>=50&&c.wall>=30&&regular(c)>=60).length
  const counties=ballots.filter(x=>x.winner===id).length
  const partners={},regions={}
  let exports=0,trade=0
  for(const o of s.tradeHistory){
    if((o.buyer!==id&&o.seller!==id)||o.month<=s.month-12||!o.value)continue
    const other=o.seller===id?o.buyer:o.seller
    if(s.factions[other]?.alive&&o.month>(s.factions[other].founded||0))partners[other]=(partners[other]||0)+o.value
    for(const j of new Set([s.cities[o.from].county,s.cities[o.to].county]))regions[j]=(regions[j]||0)+o.value
    trade+=o.value
    if(o.seller===id)exports+=o.value
  }
  const enough=map=>Object.values(map).filter(n=>n>=200).length
  const peers=enough(partners), reach=enough(regions)
  const accepted=sum(f.arrivals||[],a=>a.month>s.month-24?a.n:0),peace=f.peaceful.some(t=>t>s.month-24)
  const qualified=own.filter(c=>c.approval>=75&&c.order>=70&&c.health>=75&&c.grain>=3*pop(c)&&
    pop(c)<=[900,1200,1600,2000][level(c,'housing')]&&!c.foodGap&&!c.ledger.armyShortage)
  const fit=(accepted>=80||peace)&&own.every(c=>!c.ledger.salaryGap&&!c.ledger.wageGap)
  const score=Math.min(25,own.length+2*seat.length)+Math.floor(sum(own,c=>c.approval+c.order+c.health)/(12*Math.max(1,own.length)))+
    Math.min(25,Math.floor(trade/240))+Math.min(25,2*counties+Math.floor(f.rep/10))
  return {secure,seats:seat.length,owned:own.length,votes:counties,trade,exports,reach,peers,accepted,peace,fit,
    qualified:qualified.map(c=>c.id),score,mood:sum(own,c=>c.approval)/Math.max(own.length,1)}
}
// The public bulletin is also how the adviser dates a running warning.
export const warningThreshold=id=>id==='welfare'?3:1
export const warningText=(f,v)=>f.name+' 正在争取「'+v.zh+'」'
export function judge(s){
  const ballot=votes(s),eligible=[],goals=objectives(s)
  const market=goals.find(x=>x.id==='economy'),military=goals.find(x=>x.id==='military')
  for(const id of rulers){
    const f=s.factions[id]
    if(!f.alive)continue
    const own=cities(s,id)
    if(!own.length)continue
    f.arrivals=(f.arrivals||[]).filter(x=>x.month>s.month-24)
    const n=sum(own,c=>c.ledger.immigrants||0)
    if(n)f.arrivals.push({month:s.month,n})
    const r=standing(s,id,ballot),st=f.streak??={}
    f.stats=r
    st.military=r.seats>=military.target_a&&r.owned>=military.target_b&&r.secure>=military.target_c?(st.military||0)+1:0
    st.economy=r.trade>=market.target_a&&r.exports>=market.target_b&&r.peers>=market.target_c&&r.reach>=market.target_d&&f.cash>=market.target_e?(st.economy||0)+1:0
    if(!r.seats||f.breach===s.month||support(s,id))st.politics=0
    else if(s.month%12===9)st.politics=r.votes>=6&&f.rep>=60?(st.politics||0)+1:0
    const stable=own.map(c=>{
      c.goodMonths=r.fit&&r.qualified.includes(c.id)&&!c.changed&&c.peacefulMonth!==s.month?(c.goodMonths||0)+1:0
      return c.goodMonths
    }).sort((a,b)=>b-a)
    st.welfare=stable[3]||0
    const wins=goals.filter(v=>s.month>=v.open_month&&st[v.id]>=v.streak).map(v=>v.id)
    if(r.owned===27&&!wins.includes('military'))wins.unshift('military')
    const alerts=goals.filter(v=>st[v.id]>=warningThreshold(v.id))
    f.warning=!!alerts.length
    for(const v of alerts)if(!f.alerts?.includes(v.id))log(s,warningText(f,v),f.en+' is close to '+v.en,'*')
    f.alerts=alerts.map(v=>v.id)
    eligible.push({id,wins,all:r.owned===27,rep:f.rep,cash:f.cash,...r})
  }
  if(s.sandbox&&s.factions[s.player].alive)return
  const sort=(a,b)=>Number(b.all)-Number(a.all)||b.score-a.score||b.rep-a.rep||b.mood-a.mood||b.cash-a.cash||a.id.localeCompare(b.id)
  const winner=eligible.filter(t=>t.wins.length).sort(sort)[0]|| (s.month>=120?eligible.sort(sort)[0]:null)
  if(winner||(!s.auto&&!s.factions[s.player].alive)||!eligible.length){
    s.result={winner:winner?.id||'',paths:winner?.wins||[],month:s.month,rank:eligible.sort(sort)}
    s.phase='over'
  }
}
export function remit(s){
  for(const c of Object.values(s.cities)){
    const f=s.factions[c.owner],host=s.factions[f.sanctuary]
    if(host?.alive&&f.sanctuaryCity===c.id&&f.sanctuaryEnd>=s.month&&c.ledger.tax){
      const rent=Math.floor(c.ledger.tax*.3)
      f.cash-=rent;host.cash+=rent;c.ledger.rent=rent
    }
  }
}

// Empty provinces keep their owner until the third consecutive census.
// The treasury is shared once between the new independent cities.
export function census(s){
  for(const id of rulers){
    const f=s.factions[id],own=cities(s,id)
    if(!f.alive||!own.length)continue
    f.emptyMonths=own.some(c=>pop(c)>0)?0:(f.emptyMonths||0)+1
    if(f.emptyMonths<3||s.accessions.some(x=>x.a===id))continue
    const share=Math.floor(f.cash/own.length), extra=f.cash%own.length
    f.cash=0
    f.alive=false
    for(const p of Object.values(s.people)){
      if(p.owner===id)freePerson(s,p)
      else if(p.captor===id)release(s,p)
    }
    const reset=new Set([id])
    for(const [i,c] of own.entries()){
      const local='N'+c.id.slice(1)
      reset.add(local)
      s.factions[local]={...D.factions.find(v=>v.id==='N'),id:local,name:c.name,capital:c.id,alive:true,
        founded:s.month,cash:share+(i===0?extra:0),rep:50,tech:[],science:0,actions:[],peaceful:[],goal:'local'}
      Object.assign(c,{owner:local,auto:false,governor:'',general:'',sale:{},saleNext:{},retail:false,autoTrade:false,
        registered:0,welcome:true,goodMonths:0,tax:'standard',ration:'full',craft:'mixed'})
      s.intel[local]={}
    }
    for(const [key,d] of Object.entries(s.deals))if(reset.has(d.a)||reset.has(d.b))delete s.deals[key]
    s.wars=s.wars.filter(k=>!k.split('|').some(x=>reset.has(x)))
    s.letters=s.letters.filter(m=>{
      if(!reset.has(m.a)&&!reset.has(m.b))return true
      if(!reset.has(m.a))s.factions[m.a].cash+=m.fee
      return false
    })
    s.duties=s.duties.filter(v=>![v.actor,v.ally,v.enemy].some(x=>reset.has(x)))
    s.standing=s.standing.filter(o=>!reset.has(o.buyer)&&!reset.has(o.seller))
    log(s,f.zh+' 已连续三月无人，辖城各自独立。',f.en+' dissolved after three empty months.','*')
  }
}
function preservesLinks(s,own,removed){
  const remaining=own.filter(c=>c!==removed)
  if(!remaining.length)return false
  const seen=new Set([remaining[0].id])
  for(const id of seen) for(const c of around(s,id))if(remaining.includes(c))seen.add(c.id)
  return seen.size===remaining.length
}
export function displaced(s){
  return Object.values(s.factions).filter(f=>f.alive&&!cities(s,f.id).length)
    .sort((a,b)=>Math.max(0,...rulers.map(id=>affinity(s,b.id,id)))-Math.max(0,...rulers.map(id=>affinity(s,a.id,id)))||a.id.localeCompare(b.id))
}
export function recordAllies(s){
  s.alliesAtDefeat={}
  for(const f of displaced(s)){
    if(!rulers.includes(f.id))continue
    const allies=rulers.filter(id=>willing(s,f.id,id,'alliance')&&affinity(s,f.id,id)>=50)
    s.alliesAtDefeat[f.id]={rep:f.rep,allies}
  }
}
export function shelter(s,f,h){
  const snapshot=s.alliesAtDefeat?.[f.id]
  const ally=snapshot?snapshot.allies.includes(h.id):willing(s,f.id,h.id,'alliance')&&affinity(s,f.id,h.id)>=50
  if(!rulers.includes(f.id)||f.exiled||h.hosted||!h.alive||!ally)return
  const own=cities(s,h.id),human=h.id===s.player&&!s.auto
  if(own.length<(human?2:3)||(!human&&(snapshot?.rep??f.rep)<60))return
  return own.filter(c=>c.id!==h.capital&&!c.changed&&!s.accessions.some(x=>x.city===c.id)&&
    !around(s,c.id).some(n=>hostile(s,h.id,n.owner))&&(human||preservesLinks(s,own,c)))
    .sort((a,b)=>pop(a)-pop(b)||a.id.localeCompare(b.id))[0]
}
export function settleRealms(s){
  for(const f of displaced(s)){
    const hosts=rulers.map(id=>s.factions[id]).sort((a,b)=>affinity(s,b.id,f.id)-affinity(s,a.id,f.id)||b.cash-a.cash||a.id.localeCompare(b.id))
    for(const host of hosts){
      const c=shelter(s,f,host)
      if(!c)continue
      if(host.id===s.player&&!s.auto){
        if(s.asylum?.[f.id]===undefined){s.request={id:f.id,city:c.id};s.phase='asylum';return false}
        if(!s.asylum[f.id])continue
      }
      Object.assign(f,{exiled:true,sanctuary:host.id,sanctuaryEnd:s.month+12,sanctuaryCity:c.id,capital:c.id,streak:{}})
      host.hosted=true
      c.owner=f.id;c.goodMonths=0;c.auto=false;c.tax='standard';c.ration='full';c.craft='mixed'
      Object.assign(c,{retail:false,autoTrade:false,sale:{},saleNext:{}})
      for(const p of Object.values(s.people)){
        if(p.owner===host.id&&p.city===c.id&&p.role!=='captive')p.owner=f.id
        if(p.owner===f.id&&p.role!=='captive'&&p.city!==c.id){p.city=c.id;p.role='idle'}
      }
      log(s,host.name+' 以 '+c.name+' 收留 '+f.name+' 流亡府署。',host.en+' gave '+cityName({...s,lang:'en'},c.id)+' to '+f.en+'.','*')
      break
    }
  }
  for(const f of displaced(s)){
    f.alive=false
    const last=[...s.clashes].reverse().find(v=>v.conquest&&v.loser===f.id)
    const to=s.factions[last?.winner]
    if(to&&cities(s,to.id).length)to.cash+=f.cash
    f.cash=0
    for(const p of Object.values(s.people)){
      if(p.owner===f.id){p.city=p.home;freePerson(s,p)}
      else if(p.captor===f.id)release(s,p)
    }
    for(const d of Object.values(s.deals))if(d.a===f.id||d.b===f.id)d.until={}
    s.duties=s.duties.filter(d=>![d.ally,d.enemy,d.actor].includes(f.id))
    s.standing=s.standing.filter(o=>o.buyer!==f.id&&o.seller!==f.id)
    for(const v of Object.values(s.factions))if(v.sanctuary===f.id)v.sanctuary=''
    s.wars=s.wars.filter(k=>!k.split('|').includes(f.id))
    log(s,f.name+' 退出天下之争。',factionName(s,f.id)+' has fallen.','*')
  }
  return true
}
