import {D, cities, cityName, factionName, hostile, level, pair, personName, pop, tr} from './core.js'
import {affinity, backing, payroll, support, treaties, willing} from './politics-shared.js'
import {envoy, refusal, score, unavailable} from './politics-diplomacy.js'
import {objectives, standing, votes} from './realm.js'
import {offered, quote, routes} from './trade.js'

const eligible=c=>pop(c)>0 && c.approval>=55 && c.order>=50 && !c.foodGap
const byRank=(a,b)=>b.rank-a.rank

// Read live ballots and the rolling ledger, not last month's frozen standings.
function council(s,city,route){
  const a=s.player, f=s.factions[a], own=cities(s,a), ballots=votes(s)
  const rule=objectives(s).find(x=>x.id===route)
  const home=own.find(c=>c.id===city?.id)||own[0]
  const free=f.cash-2*payroll(s,a)
  const rivals=Object.values(s.cities).filter(c=>c.owner!==a && s.factions[c.owner].alive && !hostile(s,a,c.owner))
  const available=b=>s.phase==='plan' && f.actions.length<2 && !f.actions.includes(b) &&
    !s.letters.some(m=>pair(m.a,m.b)===pair(a,b))
  return {s,a,f,own,home,free,rule,ballots,rivals,available,r:standing(s,a,ballots),t:(zh,en)=>tr(s,zh,en)}
}

// Negotiations use the same envoy and refusal check as the diplomacy panel.
// Only a trade request can be drafted. Binding terms always require a visit.
function proposal(ctx,b,kind,why,city){
  const {s,a,t,free,available}=ctx, rule=treaties[kind]
  if(!available(b)||free<rule.fee||unavailable(s,a,b,kind)||refusal(s,{a,b,kind}))return
  const name=factionName(s,b),renew=willing(s,a,b,kind),who=envoy(s,a,kind)
  const agent=who?personName(s,who.id):t('文吏','Clerk')
  const points=score(s,a,b,kind), action=t(renew?'续约':'发函',renew?'Renew':'Propose')
  const label=t(rule.zh,rule.en)
  const tip=kind==='commerce'&&ctx.rule.id==='politics'?t('通商累积关系，达到 25 时可争取结盟，再到 50 争取拥立。',
    'Trade builds relations. Seek an alliance at 25, then endorsement at 50.'):
    kind==='commerce'?t('回函通过后，等下次月初再下商单。','After acceptance, order goods at the next opening.'):
    kind==='alliance'?t('结盟后受袭可能须出兵或出资。','Allies may owe troops or money when attacked.'):
      t('拥立期间也要维持同盟。','Keep the alliance in force throughout the endorsement.')
  return {
    id:'pact-'+kind+'-'+b,tab:'diplomacy',city:city.id,local:{target:b},
    title:t(renew?'续签'+name+label+'约':({commerce:'与'+name+'通商',alliance:'与'+name+'结盟',endorse:'争取'+name+'拥立'})[kind],
      (renew?'Renew ':'Propose ')+label.toLowerCase()+' · '+name),
    why,how:t('在「'+label+'」核对'+agent+'的谈判分 '+points+'/'+rule.threshold+'，点「'+action+' · '+rule.fee+'」。',
      'Check '+agent+'’s score of '+points+'/'+rule.threshold+' under '+label+' and select “'+action+' · '+rule.fee+'”. ')+tip,
    ...(kind==='commerce'?{order:{type:'politics.letter',kind,other:b,city:city.id}}:{})
  }
}

function campaign(ctx){
  const {s,a,t,home,rivals,available,free}=ctx, candidates=[]
  if(backing(s,a))return
  for(const district of ctx.ballots){
    const held=district.ballots.filter(v=>v.choice===a).length
    const region=t(district.name,district.id)
    for(const row of district.ballots){
      const c=s.cities[row.id], b=c.owner
      if(!rivals.includes(c)||!eligible(c)||!available(b))continue
      const pledge=backing(s,b), ally=willing(s,a,b,'alliance'), trade=willing(s,a,b,'commerce')
      if(pledge && pledge!==a)continue
      const deal=s.deals[pair(a,b)]
      const renewal=['alliance','endorse'].find(k=>{
        const left=deal?.until[k]-s.month+1
        return pledge===a && left>=2 && left<=3
      })
      if(!renewal&&(held>=2||support(s,b)===a))continue
      const group=b.startsWith('N')
      const possible=district.ballots.filter(v=>s.cities[v.id].owner===b && eligible(s.cities[v.id])).length
      const rank=(renewal?500:0)+(held+possible>=2?200:0)+held*40+Number(ally)*30+Number(trade)*15+Number(group)*10+affinity(s,a,b)
      const why=renewal?t(region+'现有 '+held+' 张支持票，'+treaties[renewal].zh+'还剩 '+(deal.until[renewal]-s.month+1)+' 月，失效会影响拥立。',
        region+' has '+held+' supporting ballots. '+treaties[renewal].en+' expires in '+(deal.until[renewal]-s.month+1)+' months, putting support at risk.'):
        t(region+'已有 '+held+'/2 张支持票，'+factionName(s,b)+'在此有 '+possible+' 城符合投票条件。',
          region+' has '+held+'/2 supporting ballots and '+factionName(s,b)+' has '+possible+' eligible cities there.')
      const kind=renewal||(ally?'endorse':'alliance')
      const suggestion=proposal(ctx,b,kind,why,home)||(!trade&&!renewal&&proposal(ctx,b,'commerce',why,home))
      if(suggestion)candidates.push({rank,suggestion})
      else if(!renewal && trade && affinity(s,a,b)<treaties[kind].minRelation && free>=180 && !(deal.gift+3>s.month)){
        const name=factionName(s,b),need=treaties[kind]
        candidates.push({rank,suggestion:{id:'courtesy-'+b,tab:'diplomacy',city:home.id,local:{target:b},
          title:t('争取'+name+'支持','Build ties with '+name),why,
          how:t('当前关系 '+deal.affinity+'，'+need.zh+'要求 '+need.minRelation+'。可点「赠礼 · 180」在月末增加 8 点，再核对谈判分。',
            'Relations are '+deal.affinity+'. '+need.en+' requires '+need.minRelation+'. Use Gift · 180 for +8 at month end and check the proposal score again.')}})
      }
    }
  }
  return candidates.sort(byRank)[0]?.suggestion
}

export function politicsAdvice(s,city){
  const ctx=council(s,city,'politics')
  const {a,f,r,own,home,t,rule}=ctx
  if(!home)return []
  const wait=(9-s.month%12+12)%12, streak=f.streak?.politics||0
  const items=[], urgent=(id,title,why,how,tab='goal',c=home)=>items.push({id,title,why,how,tab,city:c.id})
  if(!r.seats)urgent('seat',t('先取得郡治','Secure a county seat'),
    t('现有 '+r.seats+' 座郡治，缺郡治会清空连届记录。','You hold '+r.seats+' seats. Without a seat the election streak resets.'),
    t('先在「九郡试票」查支持分布，再到天下查看邻近郡治的守备，评估能否收复。','Check County votes, then inspect nearby seats and their garrisons on the map.'))
  if(backing(s,a))urgent('pledge',t('核对己方拥立','Check your pledge'),
    t('本方拥立'+factionName(s,backing(s,a))+'，当前自得 '+r.votes+' 郡票。','You back '+factionName(s,backing(s,a))+' and currently hold '+r.votes+' county votes.'),
    t('在「现行条约」看拥立期限，到期后再争票。提前解约扣 8 信誉。','Check the endorsement expiry in Treaties and resume campaigning after expiry. Cancelling costs 8 reputation.'),'diplomacy')
  const weak=own.find(c=>!eligible(c))
  if(weak)urgent('restore-'+weak.id,t('恢复'+cityName(s,weak.id)+'投票权','Restore the vote in '+cityName(s,weak.id)),
    t('民心 '+weak.approval+'/55、治安 '+weak.order+'/50，缺粮或未达标都会弃票。',
      'Approval '+weak.approval+'/55 and order '+weak.order+'/50. Shortages or missed thresholds void the ballot.'),
    t('查看「十二月粮账」，粮足时选「足食」与「轻税」，月末再查民心和治安。',
      'Check the 12-month outlook. If grain permits, select Full Ration and Low Tax and check order and approval next month.'),'city',weak)
  const offer=campaign(ctx)
  if(offer)items.push(offer)
  if(f.breach===s.month)urgent('breach',t('重排表决计划','Reset the vote plan'),
    t('本月已有违约，月末连续届数将归零，仍需连续 '+rule.streak+' 届。','A breach this month resets the streak. You need '+rule.streak+' consecutive elections.'),
    t('查「九郡试票」保住已有支持，下届表决前不要主动解约。','Review County votes and keep current pledges intact until the next election.'))
  if(f.rep<rule.target_c)urgent('trust',t('积累信誉','Build reputation'),
    t('信誉 '+f.rep+'/'+rule.target_c+'，不足时拥立和九月表决都会受阻。','Reputation is '+f.rep+'/'+rule.target_c+', short of both endorsement and election requirements.'),
    t('保持通商并完成交货，或让同盟持续至少三个月。近三月没有违约时，季末有机会加 2 信誉。',
      'Complete deliveries under a trade pact or sustain an alliance for three months. With no recent breaches, this can earn 2 reputation at quarter end.'),'diplomacy')
  if(!items.length)urgent('envoys',t('安排使节','Plan your envoys'),
    t('本月已用 '+f.actions.length+'/2 次外交行动，同一政体只能交涉一次。','You used '+f.actions.length+'/2 actions. Each realm can be addressed once per month.'),
    t('查阅待复国书与条约剩余月数。余 2 至 3 月可续签，优先保住关键拥立和同盟。',
      'Review pending letters and treaties. Renew key alliances and endorsements with 2 or 3 months remaining.'),'diplomacy')
  const ballot={id:'ballot',city:home.id,tab:'goal',
    title:t(wait?'备战九月表决':'核对本月表决',wait?'Prepare for September':'Check this month’s election'),
    why:t('距九月 '+wait+' 个月，现有 '+r.votes+'/'+rule.target_a+' 郡票，已连续达标 '+streak+'/'+rule.streak+' 届。',
      wait+' months until September. You have '+r.votes+'/'+rule.target_a+' county votes and a streak of '+streak+'/'+rule.streak+'.'),
    how:t('在「九郡试票」查每郡的三城，两城支持可得一郡票。'+(wait<=1?'新函次月才有答复，先守住现有票。':'先争取只有一城支持的郡。'),
      'Check County votes. Two supporting cities win a county. '+(wait<=1?'Replies take a month, so protect existing support.':'Prioritize counties where you hold one ballot.'))}
  return [...items.slice(0,2),ballot]
}

// Count only qualifying value. Repeated purchases from the same realm or
// deliveries inside a single county must not inflate the network size.
function marketNetwork({s,a}){
  const partners={},counties={}
  let expiring=0
  for(const row of s.tradeHistory){
    if(!row.value||row.month<=s.month-12||row.buyer!==a&&row.seller!==a)continue
    const id=row.buyer===a?row.seller:row.buyer
    if(s.factions[id]?.alive&&row.month>(s.factions[id].founded||0))partners[id]=(partners[id]||0)+row.value
    for(const k of new Set([s.cities[row.from].county,s.cities[row.to].county]))counties[k]=(counties[k]||0)+row.value
    if(row.month===s.month-11)expiring+=row.value
  }
  return {partners,counties,expiring}
}

function connections(ctx,markets,network){
  const {s,a,t,r,rule,rivals,free,f}=ctx
  const offers=[],buys=[]
  const spend=f.streak?.economy?Math.min(free,f.cash-rule.target_e):free
  for(const home of markets)for(const other of rivals){
    if(!other.market.level)continue
    const b=other.owner, name=cityName(s,other.id)
    const roads=routes(D.edges,other.id,home.id)
    if(!roads.length)continue
    const peer=network.partners[b]||0, coverage=network.counties[other.county]||0
    const expand=Number(r.peers<rule.target_c&&peer<200)+Number(r.reach<rule.target_d&&coverage<200)
    const active=willing(s,a,b,'commerce'), left=s.deals[pair(a,b)]?.until.commerce-s.month+1
    const rank=expand*100+(home.id===ctx.home.id?5:0)-Math.min(...roads.map(p=>p.road.length))*10
    if((!active&&expand||active&&left>=2&&left<=3) && spend>=treaties.commerce.fee){
      const clear=roads.some(p=>p.road.every(e=>!s.blocked.includes(e.edge))&&p.cities.slice(1,-1).every(id=>{
        const owner=s.cities[id].owner
        return owner===a||owner===b||willing(s,a,owner,'passage')
      }))
      if(clear){
        const why=active?t('通商还余 '+left+' 个月，与该方近 12 月有效成交 '+peer+' 文，续签能保留商路。',
          'The trade pact has '+left+' months left. Renew to protect a route worth '+peer+' qualifying coins over 12 months.'):
          t('伙伴 '+r.peers+'/'+rule.target_c+'，覆盖 '+r.reach+'/'+rule.target_d+' 郡，'+name+'在三段路内。',
            'You have '+r.peers+'/'+rule.target_c+' partners and '+r.reach+'/'+rule.target_d+' counties. '+name+' is within three legs.')
        const suggestion=proposal(ctx,b,'commerce',why,home)
        if(suggestion)offers.push({rank:rank+(active&&peer>=200?250:0),suggestion})
      }
    }
    if(!active||spend<=0||(!expand&&r.trade>=rule.target_a))continue
    for(const g of D.market){
      const k=g.item
      if(s.sentOrders.some(o=>o.to===home.id&&o.item===k)||s.standing.some(o=>o.to===home.id&&o.item===k&&o.failures<3))continue
      const gap=home.market.target[k]-Math.max(home.market.stock[k],home[k])
      if(gap<=0||offered(other,k)<=0)continue
      const q=quote(s,{from:other.id,to:home.id,item:k,n:gap},spend)
      if(q.error||q.risk||q.total>q.value)continue
      const item=t(g.zh,g.en)
      buys.push({rank:rank+Math.min(90,Math.floor(q.payment/5)),suggestion:{
        id:'purchase-'+home.id+'-'+other.id+'-'+k,city:home.id,tab:'trade',
        local:{market:home.id,item:k,from:other.id,qty:q.n,minimum:1,road:q.path,limit:q.total,repeat:false,protect:null},
        title:t('从'+name+'采购'+item,'Buy '+item.toLowerCase()+' from '+name),
        why:t(cityName(s,home.id)+'月初缺 '+(home.market.target[k]-home.market.stock[k])+' 件'+item+'，当前可购 '+q.n+' 件，含运费 '+q.total+' 文。',
          cityName(s,home.id)+' opened '+(home.market.target[k]-home.market.stock[k])+' units short. '+q.n+' units cost '+q.total+' with freight.'),
        how:t('在「采购与调拨」复核起运城和限总价，再点「买入」。伙伴与郡各满 200 文有效成交才计数，运费不计。',
          'Verify the origin and limit under Purchase and transfer before buying. Each partner and county needs 200 qualifying coins excluding freight.')
      }})
    }
  }
  return [offers.sort(byRank)[0]?.suggestion,buys.sort(byRank)[0]?.suggestion]
}

function exportPlan(ctx,markets){
  const {s,t,r,rule}=ctx, options=[]
  for(const c of markets)for(const g of D.market){
    const k=g.item
    if(c.saleNext[k]||k==='grain')continue
    const surplus=Math.max(0,Math.min(c.market.stock[k],c[k])-c.market.reserve[k]-(c.imported[k]||0))
    if(!surplus)continue
    const label=t(g.zh,g.en),held=c.sale[k]?.off
    options.push({rank:surplus*c.market.price[k],suggestion:{
      id:'exports-'+c.id+'-'+k,tab:'trade',city:c.id,local:{market:c.id,item:k,protect:null},
      title:t((held?'评估放售':'核对外销')+' · '+cityName(s,c.id)+label,(held?'Consider listing ':'Review exports of ')+label.toLowerCase()+' · '+cityName(s,c.id)),
      why:t('近 12 月出口 '+r.exports+'/'+rule.target_b+' 文，扣除保有线和进口货后，'+label+'有 '+surplus+' 件余量。',
        'Exports are '+r.exports+'/'+rule.target_b+' coins. '+surplus+' units remain beyond reserves and imported stock.'),
      how:t('在「本城外销」检查保有线，确认营造和军需后再公开出售。新政策下月生效，买方有缺口并签收才可能计入出口。',
        'Check the export reserve against building and army needs before listing. Policy changes start next month. Only deliveries against buyer shortages can qualify.')
    }})
  }
  return options.sort(byRank)[0]?.suggestion
}

export function tradeAdvice(s,city){
  const ctx=council(s,city,'economy')
  const {a,f,own,home,t,r,rule}=ctx
  if(!home)return []
  const network=marketNetwork(ctx),markets=own.filter(c=>c.market.level&&level(c,'market'))
  const [offer,buy]=connections(ctx,markets,network)
  const items=[]
  if(offer)items.push(offer)
  if(!markets.length)items.push({id:'market',tab:'build',city:home.id,
    title:t('开设集市','Open a market'),
    why:t('本方可用集市 0 座，外贸双方都需要集市。','You have 0 active markets. Both sides need a market to trade.'),
    how:t('在营造中查看集市，核对役力和材料后建造或修复。待月初行市更新后再发通商函。',
      'Inspect the market under Construction. Build or repair it when labor and materials permit, then seek a pact after the next market opening.')})
  if(markets.length&&r.exports<rule.target_b){
    const sale=exportPlan(ctx,markets),c=markets.find(c=>c.id===home.id)||markets[0]
    items.push(sale||{id:'weave',tab:'city',city:c.id,
      title:t('准备自产货源','Prepare local goods'),
      why:t('近 12 月出口 '+r.exports+'/'+rule.target_b+' 文，调拨与转售进口货无法补足差额。',
        'Exports are '+r.exports+'/'+rule.target_b+' coins. Transfers and resold imports do not qualify.'),
      how:t('粮足时查看工户并考虑「织造」。下月去贸易查看商品的可售量和保有线。',
        'If grain allows, check artisans and consider Weave. Review the supply and reserve of goods in Trade next month.')})
  }
  if(buy)items.push(buy)
  if(!items.length||r.exports>=rule.target_b&&f.cash>=rule.target_e)items.push({
    id:'network',tab:'trade',city:home.id,title:t('核对商路覆盖','Review trade coverage'),
    why:t('伙伴 '+r.peers+'/'+rule.target_c+'，覆盖 '+r.reach+'/'+rule.target_d+' 郡，下月移出统计 '+network.expiring+' 文。',
      'Partners '+r.peers+'/'+rule.target_c+', counties '+r.reach+'/'+rule.target_d+'. '+network.expiring+' coins expire next month.'),
    how:t('查「最近外贸」，优先补足不同郡的真实缺口。每个伙伴和郡各需 200 文有效成交。',
      'Review recent trade and prioritize genuine shortages in new counties. Each partner and county needs 200 qualifying coins.')})
  const savings={id:'treasury',tab:'goal',city:home.id,
    title:t(f.cash<rule.target_e?'预留商贸国库':'守住商贸进度',f.cash<rule.target_e?'Build the treasury':'Protect the trade streak'),
    why:t('国库 '+f.cash+'/'+rule.target_e+' 文，近 12 月有效成交 '+r.trade+'/'+rule.target_a+' 文，连续达标 '+(f.streak?.economy||0)+'/'+rule.streak+' 月。',
      'Treasury '+f.cash+'/'+rule.target_e+', trade '+r.trade+'/'+rule.target_a+' in 12 months, streak '+(f.streak?.economy||0)+'/'+rule.streak+' months.'),
    how:t('在霸业核对其余条件。按当前兵员与官员至少留两月薪饷 '+2*payroll(s,a)+' 文，再安排采购与营造。',
      'Check other requirements under Goals. Reserve '+2*payroll(s,a)+' coins for two months of current military and officer pay before buying or building.')}
  return [...items.slice(0,2),savings]
}
