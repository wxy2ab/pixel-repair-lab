import {D,around,cities,cityName,factionName,hostile,pair,pop,regular,tr} from './core.js'
import {support,willing} from './politics-shared.js'
import {electionOutlook} from './advisor-reelection.js'
import {objectives,votes} from './realm.js'

// Choose a posture from public starting conditions. No seed, scripted month,
// future ballots or enemy orders enter the decision.
export function ballotPolicy(s,legacyV9=false,legacyV10=false,legacyV11=false){
  const f=s.factions[s.player]
  const contested=s.scenario==='frontier'&&f.aim==='politics'
  // Defensive and diplomatic courts want pledges from large rulers, so
  // leave those borders open for letters. A trade house has enough income
  // to stop at six cities. Northern contenders need room to secure the passes.
  // A lone seat cannot carry even its own county. Take a second town
  // and leave the ports open for diplomacy instead of fighting two rulers.
  const lone=!legacyV9&&D.cities.filter(c=>c.owner===s.player).length===1
  const coalition=lone||f.style==='sentinel'||f.style==='intrigue'
  const limit=lone||(coalition&&!contested)||f.aim==='economy'?6:8
  const rival=coalition?null:contested?'military':'economy'
  const current=!legacyV9&&!legacyV10
  // In River Dawn a one-town court starts without the Delta trade
  // agreements, but has three protected months to negotiate before war.
  const exposed=current&&lone&&s.scenario==='standard'
  const reelection=current&&!legacyV11
  // An adjacent merchant with a second county seat can now trade through
  // two hubs. Give weaving a quarter to compete before trade victories open.
  const ports=reelection&&exposed&&s.month>=objectives(s).find(g=>g.id==='economy').open_month-3
    ? cities(s,s.player).flatMap(c=>around(s,c.id)).map(c=>c.owner).find(b=>
        b!==s.player&&s.factions[b].aim==='economy'&&cities(s,b).filter(c=>c.seat).length>=2)
    : undefined
  return {limit,coalition,contested,rival,lone,modern:!legacyV9,current,exposed,reelection,ports}
}

// Use the same visible borders and treaties as the player. A letter in
// transit offers no protection. Only raise the reserve at the last seat.
export function seatNeighbor(s,c,policy){
  if(!policy?.exposed||!c.seat||cities(s,s.player).filter(t=>t.seat&&pop(t)>0).length!==1)return
  return around(s,c.id).find(d=>{
    const b=d.owner
    return b!==s.player&&b.startsWith('F')&&s.factions[b].aim==='welfare'&&
      !['truce','commerce','alliance','passage'].some(k=>willing(s,s.player,b,k))
  })?.owner
}

// During the opening elections a new proposal cannot count in September.
// If a ruler's answer is already due and we have half the required votes,
// wait for the actual result before committing more envoys to nearby towns.
function awaitCount(s,policy,own){
  if(!policy.current||s.factions[s.player].aim!=='economy'||own.length<policy.limit||s.month%12!==9)return false
  const goal=objectives(s).find(g=>g.id==='politics')
  return s.month<goal.open_month&&s.letters.some(m=>m.a===s.player&&m.month<s.month&&m.kind==='endorse'&&m.b.startsWith('F'))&&
    votes(s).filter(row=>row.winner===s.player).length*2>=goal.target_a
}

// Keep roads to potential conquests free of new treaties. Never break an
// existing alliance to open a front, even when the ally becomes a rival.
export function openFronts(s,policy,own){
  const rivals=new Set()
  // A merchant court at its cap can court an independent neighbor for a
  // second town vote. Other rulers keep their buffer against rival ports.
  if(policy.modern&&s.factions[s.player].aim==='economy'&&own.length>=policy.limit&&!awaitCount(s,policy,own))return rivals
  // With no seat we cannot be elected. Preserve a route back into the
  // home county or to a seat held by an enemy, without breaking any pact.
  const reclaim=policy.lone&&!own.some(c=>c.seat&&pop(c)>0)
  for(const c of own)for(const d of around(s,c.id)){
    const b=d.owner
    if(b===s.player||willing(s,s.player,b,'alliance'))continue
    if(reclaim&&d.seat&&(c.county===d.county||hostile(s,s.player,b)))rivals.add(b)
    if(b.startsWith('N')||s.factions[b].aim===policy.rival)rivals.add(b)
  }
  return rivals
}

export function contestValue(policy,own,d,other){
  if(!policy)return 0
  // A third town in a won county rarely changes a ballot. Outside a
  // frontier war, contest nearby ports before trade can decide the game.
  const redundant=policy.coalition&&own.filter(c=>c.county===d.county).length===2
  return (policy.rival==='economy'&&other.aim==='economy'?210:0)-(redundant?120:0)
}

export const exposedReserve=180
function watchSeat(s,policy){
  if(!policy.exposed)return ''
  const town=cities(s,s.player).find(c=>c.seat&&pop(c)>0)
  if(!town)return ''
  const b=seatNeighbor(s,town,policy)
  if(!b){
    // This is the safe window for the first march. Show the term that
    // makes a smaller garrison reasonable, without promising lasting peace.
    if(s.month>6)return ''
    const neighbor=around(s,town.id).find(d=>d.owner!==s.player&&s.factions[d.owner].aim==='welfare'&&willing(s,s.player,d.owner,'commerce'))
    if(!neighbor)return ''
    const name=factionName(s,neighbor.owner)
    const left=s.deals[pair(s.player,neighbor.owner)].until.commerce-s.month+1
    return tr(s,'单城起家，与'+name+'的商约含本月还剩 '+left+' 个月。趁边界稳定，争取本郡两城支持，郡治至少留 60 名守军。',
      'Trade with '+name+' has '+left+' months left including this one. Secure two towns in our county and leave at least 60 defenders at the seat.')
  }
  const who=factionName(s,b),name=cityName(s,town.id)
  const n=regular(town)-(town.march?.n||0)
  const pending=s.letters.some(m=>pair(m.a,m.b)===pair(s.player,b))
  const next=pending?tr(s,'先核对与'+who+'的往来函件','Check pending letters with '+who):
    hostile(s,s.player,b)?tr(s,'正与'+who+'交战，先补守军','At war with '+who+', reinforce first'):
    tr(s,'先争取与'+who+'通商','Seek trade with '+who)
  const guard=n<exposedReserve?tr(s,'商约未生效前，守军只有 '+n+' 人，先别出征。至少留 '+exposedReserve+' 人守城。','Only '+n+' defenders. Until protected by treaty, leave at least '+exposedReserve+' before marching.'):
    tr(s,'现有守军 '+n+'，边境未稳，出征至少留 '+exposedReserve+' 人。','Of '+n+' defenders, leave at least '+exposedReserve+' before marching.')
  return tr(s,'单城起家，'+name+'是唯一郡治。'+next+'。'+guard,name+' is your only seat. '+next+'. '+guard)
}

export function ballotBrief(s){
  const policy=ballotPolicy(s),{limit,contested,coalition,lone}=policy
  const guard=watchSeat(s,policy)
  if(guard)return guard
  const n=cities(s,s.player).length
  if(n>=limit&&s.factions[s.player].aim==='economy')return tr(s,
    '六城已足，先续盟再争独立城。商路也能维持关系，核对成交、伙伴和覆盖郡后再决定停销多少。',
    'Hold at six towns. Renew alliances before courting independent towns. Check trade, partner count and county reach before cutting exports.')
  if(n>=limit)return tr(s,'已有 '+n+' 城，暂停主动扩张，把外交机会留给续盟和拥立。','With '+n+' towns, pause expansion and reserve diplomatic actions for renewals and endorsements.')
  if(lone)return tr(s,n===1?'单城起家，先保郡治，争取同郡第二城。与商埠保持往来，腾出使节争取大国拥立。':'单城起家，扩张至多六城。保住郡治和同郡第二城，优先拉拢能带来多票的诸侯。',
    n===1?'Protect your only seat and seek a second town in its county. Keep ports open and court major rulers.':'Stop at six towns. Hold the seat and a second town in its county, then seek pledges worth multiple votes.')
  if(coalition)return tr(s,'最多争取 '+limit+' 城。已拿两城的郡可暂缓，优先争取能带来多郡支持的盟友。','Limit expansion to '+limit+' towns. Once you have two in a county, seek allies who can bring several votes.')
  if(contested)return tr(s,'北境开战，先守住通向争议郡的道路，扩张至多 '+limit+' 城，别让强邻抢先统一。','Keep access to contested counties in the northern war. Expand up to '+limit+' towns to contain military rivals.')
  return tr(s,'扩张以 '+limit+' 城为限。保留争夺邻近商埠的机会，以免对手在连任前先靠通商取胜。','Expand up to '+limit+' towns. Keep nearby trade hubs in reach to prevent a rival trade win before re-election.')
}
// Only count support that currently qualifies. Losing one of three votes
// is safe unless the same ally also controls a second town in that county.
export function ballotWatch(s,{r,ballot,backing,byId}){
  const a=s.player,own=cities(s,a),goal=byId.politics.goal
  const t=(zh,en)=>tr(s,zh,en)
  if(!r.seats){
    const policy=ballotPolicy(s)
    const open=openFronts(s,policy,own)
    const seat=own.flatMap(c=>around(s,c.id)).find(d=>d.seat&&open.has(d.owner))
    if(policy.lone&&seat){
      const name=cityName(s,seat.id)
      return t('失去全部郡治，六票也不能当选。暂不与'+factionName(s,seat.owner)+'新签条约，先核实'+name+'守军，备足兵粮再出征。',
        'Even six votes require a seat. Avoid new pacts with '+factionName(s,seat.owner)+'. Scout '+name+' and prepare troops and food before marching.')
    }
    const nearest=own.flatMap(c=>around(s,c.id)).find(c=>c.seat&&c.owner!==a)
    return t('失去全部郡治会中断连任。'+(nearest?'先查邻近的'+cityName(s,nearest.id)+'守备和条约，再定夺城计划。':'先找一条通往郡治的路。'),
      'Losing all seats resets the streak. '+(nearest?'Check the garrison and treaties at nearby '+cityName(s,nearest.id)+' before attacking.':'Secure a road to a county seat.'))
  }
  if(backing)return t('仍在拥立'+factionName(s,backing)+'，先查条约期限，期间无法当选。','You back '+factionName(s,backing)+'. Check the expiry. You cannot win while it lasts.')
  const outlook=electionOutlook(s,ballot)
  for(const row of votes(s)){
    const choice=row.ballots.filter(v=>v.choice===a).map(v=>s.cities[v.id])
    const name=t(row.name+'郡',row.id)
    if(choice.length===1){
      const c=row.ballots.map(v=>s.cities[v.id]).find(c=>c.owner===a&&pop(c)>0&&!choice.includes(c))
      if(c){
        const need=c.foodGap?t('查粮账、补足口粮','check supplies and replenish grain'):c.approval<55?t('把民心从 '+c.approval+' 提至 55','raise approval from '+c.approval+' to 55'):t('把治安从 '+c.order+' 提至 50','raise order from '+c.order+' to 50')
        return t(name+'只差一张城票。'+cityName(s,c.id)+'先'+need+'，月末再看投票资格。',name+' needs one more town. In '+cityName(s,c.id)+', '+need+' and check eligibility at settlement.')
      }
    }
  }
  if(outlook.risks.length){
    const {b,name,end,kind:expiry}=outlook.risks[0]
    const kind=expiry==='alliance'?t('盟约','alliance'):t('拥立','endorsement')
    const left=end-s.month+1,who=factionName(s,b)
    const pending=s.letters.some(m=>pair(m.a,m.b)===pair(a,b))
    const action=pending?t('先查回函，对方若开始争胜可能拒绝续约','Check the reply. A rival pursuing victory may refuse'):left===1?t('已过续约期，到期后重谈','Reapply after expiry'):left<=3?t('本月核对续约条件','Check renewal terms this month'):t('剩三个月时查续约','Check renewal with three months left')
    const locked=t('若不续签，照当前城票到九月仅余 '+outlook.through+' 郡。','Without renewals, current ballots would cover '+outlook.through+' counties in September. ')
    return locked+t(name+'这票依赖'+who+'，'+kind+'含本月还剩 '+left+' 个月。'+action+'。',name+' depends on '+who+'. The '+kind+' has '+left+' months left including this one. '+action+'.')
  }
  const policy=ballotPolicy(s)
  if(awaitCount(s,policy,own))return t('已有诸侯的拥立函待复。本月先看表决结果，暂缓拉拢邻近独立城，下月再补空缺。','An endorsement reply is due. Hold off on nearby independent towns and check which votes the ballot leaves open next month.')
  const guard=watchSeat(s,policy)
  if(guard)return guard
  if(r.votes>=goal.target_a&&s.factions[a].rep<goal.target_c)
    return t('票数暂够，争取断案增信，先履行援助义务，避免背约。','Votes are sufficient for now. Honor aid requests and hear cases to build reputation.')
  if(byId.politics.ready){
    const seat=own.find(c=>c.seat&&pop(c)>0)
    if(byId.politics.usable&&outlook.through>=goal.target_a)
      return t('现有条约能保到表决，仍须保住郡治和城票，别因毁约断了连任。','Current support lasts through the ballot. Hold the seat, keep towns eligible and avoid a breach.')
    if(r.seats===1&&seat)return t('仅有'+cityName(s,seat.id)+'一座郡治。留足守军，月末失守会失去当选资格。',cityName(s,seat.id)+' is your last seat. Leave defenders to remain eligible at settlement.')
    return t('保住盟约与郡治，及时支援盟友以免失约。','Keep alliances and a seat. Honor calls for aid.')
  }
  return ballotBrief(s)
}
