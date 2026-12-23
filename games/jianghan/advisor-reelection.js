import {cities,around,factionName,pair,tr} from './core.js'
import {objectives,rulers,votes,warningThreshold,warningText} from './realm.js'
import {support,willing} from './politics-shared.js'

// Count current, valid town votes only. If three towns support us, the
// second-longest term determines the date on which the majority lapses.
// Two expiring backers in the same county must not be counted as two losses.
export function electionOutlook(s,ballot){
  const a=s.player,risks=[]
  let current=0
  for(const row of votes(s)){
    if(row.winner!==a)continue
    current++
    const terms=row.ballots.filter(t=>t.choice===a).map(t=>{
      const b=s.cities[t.id].owner
      if(a===b)return {end:Infinity}
      const {alliance,endorse}=s.deals[pair(a,b)].until
      return {b,end:Math.min(alliance,endorse),kind:alliance<=endorse?'alliance':'endorse'}
    }).sort((x,y)=>y.end-x.end)
    if(terms[1].end<ballot)risks.push({...terms[1],name:tr(s,row.name+'郡',row.id)})
  }
  return {current,through:current-risks.length,risks:risks.sort((x,y)=>x.end-y.end)}
}

// Only use dated public bulletins, map ownership and visible treaties.
// A missing bulletin (e.g. a very old save) is not grounds for an exact date.
export function closestRival(s){
  if(s.sandbox)return
  const threats=[],rules=objectives(s)
  for(const id of rulers){
    const f=s.factions[id]
    if(id===s.player||!f.alive||!f.alerts?.length)continue
    for(const goal of rules){
      if(!f.alerts?.includes(goal.id))continue
      const text=warningText(f,goal)
      const last=s.logs.slice().reverse().find(v=>v.zh===text&&v.month<s.month)
      let due
      if(goal.id==='politics'){
        const september=s.month+(9-s.month%12+12)%12
        due=Math.max(goal.open_month,september)
        if(s.month>21&&s.month<=goal.open_month&&!last)due=undefined
      }else if(last){
        due=Math.max(s.month,goal.open_month,last.month+goal.streak-warningThreshold(goal.id))
      }
      threats.push({id,goal,due})
    }
  }
  return threats.sort((x,y)=>(x.due??s.month)-(y.due??s.month))[0]
}

export function raceAdvice(s,plan){
  if(s.sandbox||plan.target!=='politics'||plan.byId.politics.late)return
  const t=(...args)=>tr(s,...args),a=s.player
  const {goal,usable}=plan.byId.politics
  const finish=Math.max(goal.open_month,plan.ballot+12*Math.max(0,goal.streak-usable-1))
  const rival=closestRival(s)
  if(rival){
    const {id,goal:g,due}=rival,name=factionName(s,id)
    const supportAtRisk=support(s,id)===a
    const when=due===s.month?t('本月末','this month'):t('第 '+due+' 月','month '+due)
    const why=due==null?t(name+'正在争取「'+g.zh+'」，需防抢胜。',name+' has a '+g.en+' warning.'):
      t(name+'若持续达标，最早'+when+'可获'+g.zh+'。'+(due<finish?'早于我方连任。':due===finish?'与我方同月，仍须比较治绩。':''),
        name+' can win '+g.en+' as early as '+when+' if the streak holds.'+(due<finish?' That is before our second vote.':due===finish?' A same-month finish goes to the ranking.':''))
    const protectedPact=supportAtRisk?t('对方正拥立我方，勿毁约。','They back us. Keep the pact. '):''
    const action={
      economy:t('织造争客源，非急需的货物改向别家采购。','Weave goods and redirect optional purchases to other sellers.'),
      military:t('守住相邻郡治，留用铁和战马。','Fortify exposed seats and keep iron and horses in reserve.'),
      politics:t('优先续签能保住第二张城票的盟约。','Renew the alliances that preserve a second town vote.'),
      welfare:t('别等对方中断，本月先补齐摇摆郡的第二票。','Do not count on a setback. Secure the second town in a swing county now.')
    }[g.id]
    const how=protectedPact+action
    return {id,why,how,tab:{economy:'trade',military:'army',politics:'diplomacy',welfare:'goal'}[g.id]}
  }
  const market=objectives(s).find(g=>g.id==='economy')
  if(s.month<market.open_month-3)return
  const military=objectives(s).find(g=>g.id==='military')
  const nearby=new Set(cities(s,a).flatMap(c=>around(s,c.id).map(d=>d.owner)))
  for(const id of rulers){
    if(id===a||!s.factions[id].alive)continue
    const own=cities(s,id),n=own.length,seats=own.filter(c=>c.seat).length
    if(s.factions[id].aim!=='military'||n<military.target_b-2&&!(seats>=military.target_a&&n>=military.target_b*.6))continue
    const name=factionName(s,id)
    const why=t(name+'已据 '+n+'/'+military.target_b+' 城、'+seats+' 座郡治，稳固数尚不明。',name+' holds '+n+'/'+military.target_b+' towns and '+seats+' seats. Their readiness is unknown.')
    const how=willing(s,a,id,'alliance')?
      t('保留盟约，备好军需，防其先统一。','Keep the alliance and stock reserves to check expansion.'):
      t('加强郡治守备，限制铁马外销。','Defend seats and restrict iron and horse sales.')
    return {id,why,how,tab:'army'}
  }
  const merchant=rulers.find(b=>b!==a&&nearby.has(b)&&s.factions[b].aim==='economy'&&cities(s,b).filter(c=>c.seat).length>=2)
  if(merchant){
    const name=factionName(s,merchant)
    return {id:merchant,tab:'trade',why:t(name+'已据两座郡治，商路能向外延伸。',name+' controls two seats and can extend its markets.'),
      how:t('织造争客源，兼查我方是否会提前商胜。','Compete with woven goods. Check our own trade victory risk.')}
  }
}
