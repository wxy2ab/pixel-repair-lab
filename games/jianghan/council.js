import {completedProjects} from './skyline.js'
import {heroInbox} from './heroes.js'
import {pending,getAdventure} from './adventure-rules.js'
import {D,cities,tr,esc,army,civ,pop,regular,cityName,personName,factionName} from './core.js'
import {stories} from './events.js'
import {votes,rulers,standing,objectives} from './realm.js'
import {tabName,victory,date,names} from './scenes.js'
import {panel,btn,num,stat,portrait} from './ui.js'
import {icon} from './icons.js'
import {production,foodForecast,limits,rationTable} from './economy.js'
import {court,payroll} from './politics-shared.js'

const delta=n=>(n>0?'+':'')+num(n)
const tone=n=>'<span class="'+(n<0?'bad':n>0?'good':'muted')+'">'+delta(n)+'</span>'
const row=html=>'<div class="row">'+html+'</div>'
const stack=html=>'<div class="stack">'+html+'</div>'
export const to=(s,id,extra='')=>btn(icon(id,17)+tabName(s,id),'tab:'+id,extra)
export const inbox=s=>s.letters.filter(v=>v.b===s.player&&v.month<s.month&&v.answer==null)
export function notices(s){
 const t=(...v)=>tr(s,...v), list=[]
 for(const c of cities(s,s.player)){
   const name=cityName(s,c.id)+' · '
   if(c.grain<pop(c)*2)list.push(name+t('存粮不足两个月','Less than two months of grain'))
   if(!regular(c))list.push(name+t('无实兵守城','No regular defenders'))
   if(c.project?.paused)list.push(name+t('工程暂停','Work paused'))
 }
 if(s.factions[s.player].cash<payroll(s,s.player))list.push(t('国库不足以付清本月军饷和官俸。','The treasury cannot cover current payroll.'))
 if(heroInbox(s)&&s.heroes.active.some(x=>x.expires===s.month))list.push(t('人物来信本月到期，未答将封卷。','An officer letter expires this month. The story will close if unanswered.'))
 const underway=s.adventure?.trip?.choice===null
 if(underway)list.push(t('本月探索尚未决断，封令后将错过此事。','An encounter awaits your decision. Advancing will end the trip.'))
 if(pending(s)>Number(underway))list.push(t('有委托本月到期，未达标将受罚。','A commission is due. Missing the deadline incurs a penalty.'))
 if(inbox(s).length)list.push(t('有来函未答复，封令时将谢绝。','Unanswered letters will be declined.'))
 if(s.events.some(x=>x.owner===s.player&&x.choice===undefined))list.push(t('待决奏报将暂缓。','Pending events will be declined.'))
 for(const v of s.duties)if(v.actor===s.player&&!v.paid&&!v.done)list.push(t('援助义务到期','Aid due')+' · '+date(s,v.due))
 for(const d of Object.values(s.deals))if([d.a,d.b].includes(s.player)&&Object.values(d.until).includes(s.month))list.push(factionName(s,d.a===s.player?d.b:d.a)+t(' · 合约到期',' · Pact expires'))
 for(const id of rulers)if(s.factions[id].warning)list.push(factionName(s,id)+' · '+s.factions[id].alerts.map(k=>victory(s,k)).join(' / ')+t('接近达成',' is within reach'))
 return list
}
function risks(s){
 const list=notices(s)
 return list.length?panel(tr(s,'需留意','Attention'),'<div class="gold">'+list.map(esc).join('<br>')+'</div>'+row((heroInbox(s)?to(s,'people'):'')+(s.adventure?.trip?.choice===null?to(s,'explore'):'')+(s.adventure?.active.length?to(s,'quests'):'')+to(s,'diplomacy')+btn(tr(s,'查看奏报','Dispatches'),'tab:letters'))):''
}
export function dispatches(s,c){
 const t=(...v)=>tr(s,...v), e=s.events.find(x=>x.owner===s.player)
 const story=e&&stories[e.id]
 const f=s.factions[s.player],list=cities(s,s.player)
 const first=t('临川北面的田庄每月送来 80 粮。五月收成取决于前四个月留下多少农户。','The farmstead north of Linchuan yields 80 grain each month. May’s harvest depends on the farmers you retain.')
 const next=t('外使一月送达，次月答复。要向邻城购买铁和马，先提出通商。','Send an envoy to open trade for iron and horses. Replies arrive next month.')
 const current=foodForecast(s,c).rows.find(x=>x.harvest)
 return stack((e?panel(cityName(s,e.city)+' · '+t(...story),'<p>'+t(story[2],story[3])+'</p>'+
 (e.choice===undefined?row(btn(t('准奏','Approve'),'event:yes','primary')+btn(t('暂缓','Decline'),'event:no')):t(e.choice?'已准奏':'已暂缓',e.choice?'Approved':'Declined'))):'')+
 (inbox(s).length?panel(t('待复来函','New letters'),row(inbox(s).map(l=>btn(factionName(s,l.a),'contact:'+l.a)).join('')+to(s,'diplomacy','primary'))):'')+
 (heroInbox(s)?panel(t('人物来信','Officer letters')+' · '+heroInbox(s),row(s.heroes.active.map(x=>personName(s,x.id)+' · '+date(s,x.expires)+t(' 前回复',' deadline')).join('　')+to(s,'people','primary'))):'')+
 (s.guidance?panel(t('太守进言','Counsel'),'<div class="advice">'+portrait(c.governor,64)+'<div><strong>'+personName(s,c.governor)+'</strong><p>'+
 (list.length>2?t('城多事繁，可在各城民政中分别委任。','Delegate city tasks individually in City.'):s.month===1&&s.player==='F1'?first:next)+'</p>'+
 (current?t('预计','Expected')+' '+date(s,current.turn)+t(' 收粮 ',' harvest ')+num(current.harvest):'')+'</div></div>'+
 row(to(s,'city')+to(s,'diplomacy')+(s.month===1?btn(t('试排编训与征兵各 40','Try training & drafting 40'),'example'):'')+btn(t('关闭引导','Hide hints'),'hints','quiet'))):'')+
 panel(t('城中见闻','Around town'),row(to(s,'explore')+to(s,'quests')+to(s,'relics')+to(s,'district'))+
 '<p>'+t('本季可接 ','Offered ')+s.adventure.offers.length+t(' 项，已接 ',' · Active ')+s.adventure.active.length+t(' 项。探索与物资交付可推进委托，先接再办。','. Accept before exploring or delivering supplies to earn progress.')+'</p>')+
 panel(t('时令与灾情','Seasons'),s.news.map(a=>'<p>'+t(a.region,a.county)+' · '+t(a.zh,a.en)+' · '+(a.preview?t('下月生效','Next month'):t('生效中','Active'))+' '+(a.road||'')+'</p>').join('')||t('本月风平浪静。','No weather warnings.'))+
 panel(t('府署','Administration'),row(stat(t('在仕','Officers'),court(s,s.player).length)+stat(t('信誉','Reputation'),f.rep)+stat(t('目标','Ambition'),victory(s,s.target))+to(s,'goal'))))
}
export function grainEstimate(s,c){
 const r=production(s,c)
 const nodes=D.edges.filter(e=>e.claim===c.id&&!s.blocked.includes(e.edge)).reduce((v,e)=>{
   const n=D.nodes.find(x=>x.node===e.node)
   return v+(n.output==='grain'?n.amount:0)
 },0)
 const consumption=army(c)+Math.ceil(civ(c)*rationTable.get(c.ration).ration/100)
 const grain=Math.max(0,Math.min(limits(s,c).grain,c.grain+r.harvest+r.fish+nodes-consumption))
 return {grain,harvest:r.harvest}
}
export function draft(s,orders){
 const t=(...v)=>tr(s,...v), f=s.factions[s.player],own=cities(s,s.player)
 const taxes=own.reduce((v,c)=>v+production(s,c).tax,0), costs=payroll(s,s.player), paid=s.opening.cash-f.cash
 const projected=f.cash+taxes-costs
 return stack(row(btn(t('确认过月','Confirm month')+icon('next',16),'advance','primary')+
 btn((s.manual?'✓ ':'')+t('亲自指挥','Manual battles'),'manual',s.manual?'active':'')+
 btn(t('连续至多 6 月','Run up to 6 months'),'run')+to(s,'letters','push'))+
 panel(date(s)+t(' · 收支预估',' · Budget'),row(stat(t('期初','Opening'),num(s.opening.cash))+stat(t('已下令','Ordered'),tone(-paid))+stat(t('预计税收','Tax'),tone(taxes))+stat(t('俸饷','Payroll'),tone(-costs))+stat(t('预计结余','Estimate'),num(projected))+
 stat(t('本月净额','Net'),tone(projected-s.opening.cash)))+'<small>'+t('按当前岗位与政策估算，未计委任、商单交割、战事与次月来款。','Current jobs and policy only. Excludes delegated orders, trade settlement, war and future receipts.')+'</small>')+
 risks(s)+panel(t('本月政令','Draft orders')+' · '+orders.length,orders.map((v,i)=>'<div class="route row"><span class="gold">'+(i+1)+'</span><span>'+esc(v.label)+'</span><span class="push">'+tone(v.delta||0)+'</span>'+btn(t('撤回','Undo'),'undo:'+i)+'</div>').join('')||t('本月还未下令。可以按现行政策推进。','No new orders. Current policies will continue.'))+
 panel(t('城粮预估','Grain forecast'),own.map(c=>{const r=grainEstimate(s,c);return '<div class="route row">'+btn(cityName(s,c.id),'manage:'+c.id)+num(c.grain)+' → '+num(r.grain)+'　'+t('收成 ','Harvest ')+num(r.harvest)+'　'+t('军户 ','Military ')+army(c)+'</div>'}).join('')))
}
function activity(s,id){
 const t=(...args)=>tr(s,...args),a=getAdventure(s,id),f=s.factions[id]
 if(!a)return ''
 const record=(zh,en,n)=>stat(t(zh,en),num(n))
 const title=factionName(s,id)+(id===s.player?t(' · 本家',' · You'):'')
 return '<div class="jh-rival"><div class="row"><b class="gold">'+title+'</b>　'+cities(s,id).length+t(' 城',' cities')+'　'+
   (f.alive?t('信誉 ','Reputation ')+f.rep:t('败亡','Fallen'))+'<span class="gold push">'+(f.alerts||[]).map(k=>victory(s,k)).join(' · ')+'</span></div>'+
   '<div class="jh-rival-stats">'+record('出访','Trips',a.trips)+record('访得人才','Recruits',a.recruited)+
   record('已接委托','Accepted',a.accepted)+record('已完成','Fulfilled',a.won)+record('失约','Failed',a.failed)+
   record('调配装备','Equips',a.equipped)+record('推行城策','Charters',a.used)+'</div></div>'
}
export function goals(s){
 const t=(...v)=>tr(s,...v), f=s.factions[s.player],r=f.stats||standing(s,s.player), ballots=votes(s)
 const goals=objectives(s), market=goals.find(v=>v.id==='economy'),military=goals.find(v=>v.id==='military')
 const metrics={
 military:[[r.owned,military.target_b,'直辖','Cities'],[r.secure,military.target_c,'稳固郡治','Secure seats']],
 politics:[[r.seats,1,'郡治','Seat'],[r.votes,6,'郡票','Votes'],[f.rep,60,'信誉','Reputation']],
 economy:[[r.trade,market.target_a,'年贸易','Trade'],[r.exports,market.target_b,'出口','Exports'],[r.peers,market.target_c,'伙伴','Partners'],[r.reach,market.target_d,'郡','Counties'],[f.cash,market.target_e,'国库','Coins']],
 welfare:[[r.qualified.length,4,'安居城','Prosperous cities'],[r.peace?80:r.accepted,80,'移民或归附','Arrivals or accession']]
 }
 const hints={
 military:t('郡治需治安 50、城防 30、实兵 60。占领全部 27 城立即获胜。','Each seat needs 50 order, 30 wall and 60 regulars. All 27 cities win immediately.'),
 politics:t('每郡三城，至少两票才能获得支持。每年九月表决。','Win two of three cities’ votes in a county. Ballots are held in September.'),
 economy:t('近 12 月真实外贸，伙伴与郡各须参与 200 文。','Rolling 12 months. Each partner and county must contribute 200 in qualifying trade.'),
 welfare:t('同四城民心 75、治安 70、健康 75，粮足三月，无拥挤、欠粮及欠薪。移民或归附看近 24 月。','Same four cities with 75 approval, 70 order, 75 health, three months of grain, adequate housing and no shortages or arrears. Arrivals within 24 months.')
 }
 return stack('<div class="muted">'+t('第 25 月起可夺魁，第 120 月按治绩决胜。以下为最近一次月末统计。','Win from month 25. The highest score wins at month 120. Latest monthly figures.')+'</div><div class="grid2">'+goals.map(v=>panel(victory(s,v.id)+' · '+(f.streak?.[v.id]||0)+' / '+v.streak+
 (v.id==='politics'?t(' 届',' votes'):t(' 月',' months')),row(metrics[v.id].map(([n,k,a,b])=>stat(t(a,b),'<span class="'+(n>=k?'good':'')+'">'+num(n)+' / '+num(k)+'</span>')).join(''))+'<p>'+hints[v.id]+'</p>'+
 btn(s.target===v.id?t('当前志向','Tracking'):t('设为志向','Track'),'target:'+v.id,s.target===v.id?'active':'')+btn(icon('report',15)+t('胜局复盘','Review win'),'review:'+v.id,'quiet'))).join('')+'</div>'+
 panel(t('九郡试票','County votes'),'<div class="grid3">'+ballots.map(b=>'<div><strong>'+t(b.name,b.id)+' · '+(b.winner?factionName(s,b.winner):'—')+'</strong><small>'+b.ballots.map(v=>cityName(s,v.id)+' → '+(v.choice?factionName(s,v.choice):'—')).join('　')+'</small></div>').join('')+'</div>')+
 panel(t('天下大势','Rivals'),'<small>'+t('累计行动次数。调配装备含转交和替换，旧存档未记录的行动从升级后开始统计。','Cumulative counts. Equips include transfers and replacements. New counters for older saves start at migration.')+'</small>'+rulers.map(id=>activity(s,id)).join('')))
}
export function report(s,archive=[]){
 const t=(...v)=>tr(s,...v), r=s.report
 if(!r)return panel(t('首月','First month'),t('月末将列出各城收支。','Your first report is due at month end.')+row(to(s,'letters')+to(s,'plan')))
 const stats=[['cash','国库','Treasury'],['grain','城粮','Grain'],['population','户口','Homes'],['soldiers','实兵','Regulars'],['science','研究','Research'],['rep','信誉','Reputation']]
 const entries=s.logs.filter(l=>l.month===r.month)
 const shipments=(r.shipments||[]).map(x=>{
   const item=D.market.find(v=>v.item===x.item)
   const received=x.status==='arrived',buying=x.buyer===s.player
   const cash=(received?x.payment*((x.seller===s.player?1:0)-(buying?1:0)):0)-(buying?x.freight:x.sellerEscort)
   return '<div class="route row"><b>'+cityName(s,x.from)+' → '+cityName(s,x.to)+'</b>'+
     t(item.zh,item.en)+' × '+x.n+' · '+(received?t('送达','Delivered'):t('退运','Returned'))+
     '<span class="muted">'+t('货款 ','Price ')+num(x.payment)+' · '+t('运费 ','Freight ')+num(x.freight)+'</span><span class="push">'+tone(cash)+'</span></div>'
 }).join('')
 const news=(r.clashes||[]).filter(x=>x.conquest).map(x=>'<p>'+cityName(s,x.city)+' · '+factionName(s,x.loser)+' → '+factionName(s,x.winner)+'</p>').join('')
 return stack(panel(date(s,r.month)+' · '+t('月末结算','Monthly report'),row(stats.map(([k,a,b])=>stat(t(a,b),num(r.end[k])+' '+tone(r.end[k]-r.start[k]))).join('')))+
 completedProjects(s)+
 (entries.length?panel(t('要闻','Highlights'),entries.map(l=>'<p>'+(l.city?cityName(s,l.city)+' · ':'')+esc(t(l.zh,l.en))+'</p>').join('')):'')+
 (s.phase==='plan'?row(btn(t('回到城中','Return'),'close','primary')+to(s,'letters')+to(s,'goal')+to(s,'army')):'')+
 (news?panel(t('易主城池','Changed hands'),news):'')+
 (shipments?panel(t('商队收支','Shipments'),shipments):'')+
 panel(t('各城明细','Accounts'),r.cities.map(b=>{const l=b.ledger;return '<div class="route row">'+(s.phase==='plan'?btn(cityName(s,b.id),'manage:'+b.id):cityName(s,b.id))+stat(t('税收','Tax'),num(l.tax))+stat(t('俸饷','Pay'),num((l.salary||0)+(l.wages||0)))+stat(t('收粮','Harvest'),num(l.harvest))+stat(t('消耗','Used'),num((l.foodUsed||0)+(l.armyGrain||0)))+stat(t('实兵','Regulars'),num(b.soldiers))+stat(t('存粮','Grain'),num(b.grain))+'</div>'}).join(''))+
 panel(t('治绩年表','Chronicle'),'<details><summary>'+t('按月查看','Monthly results')+' · '+s.history.length+'</summary>'+[...s.history].reverse().map(x=>'<div class="route row">'+date(s,x.month)+' · '+x.count+t(' 城',' cities')+'　'+icon('cash',16)+num(x.cash)+'　'+icon('grain',16)+num(x.grain)+'　'+icon('people',16)+num(x.population)+'　'+t('治绩 ','Score ')+x.score+(archive.some(v=>v.month===x.month)?btn(t('回到月初','Rewind'),'rewind:'+x.month,'push'):'')+'</div>').join('')+'</details>'))
}
export function finalCouncil(s){
 const t=(...v)=>tr(s,...v), result=s.result
 return stack('<div class="verdict"><h2>'+t(result.winner===s.player?'功业既成':'山河易主',result.winner===s.player?'Victory':'The realm has changed')+'</h2>'+
 date(s,result.month)+' · '+(result.winner?factionName(s,result.winner)+' · '+(result.paths.length?result.paths.map(k=>victory(s,k)).join(' · '):victory(s,'')):t('失去最后一城','Your house has fallen'))+'</div>'+
 row((s.factions[s.player].alive?btn(t('继续自由演进','Continue in free play'),'sandbox','primary'):'')+btn(t('存档','Save'),'tab:saves')+btn(t('回到标题','Title'),'title'))+
 panel(t('群雄治绩','Final standings'),result.rank.map((v,i)=>'<div class="route row">'+(i+1)+'　'+factionName(s,v.id)+'　'+v.owned+t(' 城',' cities')+'<span class="push gold">'+v.score+'</span></div>').join(''))+report(s))
}
export function guide(s){
 const t=(...v)=>tr(s,...v)
 return stack([
 ['掌印第一月','Your first month','点城内右上角「军师问策」或按 A，先看「怎么选战略」，再问「本月先做什么」。可输入“缺粮怎么办”或“怎么拿郡票”。点「前往」查看做法，政令可在「结束本月」中撤回。','Open Adviser in town or press A. Try “Which path?” then “What next?”. Ask about food or votes. Open a step to see how it works. Review or undo orders under End month.'],
 ['跟着军师走','Guided play','选一条胜法，点「设为志向」。从军师或月报打开「本月完整方略」，可改为托管战斗。先看花费、宣战与盟约，再按方略拟令。遇到探索事件再确认一次处置。点「核签政令」过目，确认结束本月。','Track a victory path and open the monthly plan from Adviser or a monthly report. Enable auto battles if desired. Check costs, war and treaty risks before drafting. Confirm encounters separately. Review the orders, then end the month.'],
 ['因地制宜','Local strengths','点城名下方的地标，查各城特产、乡兵和营造优惠。农田、作坊、集市升到二级可获得当地加成，在设有书院的城里研习当地专学可减费。','Open the landmark below the city name to compare local troops and discounts. Fields, workshops and markets gain local bonuses at level 2. Academies offer local study discounts.'],
 ['出访与委托','Exploration and quests','每月可派一人探索一次，花费 50 文和本城 20 粮，当月决定如何处置。每季发布两项委托，先接再办。可以婉拒，已接逾期会受罚。','Send an officer once a month for 50 coins and 20 local grain. Resolve the encounter before ending the month. Two quests arrive each quarter. Decline freely or accept and meet the deadline to avoid a penalty.'],
 ['人物与宝库','Court and treasury','在人才页看生平和履历。重点人物来信保留三个月，首封答复会改变后续。宝库可为武将穿戴装备，也可消耗典籍为当前城留下永久加成。','Read biographies and service records in Court. Reply within three months to shape an officer’s next letter. Equip items in Treasury or spend a book for a permanent city bonus.'],
 ['养民与用兵','Food and troops','每户每月吃一粮。五月和九月收割，农户转为军户后会减产。先编训预备兵，再征新兵。军饷与官俸在当月收入之后支付。','One household consumes one grain per month. Harvests come in May and September. Train reserves before drafting. Troops and officers are paid after tax.'],
 ['商路与外交','Trade and pacts','点天下选城。通商允许买卖，借道允许穿城，两者分别缔约。书信在下一月答复，货物在战斗后交割。','Select a map city. Sign separate commerce and transit treaties. Replies arrive next month. Goods settle after battle.'],
 ['城池变迁','City growth','营造中可见脚手架，完工次月新建筑出现。点「营造 → 城池变迁」对照开局与今日。城中建筑受损后会变暗，可从城貌列表进入修复。','Scaffolding marks construction. A completed building opens next month. In Build, choose City growth to compare the opening skyline with today. Select a darkened structure in the list for repair.'],
 ['诸侯行迹','Rival activity','其他五家诸侯也会出访、完成委托、装备部下和推行城策。打开「霸业」可比较各家的累计行动。','Other lords explore, take commissions, equip officers and use charters. Compare their actions in Goals.'],
 ['地方战法','Local battle skills','训练本城乡兵后，出征沿用起兵城战法。调防入城后按驻地重新编伍。在九郡风物查战法条件、克制与弱点。','Regiments carry their muster city’s skills on the march. Transferred troops adopt their new base’s doctrine. The Gazetteer lists triggers, counters and weaknesses.'],
 ['出征与守城','War','沿相邻道路出征。战前可调换部署，战时选令、走格、攻击，或交给将领。失城且有水路可撤时，安排六渡救民。','March to an adjacent city. Deploy, issue orders, move and attack or delegate. Evacuate civilians by boat after a defeat when possible.'],
 ['十年定局','Victory','可争夺军事、政治、经济或民生胜利。点霸业查看门槛。每月自动保存，跨设备请从存档页导出再导入。','Pursue military, political, trade or welfare victory. See Goals for exact requirements. Autosaves are local. Export and import to change devices.']
 ].map(([a,b,c,d])=>panel(t(a,b),t(c,d))).join(''))
}
export function saveView(s,slots,active){
 const t=(...v)=>tr(s,...v), labels={current:t('临时进度','Resume'),start:t('月初','Month start'),previous:t('上月','Previous month'),battle:t('战前','Before battle')}
 return stack(row((active?btn(t('导出本局','Export game'),'export','primary'):'')+btn(t('导入文件','Import file'),'import')+(active?'<input maxlength="24" id="slot-name" placeholder="'+t('可选存档名','Optional name')+'">':''))+
 '<div>'+[...Object.keys(labels),...Array.from({length:10},(_,i)=>String(i+1))].map(k=>{
 const v=slots.find(x=>x.slot===k)
 return '<div class="route row"><b>'+(labels[k]||'# '+k)+'</b><span>'+(v?esc(v.name)+'　'+factionName(s,v.player)+' · '+date(s,v.month)+'<small>'+t(...names[v.scenario])+' · '+new Date(v.date).toLocaleString(s.lang==='zh'?'zh-CN':'en-US')+'</small>':'—')+'</span><div class="row push">'+(active&&!labels[k]?btn(t('写入','Save'),'save:'+k):'')+(v?btn(t('读取','Load'),'load:'+k,'active')+(!labels[k]?btn(t('删除','Delete'),'erase:'+k,'danger'):''):'')+'</div></div>'
 }).join('')+'</div>')
}
