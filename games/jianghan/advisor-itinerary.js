import {raceAdvice} from './advisor-reelection.js'
import {ballotWatch} from './advisor-ballot.js'
import {tr,esc,factionName} from './core.js'
import {victory,date} from './scenes.js'
import {btn,num,portrait} from './ui.js'
import {icon} from './icons.js'
import {strategy,adviser} from './advisor.js'
import {monthlyPlan,visitDecision} from './advisor-plan.js'
import {currentCard} from './adventure-rules.js'
import {order} from './engine.js'

export const fromPlan=row=>row.advice==='monthly'||row.advice==='encounter'
export const drafted=(orders=[])=>orders.some(row=>row.advice==='monthly')
export const atVisit=s=>s.adventure.trip?.choice===null
export const proposed=(s,orders)=>atVisit(s)?visitDecision(s):drafted(orders)?null:monthlyPlan(s)
const hold=o=>o.type==='politics.sell'&&o.off
const sensitive=o=>hold(o)||o.type==='war.march'&&o.mission!=='transfer'||o.type==='politics.war'||o.type==='politics.break'||
  o.type==='politics.letter'&&['alliance','endorse','accede','campaign'].includes(o.kind)||
  o.type==='politics.reply'&&o.accept||o.type==='adventure.use'||o.type==='adventure.quest'&&o.accept

// Applying a proposal is atomic. Recalculate when the player confirms, and
// issue only the exact orders shown. A failed order discards the whole copy.
export function applyProposal(s,orders,shown){
  const plan=proposed(s,orders)
  if(!plan?.steps.length||JSON.stringify(plan)!==JSON.stringify(shown))return
  const copy=structuredClone(s),rows=[]
  for(const {o,label,delta} of plan.steps){
    const before=copy.factions[copy.player].cash
    if(order(copy,structuredClone(o))||copy.factions[copy.player].cash!==before+delta)return
    rows.push({o:structuredClone(o),label,delta,advice:atVisit(s)?'encounter':'monthly'})
  }
  return {s:copy,orders:[...orders,...rows]}
}

export function monthFocus(s,plan=strategy(s)){
  const {r,target,ballot}=plan,{goal:g,late,ready,streak}=plan.byId[target]
  const t=(...v)=>tr(s,...v)
  if(s.sandbox)return t('自由演进期间按所选路线治理，不再结算胜负。','Free play follows your chosen path without a new victory check.')
  if(late)return t('本路线按常规条件已赶不上十年时限。请比较其他胜法或争取治绩。','This path needs more time than remains. Compare other paths or improve your score.')
  if(target==='politics'){
    const until=ballot-s.month,kept=plan.byId.politics.usable
    const stage=kept?t('已胜一届，守住第二届','One ballot won. Protect the next'):t('先争首届','Seek the first ballot')
    const timing=until===1?t('距表决只剩一个月，本月发函才赶得上','Last month to send proposals for this ballot'):until?t('距表决 '+until+' 个月','Ballot in '+until+' months'):t('本月表决，新函要等下次','Ballot now. New proposals arrive too late')
    const focus=ballotWatch(s,plan)
    const race=raceAdvice(s,plan)
    const alert=race?' '+race.why+' '+race.how:''
    return stage+' · '+timing+t('。','. ')+
      t('试票 '+r.votes+'/'+g.target_a+' 郡，信誉 '+s.factions[s.player].rep+'/'+g.target_c+'。','Votes '+r.votes+'/'+g.target_a+', reputation '+s.factions[s.player].rep+'/'+g.target_c+'. ')+focus+alert
  }
  if(ready)return t('本月试算已达标。上次结算连续 '+streak+'/'+g.streak+' 次，先守住成果，再看月末核算。',
    'On track now. Last streak '+streak+'/'+g.streak+'. Protect these gains through settlement.')
  if(target==='military')return t('还缺 '+Math.max(0,g.target_b-r.owned)+' 城、'+Math.max(0,g.target_c-r.secure)+' 座稳固郡治。扩军时留足守兵，拿下郡治后先修城防。',
    'Need '+Math.max(0,g.target_b-r.owned)+' more cities and '+Math.max(0,g.target_c-r.secure)+' more secure seats. Keep defenders and repair captured seats.')
  if(target==='welfare')return t('现有 '+r.owned+' 城，安居 '+r.qualified.length+'/'+g.target_a+'。'+
    (r.owned<g.target_a?'争取归附补足城数，保住民心与治安。':!r.fit?'查近两年迁入、归附和全境欠饷。':'保住同一批城的安居月数，最慢一城也要住满 '+g.streak+' 个月。'),
    'Holdings '+r.owned+', prosperous '+r.qualified.length+'/'+g.target_a+'. '+(r.owned<g.target_a?'Seek accessions and protect approval and order.':'Check arrivals and accessions. Keep the same four prosperous for '+g.streak+' months.'))
  return t('近十二月有效成交 '+num(r.trade)+'/'+num(g.target_a)+' 文，出口 '+num(r.exports)+'/'+num(g.target_b)+'。'+
    (r.owned<4?'扩充货源和税基，别让商约封住扩张方向。':'优先补缺少的伙伴与郡，检查即将过期的成交。'),
    '12-month trade '+num(r.trade)+'/'+num(g.target_a)+', exports '+num(r.exports)+'/'+num(g.target_b)+'. '+(r.owned<4?'Expand supply and tax bases. Keep expansion routes open.':'Diversify partners and counties to replace expiring sales.'))
}

export function planLink(s,orders){
  const t=(...v)=>tr(s,...v)
  const label=atVisit(s)?t('请军师裁断','Review visit'):drafted(orders)?t('查看已拟方略','See draft'):t('看本月完整方略','Full monthly plan')
  return btn(icon('advisor',16)+label,'tab:itinerary','primary')
}
function describe(s,o){
  const t=(...v)=>tr(s,...v)
  if(o.type==='war.march'&&o.declare)return t('宣战','War')
  if(o.type==='war.march'&&o.mission!=='transfer')return t('出征','March')
  if(hold(o))return t('停销','Halt exports')
  if(o.type==='adventure.quest')return t('委托','Quest')
  if(o.type==='adventure.use')return t('消耗','Consume')
  if(o.type==='adventure.decide')return t('裁断','Decide')
  if(o.type.startsWith('war.'))return t('军务','Army')
  if(o.type.startsWith('economy.'))return t('内政','City')
  if(o.type.startsWith('adventure.'))return t('探索','Explore')
  if(['politics.sell','politics.buy','politics.fair','politics.retail','politics.autoTrade'].includes(o.type))return t('商贸','Trade')
  if(['politics.assign','politics.hero','politics.reward','politics.hire'].includes(o.type))return t('人才','Court')
  return o.type==='event'?t('奏报','Dispatch'):t('外交','Pacts')
}
export function itinerary(s,orders,plan){
  const t=(...v)=>tr(s,...v),who=adviser(s),batch=orders.filter(fromPlan)
  const pending=atVisit(s),card=pending?currentCard(s.adventure.trip):null
  const steps=plan?.steps||batch,risks=steps.filter(row=>sensitive(row.o))
  const actions=steps.map(({o,label,delta},i)=>'<li><span class="'+(sensitive(o)?'bad':'good')+'">'+(i+1)+' · '+describe(s,o)+'</span><div>'+esc(label)+'</div>'+
    (delta?'<b class="'+(delta<0?'gold':'good')+'">'+(delta<0?'−':'+')+num(Math.abs(delta))+'</b>':'')+'</li>').join('')
  const danger=risks.map(({o})=>describe(s,o))
  const warning=plan&&danger.length?'<div class="council-risk">'+t('需你决定','Your decision')+' · '+[...new Set(danger)].join(' / ')+
    t('。请先查看明细，采纳后仍可在核签前撤回。','. Review below. You can undo before settlement.')+'</div>':''
  const rival=Object.values(s.factions).find(f=>f.id!==s.player&&f.alive&&f.alerts?.length)
  const other=rival&&!card&&s.target!=='politics'?t(factionName(s,rival.id)+'正在争取「'+victory(s,rival.alerts[0])+'」，可能抢先取胜。',factionName(s,rival.id)+' is close to '+victory(s,rival.alerts[0])+'.'):''
  const summary=card?t(card.story,card.translation):[monthFocus(s),other].filter(Boolean).join(' ')
  const tradeRisk=plan&&steps.some(x=>hold(x.o))?'<p class="bad">'+t('停销下月生效，会影响所有买家。先查盟友与商路，必要时可在核签时撤回停销令。','Export holds take effect next month for all buyers. Check allied routes and undo holds at review if needed.')+'</p>':''
  const current=plan?t('本月拟令','Proposed orders'):t('已列入本月政令','Already drafted')
  const title=card?t(card.zh,card.en):victory(s,s.target)
  const note=s.manual?t('初次游玩可选托管，军师的推演按托管战果计算。','For guided play, enable auto battles as used in simulations.'):t('战斗自动结算。每月仍由你决定是否采纳方略和过月。','Battles resolve automatically. Review orders and end each month yourself.')
  const apply=plan?.steps.length?btn(t(pending?'采纳这次处置':'按方略拟令',pending?'Apply decision':'Draft these orders')+' · '+steps.length,'itinerary:take','primary'):''
  const clear=batch.length?btn(t('撤回整套方略','Undo plan'),'itinerary:undo'):''
  return '<section class="council-plan"><header class="adv-speaker">'+(who?portrait(who.id,60):icon('advisor',36))+
    '<div><small>'+date(s)+' · '+current+'</small><h3>'+esc(title)+'</h3><p>'+esc(summary)+'</p></div>'+btn(t('选战略','Paths'),'ask:strategy','quiet')+'</header>'+
    '<div class="council-line"><span>'+t('战斗','Battles')+' · '+(s.manual?t('亲自指挥','Manual'):t('已托管','Auto'))+'</span>'+
    btn(s.manual?t('改为托管','Enable auto'):t('改为亲自指挥','Use manual'),'manual','quiet')+'<small>'+note+'</small></div>'+
    (plan?'<div class="council-funds">'+t('国库','Treasury')+'　'+num(plan.before)+' → '+num(plan.after)+t(' 文　预计俸饷 ','　Payroll ')+num(plan.pay)+
      '<small>'+t('箭头后是拟令后的现钱。税收、交割、战果要等月末结算。','Cash after orders. Taxes, shipments and battles settle later.')+'</small></div>':'')+
    warning+tradeRisk+(actions?'<ol>'+actions+'</ol>':'<p>'+t('本月暂不追加政令。核对粮饷后，沿用当前安排。','No additional orders this month. Review supplies and keep current policies.')+'</p>')+
    (plan?.steps.some(v=>v.o.type==='adventure.go')?'<small>'+t('探索结果要在出访后才揭晓。拟令后留在这里，军师会再给一条处置建议。','Events are revealed after travel. Stay here for the adviser’s follow-up.')+'</small>':'')+
    '<div class="row">'+apply+clear+btn(t('核签政令','Review orders')+' · '+orders.length,'tab:plan',apply?'active':'primary')+btn(t('再问军师','Ask adviser'),'tab:advisor','quiet')+'</div></section>'
}
