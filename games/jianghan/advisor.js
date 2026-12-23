// The adviser only sees public warnings, visible diplomacy and our own accounts.
// Keep the campaign AI, turn loop, random streams and saves out of this module.
import {cities,cityName,factionName,personName,tr,hostile,around,pop,regular} from './core.js'
import {objectives,standing,rulers} from './realm.js'
import {court,payroll,support} from './politics-shared.js'
import {missions,supplies as deliveries} from './adventure-content.js'
import {letter as officerLetter} from './heroes.js'
import {stories} from './events.js'
import {warAdvice} from './advisor-war.js'
import {raceAdvice} from './advisor-reelection.js'
import {ballotBrief} from './advisor-ballot.js'
import {politicsAdvice,tradeAdvice} from './advisor-pacts.js'
import {welfareAdvice,urgentAdvice} from './advisor-cities.js'

export const proactive=s=>s.counsel??(s.guidance!==false)
export const routes=['military','politics','economy','welfare']
export const topics=['now','strategy',...routes,'defense','supplies','errands']
const routeAdvice={military:warAdvice,politics:politicsAdvice,economy:tradeAdvice,welfare:welfareAdvice}
export function adviser(s){
  // Pick the most learned available member of the player's court, without
  // changing their post or blocking an expedition. A vacant court still helps.
  return court(s,s.player).filter(p=>!p.busy&&p.role!=='field')
    .sort((a,b)=>b.intellect-a.intellect||b.politics-a.politics||a.id.localeCompare(b.id))[0]
}
export function homeCity(s,cid){
  const own=cities(s,s.player)
  return own.find(c=>c.id===cid)||own.find(c=>c.id===s.factions[s.player].capital)||own[0]
}
export const ambition=s=>routes.includes(s.target)?s.target:s.factions[s.player].aim
const count=n=>n.toLocaleString('en-US')

// Retain a chosen ambition unless another path has compelling progress.
// These ratios rank bottlenecks, not the probability of winning.
export function strategy(s){
  const f=s.factions[s.player], r=standing(s,s.player), target=ambition(s)
  const t=(...args)=>tr(s,...args)
  const goals=Object.fromEntries(objectives(s).map(v=>[v.id,v]))
  const {military:m,politics:p,economy:e,welfare:w}=goals
  const ballot=s.month+(9-s.month%12+12)%12
  const backing=support(s,s.player)
  const measures={
    military:[[t('直辖城','Cities'),r.owned,m.target_b],[t('稳固郡治','Secure seats'),r.secure,m.target_c]],
    politics:[[t('郡票','Votes'),r.votes,p.target_a],[t('郡治','Seats'),r.seats,p.target_b],[t('信誉','Reputation'),f.rep,p.target_c]],
    economy:[[t('年成交','Trade'),r.trade,e.target_a],[t('出口','Exports'),r.exports,e.target_b],[t('伙伴','Partners'),r.peers,e.target_c],[t('郡','Counties'),r.reach,e.target_d],[t('国库','Treasury'),f.cash,e.target_e]],
    welfare:[[t('安居城','Prosperous'),r.qualified.length,w.target_a],[t('直辖城','Cities'),r.owned,w.target_a],
      r.peace?[t('自愿归附','Accession'),1,1]:[t('迁入户','Arrivals'),r.accepted,80]]
  }
  const details=routes.map(id=>{
    const goal=goals[id], streak=f.streak?.[id]||0, metrics=measures[id]
    const progress=metrics.map(([,n,k])=>Math.min(1,n/k))
    const broken=id==='politics'&&f.breach===s.month
    const blocked=broken||id==='politics'&&backing||id==='welfare'&&!r.fit
    const ready=!blocked&&progress.every(n=>n===1)
    const score=progress.reduce((a,b)=>a+b,0)/metrics.length
    // The last settlement still shows the old streak in a breach month.
    // It cannot carry over or count towards this September's ballot.
    const usable=broken?0:streak
    const remaining=Math.max(0,goal.streak-usable)
    const first=broken&&ballot===s.month?ballot+12:ballot
    const soonest=Math.max(goal.open_month,id==='politics'?first+12*Math.max(0,remaining-1):s.month+Math.max(0,remaining-1))
    const late=!s.sandbox&&soonest>120&&!(id==='military'&&r.owned===27)
    const priority=late?-1:(ready?2:0)+(usable?1+usable/goal.streak:0)+score+(id===target ? .28 : 0)
    return {id,goal,metrics,streak,usable,ready,priority,late,score}
  })
  const byId=Object.fromEntries(details.map(v=>[v.id,v]))
  const best=details.reduce((a,b)=>b.priority>a.priority?b:a)
  // Do not turn a small early lead in a secondary metric into a new plan.
  const pick=!s.sandbox&&!best.late&&(best.usable||best.ready||best.score>=.68||byId[target].late)?best:byId[target]
  return {target,details,byId,pick,r,ballot,backing}
}

export function roadmap(s,plan,id){
  const t=(...args)=>tr(s,...args), {r,ballot,backing}=plan
  const {goal:g,streak,ready,late}=plan.byId[id]
  const f=s.factions[s.player], home=homeCity(s)
  const keep=tr(s,'上次结算已连续达标 ','At last settlement, streak ')+streak+' / '+g.streak
  const hold=t(' 月。任何一个月掉出条件都要重算。',' months. A missed month resets the count.')
  const name=cityName(s,home.id), unit=tr(s,g.zh,g.en)
  let stages,tradeoff,watch
  if(id==='military'){
    stages=[
      [t('守住后方','Hold the rear'),t('郡治留足 60 实兵，城防至少 30、治安至少 50。预备兵不算在内。','Leave 60 regulars in a seat with 30 wall and 50 order. Reserves do not count.'),r.secure>=1],
      [t('沿路夺城','Expand along roads'),t('先侦察邻城，再沿粮道逐城推进。直辖至少 '+g.target_b+' 城，其中 '+g.target_c+' 座郡治必须稳固。','Scout first, then advance along supply lines to '+g.target_b+' cities including '+g.target_c+' secure seats.'),ready],
      [t('分兵驻守','Garrison new seats'),keep+hold+' '+t('统一全部 27 城可提前获胜。','Taking all 27 cities wins immediately.'),streak>=g.streak]]
    tradeoff=t('占县能扩地，却不能代替郡治。兵力够打下一城之前，先算出征后还剩多少守军。','Towns add territory, but only seats count towards the seat goal. Check how many defenders a march leaves behind.')
    watch=t('下月查实兵和城防。新占郡治若不稳，先修墙补兵再出征。','Next month check regulars and walls. Reinforce new seats before marching again.')
  }else if(id==='politics'){
    const delay=ballot-s.month
    stages=[
      [t('立足本郡','Establish a base'),t('每郡三城，拿到两城的支持才有一张郡票。至少保住一座郡治。','Two of three towns win a county vote. Hold at least one seat. ')+ballotBrief(s),r.seats>=1&&r.votes>0],
      [t('结盟求拥立','Secure endorsements'),t('优先找能凑齐两城支持的盟友。先通商，再结盟求拥立，争取 '+g.target_a+' 郡、信誉 '+g.target_c+'。','Seek allies who can secure a second city in a county. Trade, ally and request endorsement for '+g.target_a+' votes and '+g.target_c+' reputation.'),ready],
      [t('守住两届表决','Win two ballots'),keep+t(' 届。每年九月表决，失去全部郡治、背约或转为拥立别人都会中断。',' ballots. Votes come each September. Losing every seat, breaking a pact or backing someone else resets your streak.'),streak>=g.streak]]
    tradeoff=backing?t('我方正在拥立'+factionName(s,backing)+'，不能同时称主。先核对拥立与同盟的到期月份。','You currently endorse '+factionName(s,backing)+'. Check the expiry of that endorsement and alliance first.'):
      t('结盟还不等于拿票。民心低于 55、治安低于 50 或欠粮的城，本月投不出票。','An alliance alone gives no votes. A city needs 55 approval, 50 order and no food shortage to vote.')
    watch=delay?t('距九月表决还有 '+delay+' 个月。下月查看使节回函和郡票变化。','September is '+delay+' month(s) away. Check replies and votes next month.'):t('本月就要表决。新函不能当月生效，先看试票和已生效的盟约。','The ballot is this month. New letters cannot help yet. Check existing support and pacts.')
  }else if(id==='economy'){
    stages=[
      [t('打通商路','Open routes'),t('开通对外商路。至少 '+g.target_c+' 个伙伴、'+g.target_d+' 个起讫郡各需贡献 200 文有效成交。','Open routes to '+g.target_c+' partners across '+g.target_d+' endpoint counties. Each must contribute 200 in qualifying trade.'),r.peers>=g.target_c&&r.reach>=g.target_d],
      [t('卖出本地货','Sell local goods'),t('近十二个月成交要有 '+count(g.target_a)+' 文，其中自己出口 '+count(g.target_b)+' 文。内部调拨和零售不算。','Reach '+count(g.target_a)+' in 12-month trade including '+count(g.target_b)+' in exports. Transfers and retail do not count.'),r.trade>=g.target_a&&r.exports>=g.target_b],
      [t('积蓄国库','Build reserves'),t('国库守住 '+count(g.target_e)+' 文。','Keep '+count(g.target_e)+' in the treasury. ')+keep+hold,streak>=g.streak]]
    tradeoff=t('买货能补足成交额，却会动用国库。先给城里留足用度，再出售有外地需求的余货。','Imports add turnover but draw on the treasury. Cover local needs and export surplus into real demand.')
    watch=t('下月在月报核实交割，再看霸业中的有效成交。每个月都有旧商单可能过期。','Check deliveries next month and confirm credit in Goals. Old sales roll out of the window each month.')
  }else{
    stages=[
      [t('先有四城','Reach four cities'),t('由'+name+'向邻郡争取归附，或趁守备充足时扩张。至少要直辖 '+g.target_a+' 城。','From '+name+', seek peaceful accessions or expand when safe. Hold at least '+g.target_a+' cities.'),r.owned>=g.target_a],
      [t('留住来户','Settle new families'),t('近两年须接纳 80 户移民或得到一次自愿归附。全境按时付饷付俸。','Welcome 80 households or a voluntary accession in 24 months. Keep all wages paid.'),r.fit],
      [t('保住同四城','Keep the same four'),t('各城民心 75、治安 70、健康 75，粮足三月，住房够且无欠粮。','Each needs 75 approval, 70 order, 75 health, three months of food, housing and no shortages. ')+keep+hold,streak>=g.streak]]
    tradeoff=t('新达标的城不能接替旧城的连续月份。先照顾已连续安居、最容易断粮的城。','A new city cannot inherit another’s streak. Protect the long-running cities most at risk of shortages.')
    watch=t('下月看四城里连续安居最短的一座。迁入户也要吃粮和住房，别把余粮全卖掉。','Check the shortest streak among your top four. Keep food and housing for arrivals.')
  }
  if(s.sandbox)watch=t('当前为自由演进。可以继续参考这些目标，不再结算胜负。','Free play continues without another victory check.')
  else if(late)watch=t('第 120 月前已来不及按常规完成「'+unit+'」。改看其他路线，或靠领地、治理、贸易和公信争治绩。','Too little time for '+unit+' by month 120. Consider another path or improve territory, governance, trade and standing for the score.')
  if(id==='politics'&&plan.target==='politics'&&!late&&!s.sandbox){
    const threat=raceAdvice(s,plan)
    if(threat)watch=threat.why+' '+threat.how+' '+watch
  }
  return {stages,tradeoff,watch}
}
// The input routes a short question to an existing analysis. Unknown wording
// gets an explicit fallback, never an invented interpretation or an order.
export function question(s,text){
  const q=text.trim().toLowerCase()
  const city=cities(s,s.player).find(c=>[cityName({...s,lang:'zh'},c.id),cityName({...s,lang:'en'},c.id)].some(n=>q.includes(n.toLowerCase())))
  const topic=[
    ['supplies',/断粮|缺粮|粮|饷|欠俸|没钱|缺钱|收支|赤字|养兵|payroll|food|grain|famine|wages|shortage|budget/],
    ['defense',/防守|守城|边防|守不住|敌人|被打|受袭|遇袭|防御|defen|under attack|invade|\bprotect(?!or)/],
    ['errands',/探索|委托|宝物|装备|出访|任务|quest|commission|relic|explor|gear/],
    ['military',/军事|扩张|领土|兵|攻|打仗|怎么打|出征|山河一统|战术|military|army|train|troop|attack|conquest|march|unif/],
    ['politics',/连任|续盟|续约|续签|保票|抢胜|对手|re-?elect|renew|rival|政治|郡票|投票|选举|岁盟|外交|联盟|同盟|结盟|拥立|信誉|共主|politic|diploma|vote|election|\bally\b|alliance|endorse|protector/],
    ['economy',/商|经济|出口|进口|国库|赚钱|挣钱|港口|贸易|市场|trade|econom|market|merchant|treasury|money|export/],
    ['welfare',/民生|民心|安居|万民|移民|百姓|归附|治安|健康|内政|建设|发展|welfare|mandate|hous|settle|prosper|approval|health|develop/],
    ['strategy',/怎.*赢|取胜|战[略局]|长远|长线|胜利|方向|大局|规划|路线|志向|选哪|转型|方针|strateg|ambition|\bplan|\bpath|\bwin\b|victor|route/],
    ['now',/做什么|做啥|怎么做|怎么办|现在|当前|本月|下一步|开局|求助|帮|不知道|怎么[玩开]|不知所措|入门|建议|\bstart|\bnow\b|help|first|next|this month|do i do/]
  ].find(([,pattern])=>pattern.test(q))?.[0]
  return {topic:topic||'now',cid:city?.id,unknown:!topic}
}

function deadlines(s,c){
  const t=(...v)=>tr(s,...v),list=[]
  const add=(id,tab,title,why,how,city=c.id)=>list.push({id,city,tab,title,why,how})
  if(s.adventure.trip?.choice===null)add('decision','explore',t('先办完探访','Finish your visit'),
    t('本月出访尚未决断，直接过月就会错过。','This encounter expires at the end of this month.'),
    t('在探索页查看每个选项的代价与结果，再选一项可行的处置。','Read the costs in Explore and choose an available response.'),s.adventure.trip.city)
  const due=s.adventure.active.filter(q=>q.due<=s.month&&q.n<missions[q.key].goal)
  if(due.length){
    const goals=due.map(q=>cityName(s,q.city)+' · '+t(missions[q.key].objective,missions[q.key].translation))
    add('deadline','quests',t(due.length+' 项委托本月到期','Due this month · '+due.length),
      goals.join(t('。','. '))+t('。逾期未完成会受罚。','. Missing a deadline carries a penalty.'),
      due.some(q=>deliveries[q.key])?t('在委托页核对进度。交付物资前先留足本城用度。','Review progress in Quests. Reserve local supplies before making a delivery.'):
        t('到委托页逐项看进度，先办本月能完成的，再核签过月。','Check progress in Quests and prioritize achievable goals before ending the month.'),due[0].city)
  }
  const letter=s.letters.find(x=>x.b===s.player&&x.month<s.month&&x.answer==null)
  if(letter)add('letter','diplomacy',t('回复'+factionName(s,letter.a)+'来函','Reply to '+factionName(s,letter.a)),
    t('若不回复，封令时将视作谢绝。','An unanswered letter will be declined at month end.'),
    t('在外交查看来函，检查期限和义务后再答复。','Check the terms and obligations in Pacts before replying.'))
  const hero=s.heroes?.active?.find(x=>x.expires===s.month&&officerLetter(s,x.id))
  if(hero){
    const p=s.people[hero.id],city=homeCity(s,p.city).id
    list.push({id:'hero',city,tab:'people',local:{base:city,person:p.id,post:city,filter:'all',library:false},
      title:t('回复'+personName(s,p.id)+'的来信','Reply to '+personName(s,p.id)),
      why:t('本月是回信的最后机会。','This letter expires this month.'),
      how:t('到人才查看来信，比较选项影响，再决定是否答复。','Read the officer letter at Court and compare the consequences.')})
  }
  const e=s.events.find(x=>x.owner===s.player&&x.choice===undefined)
  if(e)add('event','letters',t('审阅奏报','Review dispatch')+' · '+t(...stories[e.id]),
    t(...stories[e.id].slice(2)),t('在奏报中选准奏或暂缓，未答复会暂缓。','Approve or decline in Dispatches. No reply counts as a decline.'),e.city)
  return list
}
function competition(s,c,plan){
  if(s.sandbox)return
  const threat=raceAdvice(s,plan)
  if(threat)return {id:'rival',city:c.id,tab:threat.tab,
    title:tr(s,'留意'+factionName(s,threat.id)+'动向','Watch '+factionName(s,threat.id)),why:threat.why,how:threat.how}
  const t=(...v)=>tr(s,...v),f=rulers.map(id=>s.factions[id]).find(x=>x.id!==s.player&&x.alive&&x.warning&&x.alerts?.length)
  if(!f)return
  const id=f.alerts[0],g=objectives(s).find(v=>v.id===id)
  if(!g)return
  const next={
    military:['army','优先保住相邻郡治，先核对城防和留守军。','Check walls and defenders near their borders first.'],
    politics:['diplomacy','核对我方拥立与结盟，争取摇摆郡的第二票。','Check endorsements and seek the second ballot in contested counties.'],
    economy:['trade','到商路查常设商单，非急需的货物改向其他伙伴采购。','Review standing orders. Redirect nonessential purchases to other sellers.'],
    welfare:['goal','比较己方最近的胜利门槛，先保住正在连续达标的目标。','Compare your closest goals and protect your active streak.']
  }[id]
  return {id:'rival',city:c.id,tab:next[0],title:t('留意'+factionName(s,f.id)+'动向','Watch '+factionName(s,f.id)),
    why:t(factionName(s,f.id)+'已出现「'+g.zh+'」预警，可能抢先取胜。',factionName(s,f.id)+' has a public '+g.en+' warning and could finish first.'),how:t(next[1],next[2])}
}

function supplies(s,c){
  const t=(...v)=>tr(s,...v),pay=payroll(s,s.player),cash=s.factions[s.player].cash
  const food=cities(s,s.player).sort((a,b)=>a.grain/Math.max(1,pop(a))-b.grain/Math.max(1,pop(b)))[0]
  const item=food.grain<3*pop(food)?food:c
  return [
    {id:'stores',city:item.id,tab:'city',title:t('查'+cityName(s,item.id)+'的收成','Check '+cityName(s,item.id)+' harvests'),
      why:t('现有 '+count(item.grain)+' 粮，按 '+count(pop(item))+' 人足食，约够 '+(item.grain/Math.max(1,pop(item))).toFixed(1)+' 个月，未计下次收成。',
        count(item.grain)+' grain for '+count(pop(item))+' people covers about '+(item.grain/Math.max(1,pop(item))).toFixed(1)+' months at full rations before harvests.'),
      how:t('看民政的粮食预测。若收成前会见底，暂停征兵，在商路调粮。','Read the grain forecast in City. If stocks run out before harvest, pause enlistment and transfer food in Trade.')},
    {id:'cash',city:c.id,tab:'plan',title:t('核对俸饷','Check payroll'),why:t('国库还有 '+count(cash)+' 文，本月俸饷约 '+count(pay)+' 文。','Current treasury '+count(cash)+', estimated payroll '+count(pay)+'.'),
      how:t('在核签政令看预计结余。暂不把在途货款当作现钱，预留俸饷再营造。','Check the closing estimate in Orders. Reserve payroll before construction and exclude pending sales.')}
  ]
}

function errands(s,c){
  const t=(...v)=>tr(s,...v),a=s.adventure
  return [
    {id:'quests',city:c.id,tab:'quests',title:t('先看委托期限','Check deadlines'),
      why:t('有 '+a.offers.length+' 项待选，'+a.active.length+' 项已接。接受后逾期失约会受罚。',a.offers.length+' offered, '+a.active.length+' active. Accepted commissions carry penalties if missed.'),
      how:t('先看条件与期限。接下能办的委托再出访，来不及就婉拒。','Read requirements and deadlines. Accept achievable tasks before visiting. Decline the rest.')},
    {id:'gear',city:c.id,tab:'relics',title:t('先配装备','Equip your envoy'),why:t('出访人选与装备会影响事件处置。','Your envoy and gear affect encounter choices.'),
      how:t('到宝库查看装备属性。先给出访者佩戴，再到探索选人。消耗型城策用后消失。','Review gear in Treasury and equip the visitor before choosing them in Explore. City charters are consumed on use.')},
    {id:'trip',city:c.id,tab:'explore',title:t('核对出访条件','Check a visit'),
      why:t('每月只能出访一次，需 50 文和出发城 20 粮。','One visit per month costs 50 coins and 20 local grain.'),
      how:t('选本城可用官员与委托对应的去处。本月已经出访就留到下月。','Choose an available local officer and a destination matching your task. If you already travelled, wait until next month.')}
  ]
}

export function briefing(s,cid,topic='now',orders=[]){
  const c=homeCity(s,cid)
  if(!c||s.phase!=='plan')return null
  const plan=strategy(s),t=(...v)=>tr(s,...v)
  if(!topics.includes(topic))topic='now'
  const id=routes.includes(topic)?topic:topic==='strategy'?plan.pick.id:plan.target
  const route=plan.byId[id],g=route.goal
  const urgent=urgentAdvice(s,c)
  const due=deadlines(s,c)
  const border=cities(s,s.player).find(a=>around(s,a.id).some(b=>hostile(s,s.player,b.owner))&&(a.wall<30||regular(a)<60))
  const rival=competition(s,c,plan)
  let steps=[],summary=''
  if(topic==='supplies')steps=supplies(s,c)
  else if(topic==='defense')steps=warAdvice(s,c,'defense')
  else if(topic==='errands')steps=[...due.filter(q=>['quests','explore'].includes(q.tab)),...errands(s,c)]
  else {
    const tasks=routeAdvice[id](s,c)
    if(topic==='now'){
      if(border&&id!=='military')steps.push(warAdvice(s,border,'defense')[0])
      steps.push(...due.slice(0,1))
      if(rival)steps.push(rival)
    }
    if(topic==='politics'&&rival&&plan.target==='politics'&&route.usable)steps.push(rival)
    steps.push(...tasks)
  }
  if(route.late&&topic==='now')steps.unshift({
    id:'score',tab:'goal',city:c.id,title:t('改查治绩','Review score'),
    why:t('离十年决胜仅余 '+(121-s.month)+' 个月，按当前进度，常规达标已来不及。','Only '+(121-s.month)+' months left. Your current path needs more time.'),
    how:t('在霸业检查另一条可完成的路线。若都来不及，优先保郡治、稳民心、做外贸和争郡票。','Review other reachable paths in Goals. Otherwise protect seats, improve approval, trade and win votes.')})
  const taken=new Set(orders.filter(x=>x.advice).map(x=>x.o.city+'|'+x.advice))
  const used=new Set()
  const list=[...(topic==='now'||topic==='supplies'?urgent:[]),...steps].filter(q=>{
    if(!q||used.has(q.id)||taken.has(q.city+'|'+q.id))return false
    used.add(q.id)
    return true
  }).slice(0,3)
  if(!list.length)list.push({id:'review',city:c.id,tab:'plan',title:t('核签本月政令','Review this month’s orders'),
    why:t('当前建议已排入计划。','This month’s proposals are drafted.'),
    how:t('查看收支和待办事项，再决定是否结束本月。','Check the budget and pending decisions before ending the month.')})
  const road=roadmap(s,plan,id)
  const phase=road.stages.find(a=>!a[2])||road.stages.at(-1)
  if(topic==='now'&&urgent.length)summary=t('先稳住粮饷，再推进「'+g.zh+'」。', 'Protect the food supply and payroll before pursuing '+g.en+'.')
  else if(topic==='defense')summary=t('先保郡治与粮道，再判断哪一线值得出兵。','Protect seats and supply lines before deciding where to march.')
  else if(topic==='supplies')summary=t('先算结余，再决定能否养更多兵、开新工程。','Check what remains before raising troops or starting construction.')
  else if(topic==='errands')summary=t('出访机会每月一次，先让委托与目的地对上。','Match the commission to the destination before using your one visit.')
  else if(route.late)summary=road.watch
  else if(s.sandbox)summary=road.watch
  else if(id==='politics'&&route.usable&&!plan.backing)summary=t('已当选一届。九月前保住六郡、信誉和郡治，盟友争胜时先找替补票源。','One ballot won. Keep six counties, reputation and a seat through September. Find other votes if a backer is close to winning.')
  else if(route.ready)summary=t('当前指标已够，先稳住「'+g.zh+'」。还要等月末结算。','Current figures meet the targets for '+g.en+'. Protect them until settlement.')
  else summary=phase[1]
  return {c,topic,plan,id,route,road,phase,summary,urgent,rival,steps:list}
}
