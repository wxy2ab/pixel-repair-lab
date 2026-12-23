import {cityName,personName,tr,esc} from './core.js'
import {payroll} from './politics-shared.js'
import {order} from './engine.js'
import {icon} from './icons.js'
import {btn,num,portrait} from './ui.js'
import {adviser,briefing,proactive,routes} from './advisor.js'
import {tabName,victory,date} from './scenes.js'
import {fromPlan,atVisit,drafted,planLink,monthFocus} from './advisor-itinerary.js'

const labels={
  now:['本月先做什么','What next?'],strategy:['怎么选战略','Which path?'],defense:['如何守城','Defense'],
  supplies:['粮饷够吗','Supplies'],errands:['探索与委托','Quests'],
  military:['军事','Military'],politics:['政治','Politics'],economy:['商贸','Trade'],welfare:['民生','Welfare']
}
const name=(s,k)=>tr(s,...labels[k])
const badge=(s,p,size)=>p?portrait(p.id,size):icon('advisor',size)
const routeIcon={military:'army',politics:'diplomacy',economy:'trade',welfare:'grain'}
const heading=(s,b)=>b.route.late?tr(s,'留意十年时限','Watch the deadline'):b.route.ready?tr(s,'巩固成果','Hold your gains'):b.phase[0]
const choose=(s,b)=>routes.map(id=>btn(icon(routeIcon[id],16)+name(s,id)+(b.plan.target===id?'<i></i>':''),'ask:'+id,b.id===id?'active':'')).join('')

// Only proposals from the local rule set can be drafted. Preview the real
// monthly order on a copy, then repeat this check before the actual command.
export function draftCost(s,step){
  const o=step?.order
  if(!o||s.cities[o.city]?.owner!==s.player||s.phase!=='plan')return null
  const safe=o.type==='war.scout'||o.type==='war.train'||o.type==='politics.letter'&&o.kind==='commerce'||
    o.type==='politics.fair'&&o.fair==='people'||
    o.type==='economy.policy'&&({tax:'light',ration:'full',welcome:true})[o.field]===o.value
  if(!safe)return null
  const copy=structuredClone(s)
  if(order(copy,structuredClone(o)))return null
  const cost=s.factions[s.player].cash-copy.factions[s.player].cash
  if(cost<0||cost>0&&copy.factions[s.player].cash<payroll(copy,s.player))return null
  return cost
}

function recentChange(s,id){
  const last=s.report
  if(!last?.end||!last.start)return ''
  const t=(...v)=>tr(s,...v)
  const labels={count:t('直辖城','Cities'),cash:t('国库','Treasury'),rep:t('信誉','Reputation'),soldiers:t('实兵','Regulars'),population:t('户口','Households')}
  const focus={military:'soldiers',politics:'rep',economy:'cash',welfare:'population'}[id]
  for(const k of ['count',focus,'cash']){
    const d=last.end[k]-last.start[k]
    if(d)return ' · '+t('上月','Last month ')+labels[k]+' '+(d>0?'+':'−')+num(Math.abs(d))
  }
  return ''
}
export function monthlyAdvice(s,cid,orders=[]){
  if(!proactive(s)||s.phase!=='plan')return ''
  const b=briefing(s,cid,'now',orders)
  if(!b)return ''
  const p=adviser(s),t=(...v)=>tr(s,...v),step=b.steps[0],done=drafted(orders)
  const title=atVisit(s)?t('出访归来，先定处置','Resolve the encounter'):done?t('已拟本月方略','Monthly plan drafted'):step.title
  const detail=done?monthFocus(s,b.plan):step.why
  return '<section class="adv-month">'+badge(s,p,48)+'<div><small>'+t('军师进言','Counsel')+' · '+date(s)+recentChange(s,b.id)+'</small>'+
    '<b>'+esc(title)+'</b><p>'+esc(detail)+'</p></div><div class="row">'+planLink(s,orders)+btn(t('问策','Ask')+icon('next',14),'tab:advisor','active')+'</div></section>'
}
export function followUp(s,lesson,orders){
  if(!lesson)return ''
  const t=(...v)=>tr(s,...v),changed=orders.length!==lesson.count||s.lang!==lesson.lang
  return '<aside class="adv-follow"><div><b>'+icon('advisor',17)+t('军师','Adviser')+' · '+
    (changed?t('重新审议','Reassess'):esc(lesson.title))+'</b> '+
    (changed?t('局势或政令有变，回去看看下一步。','Review the next step with your current orders.'):esc(lesson.how))+'</div>'+
    btn(t('再问军师','Ask again'),'ask:return','active')+'</aside>'
}
function campaign(s,b){
  const {plan,id,route,road}=b,t=(...args)=>tr(s,...args)
  return '<aside class="adv-campaign"><div class="adv-choices">'+choose(s,b)+'</div>'+
    '<h3>'+victory(s,id)+'<small>'+(plan.target===id?t('当前志向','Tracking'):t('推演中','Preview'))+'</small></h3>'+
    '<div class="adv-measures">'+route.metrics.map(([label,n,k])=>'<div><span>'+label+'</span><strong class="'+(n>=k?'good':'')+'">'+num(n)+' / '+num(k)+'</strong></div>').join('')+
    '<div><span>'+t(id==='politics'?'连续届数':'连续月数',id==='politics'?'Ballots held':'Months held')+'</span><strong>'+route.streak+' / '+route.goal.streak+'</strong></div></div>'+
    '<small>'+t('指标按当前局面试算，连续次数取上次结算。','Current estimates with streaks from last settlement.')+'</small>'+
    '<h4>'+t('下一步看什么','What to check next')+'</h4><p>'+esc(road.watch)+'</p>'+
    (s.month<25&&!s.sandbox?'<small>'+t('第 25 月起可夺魁，统一全图可提前获胜。','Victory opens in month 25, or earlier for total conquest.')+'</small>':'')+
    '<div class="row">'+(plan.target!==id?btn(t('设为志向','Track this path'),'ask:track','primary'):'')+
    btn(t('看三步方略','Full strategy'),'ask:road','active')+btn(t('胜局复盘','See a win'),'review:'+id,'quiet')+'</div></aside>'
}
function comparison(s,b){
  const t=(...v)=>tr(s,...v),{plan,road,id}=b
  return '<div class="adv-compare">'+plan.details.map(r=>{
    const keys=r.metrics.slice(0,2)
    const tag=r.late?t('时限不足','Out of time'):plan.pick.id===r.id&&!s.sandbox?t('军师建议','Suggested'):plan.target===r.id?t('当前志向','Tracking'):''
    return btn('<span>'+icon(routeIcon[r.id],18)+victory(s,r.id)+'</span><small>'+keys.map(([k,n,m])=>k+' '+num(n)+'/'+num(m)).join(' · ')+
      '</small><b>'+tag+'</b>','ask:path:'+r.id,id===r.id?'active':'')
  }).join('')+'</div>'+
  '<div class="adv-road">'+road.stages.map(([title,text,met],i)=>'<section class="'+(met?'met':b.phase===road.stages[i]?'current':'')+'">'+
    '<h3><em>'+(met?'✓':i+1)+'</em>'+esc(title)+'</h3><p>'+esc(text)+'</p></section>').join('')+'</div>'+
  '<div class="adv-decision"><p>'+esc(road.tradeoff)+'</p><p class="good">'+esc(road.watch)+'</p></div>'+
  '<div class="row">'+btn(t('本月怎么执行','Show monthly steps')+icon('next',15),'ask:'+id,'primary')+
    (plan.target===id?'':btn(t('设为志向','Track this path'),'ask:track','active'))+btn(t('查看霸业','All goals'),'tab:goal')+
    btn(t('看一场胜局','Review a win'),'review:'+id,'quiet')+'</div>'
}
function actionList(s,b){
  const t=(...v)=>tr(s,...v)
  return '<section class="adv-actions"><h3>'+t('单项建议 · 自选','Individual options')+'</h3>'+b.steps.map((q,i)=>{
    const cost=b.urgent.length?null:draftCost(s,q)
    const draft=cost===null?'':btn(t('列入政令','Draft order')+(cost?t(' · '+num(cost)+' 文',' · '+num(cost)+' coins'):''),'ask:draft:'+i,'primary')
    return '<article class="adv-step"><em>'+(i+1)+'</em><div><h4>'+esc(q.title)+'</h4><p>'+esc(q.why)+'</p>'+
      '<p class="adv-how"><b>'+t('做法','How')+'</b>'+esc(q.how)+'</p><div class="row">'+
      btn(t('前往','Open ')+tabName(s,q.tab)+icon('next',14),'ask:go:'+i,'active')+draft+
      (q.city?'<small>'+esc(cityName(s,q.city))+'</small>':'')+'</div></div></article>'
  }).join('')+'<small>'+t('按需选择。列入政令后仍可撤回，核签后才过月。','Choose the steps you want. Orders can be undone before ending the month.')+'</small></section>'
}
function rationale(s,b){
  const {plan,route,id}=b,t=(...v)=>tr(s,...v)
  if(s.sandbox||route.late)return b.road.watch
  const {r}=plan,g=route.goal
  const lead=plan.pick.id!==id?t('眼下我更看好「'+victory(s,plan.pick.id)+'」。','I favor '+victory(s,plan.pick.id)+' right now. '):
    plan.target===id?t('建议沿用当前志向。','Stay on this path. '):t('建议考虑转向。','Consider changing course. ')
  if(id==='politics'&&(plan.backing||s.factions[s.player].breach===s.month||!r.seats))return b.steps.find(v=>['pledge','breach','seat'].includes(v.id))?.why||b.road.tradeoff
  if(route.usable)return lead+t('已连续达标 '+route.usable+' / '+g.streak+' 次。','Streak '+route.usable+' / '+g.streak+'. ')+b.summary
  if(id==='politics'){
    const opportunity=b.steps.find(v=>/^(pact-|courtesy-)/.test(v.id))
    return lead+t('我们已有 '+r.seats+' 座郡治，可以借拥立争票，省下攻城的兵粮。','We hold '+r.seats+' seat(s). Endorsements can save troops and food. ')+(opportunity?.why||b.summary)
  }
  if(id==='military')return lead+t('已有 '+r.owned+' 城，'+r.seats+' 座郡治中有 '+r.secure+' 座稳固。','We hold '+r.owned+' cities and '+r.secure+' of '+r.seats+' seats are secure. ')+
    (r.secure<r.seats?t('先补守军和城防，免得出征后丢了郡治。','Reinforce seats before marching.'):t('按粮道选相邻目标，优先争取能守住的郡治。','Follow supply lines toward nearby seats we can hold.'))
  if(id==='economy')return lead+t('近十二个月出口 '+num(r.exports)+' 文，国库 '+num(s.factions[s.player].cash)+' 文。','Exports over 12 months total '+num(r.exports)+', treasury '+num(s.factions[s.player].cash)+'. ')+
    (r.peers<g.target_c?t('还差 '+(g.target_c-r.peers)+' 个有效伙伴，多找几家买主，别只跟一家做生意。','Find '+(g.target_c-r.peers)+' more qualifying partners. Diversify buyers.'):t('伙伴已够，优先卖出本地余货，兼顾出口和国库。','Enough partners. Sell local surplus to build both exports and reserves.'))
  return lead+t('现有 '+r.owned+' 座城，'+r.qualified.length+' 座符合安居条件。','We hold '+r.owned+' cities, '+r.qualified.length+' prosperous. ')+
    (r.owned<g.target_a?t('还需 '+(g.target_a-r.owned)+' 座。争取邻城自愿归附，既能扩地，也能满足来归要求。','Gain '+(g.target_a-r.owned)+' more. A voluntary accession also satisfies the migration condition.'):t('先照顾已安居的城，给农田留人，别让征兵打断安居。','Protect prosperous towns. Keep farm workers available before recruiting.'))
}
export function consultation(s,cid,ask,orders){
  const t=(...v)=>tr(s,...v),p=adviser(s),topic=ask.topic||'now',long=topic==='strategy'
  const b=briefing(s,ask.cid||cid,long&&ask.path?ask.path:topic,orders)
  if(!b)return ''
  const choice=ask.text?'<small class="adv-question">'+t('问','You')+' · '+esc(ask.text)+'</small>':''
  const intro=long?rationale(s,b):b.summary
  const last=orders.at(-1)
  return '<div class="adv-room">'+
    '<div class="adv-ask">'+['now','strategy','defense','supplies','errands'].map(k=>btn(name(s,k),'ask:'+k,k===topic?'active':'')).join('')+
    '<form id="adv-query"><input aria-label="'+t('想问军师什么','Ask your adviser')+'" autocomplete="off" id="adv-input" maxlength="72" placeholder="'+t('试问“怎么拿郡票？”','How do I get votes?')+'"><button type="submit">'+t('请教','Ask')+'</button></form></div>'+
    choice+(ask.unknown?'<p class="adv-unknown">'+t('这句话我没听明白。可问粮饷、守城、探索或四种胜法。先看眼前最要紧的事。','I didn’t catch that. Ask about supplies, defense, quests or a victory path. Here is the current priority.')+'</p>':'')+
    '<header class="adv-speaker">'+badge(s,p,72)+'<div><small>'+esc(p?personName(s,p.id):t('军师府','Council'))+' · '+esc(cityName(s,b.c.id))+' · '+date(s)+'</small>'+
    '<h3>'+esc(long?victory(s,b.id)+' · '+heading(s,b):b.steps[0].title)+'</h3><p>'+
    (long?'':'<strong>'+(['defense','supplies','errands'].includes(topic)?t('本月方针','This month'):victory(s,b.id))+' · </strong>')+esc(intro)+'</p></div>'+
    btn((proactive(s)?'✓ ':'')+t('主动进言','Monthly advice'),'ask:toggle','quiet')+'</header>'+
    (!long&&b.plan.pick.id!==b.plan.target&&topic==='now'?'<div class="adv-switch">'+t('另有机会 · ','Also consider ')+victory(s,b.plan.pick.id)+btn(t('为什么','Why?'),'ask:strategy','quiet')+'</div>':'')+
    (b.urgent.length&&topic!=='now'&&topic!=='supplies'?'<div class="adv-switch bad">'+esc(b.urgent[0].why)+btn(t('先救急','Resolve'),'ask:now','active')+'</div>':'')+
    (last?.advice&&!fromPlan(last)?'<div class="adv-update" role="status">'+icon('plan',17)+t('已拟','Drafted')+' · '+esc(last.label)+btn(t('撤回','Undo'),'undo:'+(orders.length-1),'quiet')+'</div>':'')+
    (b.id===b.plan.target?'<div class="adv-guide">'+planLink(s,orders)+'<small>'+t('按「'+victory(s,b.id)+'」逐月规划。跟随整套方略时，无需另做单项建议。','Follow the monthly plan for '+victory(s,b.id)+'. Skip individual options when following the full plan.')+'</small></div>':'')+
    (long?comparison(s,b):'<div class="adv-columns">'+actionList(s,b)+campaign(s,b)+'</div>')+
    '<div class="adv-end"><small>'+t('军师按当前局势献策。选上方问题或输入关键词，点击路线可试问。','Advice uses local campaign data. Pick a question or enter keywords. Explore a path without changing goals.')+'</small>'+
    btn(t('核签政令','Review orders')+' · '+orders.length,'tab:plan','active')+'</div></div>'
}
