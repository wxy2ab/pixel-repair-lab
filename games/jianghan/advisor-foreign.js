import {militaryStores} from './advisor-stores.js'
import {openFronts} from './advisor-ballot.js'
import {D,cities,around,pair,hostile,pop,civ,cityName,factionName} from './core.js'
import {backing,affinity,willing,payroll,treaties} from './politics-shared.js'
import {refusal,unavailable} from './politics-diplomacy.js'
import {routes,quote} from './trade.js'
import {objectives,standing,votes} from './realm.js'

// A shipment stops counting twelve months after delivery. Plan for the
// next settlement so a single expiring port doesn't break the streak.
function book(s,a){
  const partners={},counties={}
  for(const t of s.tradeHistory){
    if(t.month<=s.month-12||!t.value||t.buyer!==a&&t.seller!==a)continue
    const other=t.buyer===a?t.seller:t.buyer
    if(t.month>(s.factions[other].founded||0))partners[other]=(partners[other]||0)+t.value
    for(const id of new Set([s.cities[t.from].county,s.cities[t.to].county]))
      counties[id]=(counties[id]||0)+t.value
  }
  return {partners,counties}
}

function markets(s,offer,ctx){
  const {a,f,own,zh,en,economy,goal}=ctx
  for(const c of own){
    const city=c.id,z=cityName(zh,city),e=cityName(en,city)
    const n=Math.ceil(civ(c)/100)
    if(!c.market.level)continue
    if(!c.retail&&c.market.merchants>=40&&c.goods>=n)
      offer({type:'politics.retail',city},`${z}开启募商，按现有人口每月用 ${n} 商品换 ${12*n} 文。`,
        `Enable retail in ${e}. At current population, ${n} goods yield ${12*n} coins a month.`)
    if(!c.fair&&s.month%3===0&&c.goods>=145&&c.order>=45){
      const qty=10*c.market.level
      offer({type:'politics.fair',city,fair:'merchant'},`${z}用 ${qty} 商品开行商集，变现补充国库。`,
        `Hold a merchant fair in ${e} with ${qty} goods for treasury income.`)
    }
    if(!economy)continue
    if(!c.manualOrders.craft&&c.craft!=='goods'&&c.goods<210&&c.grain>=3*pop(c))
      offer({type:'economy.policy',field:'craft',value:'goods',city},`${z}改产商品，补足募商和出口货源。`,
        `Make goods in ${e} to supply local retail and exports.`)
    if(!c.manualOrders.tax&&c.tax!=='heavy'&&f.cash<goal.target_e&&c.approval>=65&&c.order>=60&&c.grain>=3*pop(c))
      offer({type:'economy.policy',field:'tax',value:'heavy',city},`${z}民心 ${c.approval}，本月用重税积攒 ${goal.target_e} 文国库，留意下季民心。`,
        `Approval in ${e} is ${c.approval}. Raise taxes this month toward ${goal.target_e} coins. Check approval next quarter.`)
  }
}

// A ruler cannot endorse us while tied on county votes. Secure a majority
// in one independent county first. Concentrate gifts on the two towns
// needed to win it, preferring those away from hostile armies.
function districts(s,a,ballot){
  const picks=[]
  for(const row of ballot){
    if(row.winner===a)continue
    const needed=2-row.ballots.filter(v=>v.choice===a).length
    const towns=[]
    for(const v of row.ballots){
      const c=s.cities[v.id],b=c.owner
      if(!b.startsWith('N')||backing(s,b)||hostile(s,a,b))continue
      const near=around(s,c.id).map(d=>d.owner)
      const danger=near.filter(x=>x!==a&&x.startsWith('F')).length
      const atWar=s.wars.some(k=>k.split('|').includes(b))
      const score=affinity(s,a,b)*3-danger*15-(atWar?100:0)
      towns.push({b,score})
    }
    if(towns.length<needed)continue
    const top=towns.sort((x,y)=>y.score-x.score).slice(0,needed)
    const safe=row.ballots.every(v=>s.cities[v.id].owner.startsWith('N'))
    const secure=safe?50-row.ballots.filter(v=>around(s,v.id).some(d=>s.factions[d.owner].aim==='military')).length*6:0
    const seat=row.ballots.some(v=>s.cities[v.id].owner===a)
    picks.push({top,score:top.reduce((n,v)=>n+v.score,secure+(seat?1000:needed===1?130:0))})
  }
  const priority=new Map()
  picks.sort((x,y)=>y.score-x.score).forEach(({top},i)=>{
    for(const {b} of top)priority.set(b,i===0?180:i===1&&picks[0].top.length===1?152:i===1?67:20)
  })
  return priority
}

function diplomacy(s,offer,ctx){
  const {a,f,own,zh,en,economy,reserve,partners,counties}=ctx
  const city=own[0].id
  // Keep routes to the ports through the first round of renewals.
  const tradeThrough=ctx.policy?.exposed?16:10
  const frontier=ctx.policy?openFronts(s,ctx.policy,own):economy&&own.length<4?new Set(own.flatMap(c=>around(s,c.id)).map(d=>d.owner).filter(b=>b.startsWith('N')||own.length<=2&&s.factions[b].aim==='economy'&&!(partners[b]>=1000))):new Set()
  for(const m of s.letters){
    if(m.b!==a||m.answer!=null||m.month>=s.month)continue
    const t=treaties[m.kind]
    const rival=!economy&&s.factions[m.a].aim==='economy'&&['commerce','passage'].includes(m.kind)&&s.month>tradeThrough
    const accept=!rival&&!frontier.has(m.a)&&['commerce','truce','passage','alliance','ransom'].includes(m.kind)&&!unavailable(s,m.a,a,m.kind,m,true)
    offer({type:'politics.reply',city,id:m.id,accept},
      `${accept?'接受':'谢绝'}${factionName(zh,m.a)}的${t.zh}来函，${accept?'维持往来。':'避免无效或牵制我方的承诺。'}`,
      `${accept?'Accept':'Decline'} ${factionName(en,m.a)}’s ${t.en} proposal ${accept?'to sustain relations.':'to avoid an invalid or restrictive commitment.'}`)
  }
  for(const d of s.duties){
    if(d.actor!==a||d.done||d.paid||d.campaign||f.cash<reserve+300)continue
    offer({type:'politics.help',city,id:d.id},`拨 300 文援助${factionName(zh,d.ally)}，避免失约扣信誉。`,
      `Send 300 coins to ${factionName(en,d.ally)} to honor the alliance and protect reputation.`)
  }
  const ballot=votes(s), myVotes=ballot.filter(x=>x.winner===a).length
  const districtsWanted=economy?null:districts(s,a,ballot)
  const ranks=[], access=new Map()
  const add=(b,kind,rank,cn,us)=>ranks.push({b,kind,rank,cn,us})
  for(const g of Object.values(s.factions)){
    const b=g.id
    if(!g.alive||a===b||s.letters.some(m=>pair(a,b)===pair(m.a,m.b)))continue
    if(frontier.has(b))continue
    if(hostile(s,a,b)){
      add(b,'truce',1000,'止战以保护商路和城池','protect towns and trade from war')
      continue
    }
    const towns=cities(s,b)
    if(!towns.length)continue
    const distance=Math.min(...own.flatMap(c=>towns.flatMap(d=>routes(D.edges,c.id,d.id).map(r=>r.road.length))))
    const direct=distance===1
    const missing=towns.some(c=>!(counties[c.county]>=200))
    const ally=willing(s,a,b,'alliance'), trade=willing(s,a,b,'commerce')
    const rel=affinity(s,a,b), pledge=backing(s,b)
    const ruler=b.startsWith('F')
    const active=pledge===a
    const eligible=(!pledge||active)&&!Object.values(s.deals).some(r=>r.candidate===b&&r.until.endorse>=s.month)
    const stakes=ballot.filter(x=>x.winner!==a&&x.ballots.some(v=>s.cities[v.id].owner===b))
    const gains=stakes.filter(x=>x.ballots.filter(v=>v.choice===a||s.cities[v.id].owner===b).length>=2).length
    // A growing house can deliver several counties on a single pledge.
    // Seek a rival's backing while it has fewer votes and no backers yet.
    let value=active?190:districtsWanted?.get(b)||0
    if(!active&&ruler&&gains){
      const army=ctx.policy?.coalition?190:122
      const merchant=ctx.policy?.coalition&&ctx.policy.contested?135:88
      const priority={military:army,economy:merchant,welfare:57,politics:44}
      value=(priority[g.aim]??44)+gains*16
    }
    if(!active&&ruler&&g.aim==='politics'&&(towns.length===1||!ballot.some(v=>v.winner===b)||rel>20&&ballot.filter(v=>v.winner===b).length<myVotes))value=194
    // A pledge may not flip a county alone. Court two allied houses that
    // can deliver a joint majority before either has formally endorsed us.
    const shared=ctx.policy?.reelection&&ctx.policy.exposed&&ruler&&!active&&!gains&&
      g.aim==='military'&&eligible&&rel>=treaties.alliance.minRelation&&stakes.find(row=>
        row.ballots.some(v=>{
          const other=s.cities[v.id].owner
          return other!==b&&other.startsWith('F')&&willing(s,a,other,'alliance')
        }))
    if(shared)value=140
    const logistics=(direct?70:distance<=3?35:0)+(missing?25:0)+(partners[b]>=200?0:10)
    if(!economy&&eligible&&value){
      // A proposal locks this partner until their answer next month.
      // Renew a pivotal alliance before asking for a pledge. The normal
      // availability check accepts renewals only with 2–3 months left.
      const borderPledge=ctx.policy?.reelection&&ctx.policy.exposed&&gains>=1&&ruler&&g.aim==='military'
      const pivotal=ctx.policy&&ally&&(gains>=2||borderPledge)&&rel>=treaties.endorse.minRelation
      const joint=shared&&'争取与盟友凑齐'+shared.name+'郡的两张城票'
      const jointly=shared&&'combine two allied town votes in '+shared.id
      if(ally)add(b,'endorse',active?700:450+value,active?'续约保住九月郡票':
        gains?'若各城都能投票，最多可帮我方再得 '+gains+' 郡':joint||'先争取城票，再找同郡第二城',
        active?'renew support for September':gains?'seek up to '+gains+' more county votes if their towns qualify':jointly||'secure a town, then seek a second in the county')
      const renewal=ally?(s.deals[pair(a,b)].until.alliance-s.month+1):0
      add(b,'alliance',active?750:pivotal?740:213+value,
        ally?'盟约还剩 '+renewal+' 个月，先续盟，以免等候回函时错过续约期':joint||'结盟后，关系达 50、我方信誉达 60 才能请求拥立',
        ally?'renew with '+renewal+' months left so a pending reply will not cost us the renewal window':jointly||'prepare for endorsement at 50 relations and 60 reputation')
      if(!active&&rel<(ally?50:25)&&!(s.deals[pair(a,b)]?.gift+3>s.month))
        add(b,'gift',120+value+Math.min(rel,25)+(trade?24:0)+(s.month===1&&value>=150?30:0),'关系提升 8，争取'+(ally?'拥立':'结盟'),'raise relations by 8 toward '+(ally?'endorsement':'alliance'))
    }
    if(!economy&&active)continue
    const keepPeace=ctx.policy?.exposed&&s.month<=3&&direct&&ruler&&g.aim==='welfare'&&!trade
    if(keepPeace)value+=200
    if(!economy&&direct&&g.aim==='military'&&!trade)value+=125
    if(!economy&&direct&&own.length===1&&!ruler&&!trade)value+=140
    if(!economy&&g.aim==='economy'&&s.month>tradeThrough)continue
    if(economy&&distance===Infinity)continue
    if(!economy&&!eligible&&!direct)continue
    add(b,'commerce',economy?180+logistics+(trade&&partners[b]?30:0):(!trade?135:65)+value+(direct?10:0),
      keepPeace?'趁开局休战期先稳住郡治旁的边界，等回函生效再调走主力':'开放两地集市，增加成交和关系',
      keepPeace?'secure the border by our only seat during the opening peace. Wait for acceptance before committing the main force':'open the markets for trade and improve relations')
    if(economy&&distance<=2){
      let hosts=0
      for(const c of own)for(const d of Object.values(s.cities)){
        if([a,b].includes(d.owner)||counties[d.county]>=200)continue
        if(routes(D.edges,c.id,d.id).some(r=>r.cities.slice(1,-1).some(id=>s.cities[id].owner===b)))hosts++
      }
      if(hosts)access.set(b,hosts)
    }
  }
  for(const [b,n] of access)add(b,'passage',200+Math.min(n,6)*10,'让商队过境，开拓尚未达标的郡','reach new counties by caravan')
  for(const {b,kind,cn,us} of ranks.sort((x,y)=>y.rank-x.rank)){
    if(f.actions.length>=2)break
    if(f.actions.includes(b))continue
    const gift=kind==='gift', cost=gift?180:treaties[kind].fee
    if(cost&&f.cash<reserve+cost)continue
    if(!gift&&(unavailable(s,a,b,kind)||refusal(s,{a,b,kind})))continue
    const o=gift?{type:'politics.gift',city,other:b}:{type:'politics.letter',city,other:b,kind}
    let note='',detail=''
    // Name the county at stake once the envoy order has been selected.
    // A town on its own does not deliver a county. Only count live ballots.
    if(ctx.policy?.modern){
      const live=ballot.filter(row=>row.ballots.some(v=>s.cities[v.id].owner===b))
      const held=row=>row.ballots.filter(v=>v.choice===a).length
      const atRisk=live.find(row=>held(row)>=2&&row.ballots.filter(v=>v.choice===a&&s.cities[v.id].owner!==b).length<2)
      const swing=live.find(row=>held(row)===1&&row.ballots.some(v=>s.cities[v.id].owner===b&&v.choice!==a))
      const row=atRisk||swing
      if(row&&['endorse','alliance','gift','commerce'].includes(kind)){
        const v=row.ballots.find(v=>s.cities[v.id].owner===b&&(atRisk?v.choice===a:v.choice!==a))
        const town=cityName(en,v.id)
        note='。'+row.name+(atRisk?'郡的票取决于'+cityName(zh,v.id)+'的支持':'郡已有一城支持，争取'+cityName(zh,v.id)+'的第二张城票')
        detail='. '+(atRisk?'We need '+town+' to keep the vote in ':'Seek a second town vote from '+town+' in ')+row.id
      }
    }
    offer(o,`向${factionName(zh,b)}${gift?'赠礼':'发'+treaties[kind].zh+'函'}（${cost} 文），${cn}${note}。`,
      `Send ${factionName(en,b)} ${gift?'a gift':(/^[AEIOU]/.test(treaties[kind].en)?'an ':'a ')+treaties[kind].en+' proposal'} (${cost} coins) to ${us}${detail}.`)
  }
}

function imports(s,offer,ctx){
  const {a,f,own,zh,en,economy,goal,partners,counties,reserve}=ctx
  const progress=standing(s,a),list=[]
  const urgent=progress.trade<goal.target_a+1700
  for(const to of own){
    if(!to.market.level)continue
    for(const from of Object.values(s.cities)){
      const b=from.owner
      if(b===a||!willing(s,a,b,'commerce'))continue
      const newCounty=!(counties[from.county]>=200),newPeer=!(partners[b]>=200)
      for(const {item,zh:name,en:label} of D.market){
        const gap=to.market.target[item]-Math.max(to[item],to.market.stock[item])
        if(gap<1||economy&&item==='goods'&&to.craft==='goods'&&to.goods>=60)continue
        const hungry=item==='grain'&&to.grain<3*pop(to)
        if(!hungry&&!(economy?urgent||newCounty||newPeer:f.rep<60))continue
        const funds=Math.min(f.cash-reserve,hungry?1200:economy&&f.cash>goal.target_e?1100:380)
        const q=quote(s,{from:from.id,to:to.id,item,n:gap},funds)
        if(q.error||q.risk||!hungry&&q.payment<50)continue
        const rank=(hungry?500:0)+(newCounty?130:0)+(newPeer?55:0)+(q.payment>=200?70:0)+q.value/q.total*20
        list.push({from,to,item,q,rank,name,label,hungry})
      }
    }
  }
  const used=new Set()
  for(const {from,to,item,q,name,label,hungry} of list.sort((x,y)=>y.rank-x.rank)){
    if(used.has(from.id)||!hungry&&used.size>=(economy?(f.cash>goal.target_e?5:2):1)||f.cash<q.total+reserve)continue
    if([...s.sentOrders,...s.standing].some(o=>o.to===to.id&&o.item===item))continue
    const o={type:'politics.buy',city:to.id,from:from.id,to:to.id,item,n:q.n,min:1,limit:q.total,path:q.path}
    if(offer(o,`${cityName(zh,to.id)}从${cityName(zh,from.id)}购${name} ${q.n}，含运费上限 ${q.total} 文，补库存并争取有效成交。`,
      `${cityName(en,to.id)} buys ${q.n} ${label} from ${cityName(en,from.id)} for up to ${q.total} coins delivered to fill a shortage and earn trade credit.`))used.add(from.id)
  }
}

function retainExports(s,offer,ctx){
  // A political campaign can win by commerce before the second ballot.
  // Once the treasury is funded, hold back the main export lines. Never
  // withdraw offers the player placed by hand earlier this month.
  const {a,f,own,zh,en,goal}=ctx
  const r=standing(s,a)
  // Export limits only apply next month, while existing shipments count for
  // twelve months. Allow two settlements to respond before a trade win opens.
  // Once two lines per town are paused on average, ease off unless enough
  // trade partners already qualify. Keep the archived policy unchanged.
  const paused=own.reduce((n,c)=>n+Object.values(c.sale).filter(x=>x.off).length,0)
  // An eight-town campaign relies on a few large partners for both
  // exports and pledges. Preserve ordinary trade when one vote short,
  // or when two friendly courts account for most of a thin market.
  const campaign=ctx.policy?.current&&ctx.policy.limit===8&&['expansion','intrigue'].includes(f.style)
  let marketWarning='',marketNote=''
  let pressure=ctx.policy?.modern&&s.month>=goal.open_month-2&&(paused<2*own.length||r.peers>=goal.target_c)
  // A merchant court can reach six towns before it has a coalition.
  // After two votes, keep trading unless a threshold or trade streak is at risk.
  if(pressure&&ctx.policy.current&&f.aim==='economy'&&r.votes>=2){
    const quarter=s.tradeHistory.reduce((sum,t)=>sum+
      (t.month>=s.month-3&&(t.seller===a||t.buyer===a)?t.value||0:0),0)
    const votesNeeded=objectives(s).find(g=>g.id==='politics').target_a
    // A sale suspension takes effect next month. If a repeat of the last
    // quarter would carry us over the line, allow an earlier cut where
    // partners or county coverage are already one step away.
    const fast=quarter*2>=r.trade
    const forecast=r.trade+quarter>=goal.target_a&&
      (r.peers>=goal.target_c-1||r.reach>=goal.target_d-1)&&
      (fast||s.month<goal.open_month||r.reach>=goal.target_d)
    const surge=r.votes>=votesNeeded-1&&fast
    const concentrated=r.peers<goal.target_c&&Object.entries(ctx.partners).some(([b,v])=>b.startsWith('N')&&v>=r.trade*.6)
    pressure=r.trade>=goal.target_a||!!f.streak?.economy||r.peers>=goal.target_c&&r.reach>=goal.target_d||
      forecast||r.reach>=goal.target_d-1&&(surge||concentrated)
    if(pressure&&surge){
      marketWarning='近三个月成交 '+quarter+' 文，已占全年至少一半。'
      marketNote='The last three months account for at least half the annual trade ('+quarter+' coins). '
    }else if(pressure&&forecast){
      marketWarning='近三个月成交 '+quarter+' 文，若下季保持此速度，未扣除到期旧单前将达商贸门槛。'
      marketNote='Another quarter at '+quarter+' coins would reach the trade target before older deals expire. '
    }else if(pressure&&concentrated){
      marketWarning='单一独立城占年成交六成以上。'
      marketNote='One independent town accounts for at least 60% of annual trade. '
    }
  }
  if(pressure&&campaign&&r.trade<goal.target_a){
    const target=objectives(s).find(g=>g.id==='politics').target_a
    const peers=Object.entries(ctx.partners).filter(([b])=>b.startsWith('F')&&affinity(s,a,b)>=treaties.alliance.minRelation)
      .map(([,v])=>v).sort((x,y)=>y-x)
    const tied=peers.length>=2&&peers[1]>goal.target_a*.15&&peers[0]+peers[1]>=r.trade*.6
    if(ctx.policy.reelection){
      // At the northern passes a coalition may be down to one seat.
      // Keep its remaining friendly markets open while rebuilding support.
      const northern=ctx.policy.contested&&f.style==='intrigue'
      const lastSeat=northern&&r.seats===1
      const rebuilding=northern&&r.votes<=1&&tied&&r.peers<goal.target_c&&paused>=ctx.policy.limit
      const close=r.votes>=target-1&&(r.peers>=goal.target_c-1||lastSeat)&&
        (f.style==='intrigue'||r.peers<goal.target_c)&&(!f.streak?.politics||paused>0)
      const core=tied&&r.votes>=2&&paused<1.5*ctx.policy.limit&&peers[0]+peers[1]>=r.trade*.75
      pressure=!close&&!core&&!rebuilding
      if(!pressure){
        marketWarning=rebuilding?'只剩少数郡票，已有 '+paused+' 条停销，先稳住两家主要买主。':core?'两家友好诸侯占成交至少四分之三，留住往来。':'试票已达五郡，保留商路稳住盟友。'
        marketNote=rebuilding?'With '+paused+' exports on hold and little support, preserve both major buyers. ':core?'Two friendly rulers account for at least 75% of trade. Preserve ties. ':'At least five counties back us. Keep ties through trade. '
      }
    }else pressure=r.votes<target-1&&(r.peers>=goal.target_c||!tied||r.trade<goal.target_a*.8&&!paused)
  }
  const margin=pressure?2:1
  const wide=ctx.policy?.reelection&&ctx.policy.exposed&&own.length>=5
  const threshold=!pressure ? .76 : wide ? .45 : .60
  if(f.cash<goal.target_e*.75||r.trade<goal.target_a*threshold||
    r.peers<goal.target_c-margin||r.reach<goal.target_d-margin)return
  const sales=new Map()
  for(const x of s.tradeHistory)if(x.seller===a&&x.month>s.month-12&&x.value){
    const c=own.find(c=>c.id===x.from)
    if(!c||c.saleNext[x.item]||c.sale[x.item]?.off)continue
    const k=x.from+x.item,line=sales.get(k)||{c,item:x.item,v:0}
    line.v+=x.value
    sales.set(k,line)
  }
  for(const {c,item,v} of [...sales.values()].sort((l,r)=>r.v-l.v).slice(0,pressure?4:2)){
    if(v<(pressure?160:300))continue
    if(ctx.policy?.ports&&item==='goods'&&(r.trade<goal.target_a*.85||r.peers<goal.target_c&&!f.streak?.economy))continue
    const good=D.market.find(g=>g.item===item)
    const level=ctx.policy?.current?(pressure?'本月最多停销四条':'本月最多停销两条'):''
    const cause=wide&&pressure?'已有五城以上，外销增长快，提前收紧。':''
    const reason=level?cause+marketWarning+level+'，年成交 '+r.trade+'/'+goal.target_a+' 文。':''
    const explanation=level?(cause?'At five or more towns, curb sales early. ':'')+marketNote+(pressure?'Cut exports faster':'Limit suspensions to protect trade')+' at '+r.trade+'/'+goal.target_a+' coins in annual trade. ':''
    offer({type:'politics.sell',city:c.id,item,off:true,min:c.sale[item]?.min||0},
      reason+cityName(zh,c.id)+'下月起暂停外销'+good.zh+'（近一年 '+v+' 文）。保留物资，避免九月连任前先达商贸胜利。可在集市恢复。',
      explanation+'Suspend '+good.en+' exports in '+cityName(en,c.id)+' from next month ('+v+' in 12 months). Keep reserves to avoid winning by trade before two ballots. Resume at the market.')
  }
}

// A town taken after the autumn harvest may run out just before May.
// Use only stores and the public harvest calendar, not a future weather draw.
// A domestic shipment pays freight but adds no points to the trade victory.
function provision(s,offer,ctx){
  const {a,own,f,zh,en,reserve}=ctx
  // Ship only the current month's shortfall. Settlement delivers grain
  // before rations and the two harvests are credited before consumption.
  const m=(s.month-1)%12+1
  if(m===5||m===9||own.length<2)return
  const queued=[...s.sentOrders,...s.standing].filter(o=>o.item==='grain'&&o.buyer===a)
  const used=new Set(queued.map(o=>o.from))
  for(const to of own){
    const deficit=pop(to)-to.grain
    if(deficit<=0||queued.some(o=>o.to===to.id))continue
    const options=[]
    for(const from of own){
      if(from===to||from.march||used.has(from.id))continue
      const n=Math.min(deficit+50,from.grain-3*pop(from))
      if(n<=0)continue
      const o={type:'politics.buy',city:to.id,from:from.id,to:to.id,item:'grain',n,min:1}
      const q=quote(s,o,f.cash-reserve)
      if(q.error||q.risk)continue
      options.push({from,o,q})
    }
    const best=options.sort((x,y)=>y.q.n-x.q.n||x.q.total-y.q.total)[0]
    if(!best)continue
    const {o,from,q}=best
    if(offer({...o,n:q.n,limit:q.total,path:q.path},
      cityName(zh,to.id)+'本月预计缺 '+deficit+' 粮，从'+cityName(zh,from.id)+'调 '+q.n+' 粮，运费上限 '+q.total+' 文，月末查收。',
      'Cover a projected gap of '+deficit+' grain in '+cityName(en,to.id)+' this month. Move '+q.n+' from '+cityName(en,from.id)+' for up to '+q.total+' coins. Check delivery at month end.'))used.add(from.id)
  }
}

export function foreign(s,offer,policy=null){
  const a=s.player,own=cities(s,a)
  if(!own.length||!['politics','economy'].includes(s.target))return
  const ctx={a,own,policy,f:s.factions[a],zh:{...s,lang:'zh'},en:{...s,lang:'en'},
    economy:s.target==='economy',goal:objectives(s).find(g=>g.id==='economy'),
    reserve:2*payroll(s,a),...book(s,a)}
  if(policy?.reelection&&policy.exposed)militaryStores(s,offer,ctx)
  if(!ctx.economy)retainExports(s,offer,ctx)
  markets(s,offer,ctx)
  diplomacy(s,offer,ctx)
  if(policy)provision(s,offer,ctx)
  imports(s,offer,ctx)
}
