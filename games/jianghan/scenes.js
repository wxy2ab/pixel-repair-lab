import {maxSeed} from './seed.js'
import {D,cityName,pop,regular,cities,factionName,tr,personName,hostile,edge,around,esc} from './core.js'
import {adviser,briefing,proactive} from './advisor.js'
import {icon,iconButton} from './icons.js'
import {btn,portrait,num,stat,panel} from './ui.js'
import {rulers,objectives} from './realm.js'
import {intelligence} from './war.js'
import {stories} from './events.js'
import {cityArt,positions,architecture} from './skyline.js'
export {positions}
import {cityType,landmark} from './locality.js'
import {heroInbox} from './heroes.js'

export const tabs={
 itinerary:['本月方略','Monthly plan'],
 advisor:['军师问策','Ask the adviser'],
 skyline:['城池变迁','City growth'], review:['胜局复盘','Winning games'], district:['九郡风物','Gazetteer'], explore:['探索','Explore'], quests:['委托','Quests'], relics:['宝库','Treasury'],
 city:['民政','City'], build:['营造','Build'], people:['人才','Court'], tech:['研学','Study'],
 trade:['商路','Trade'], diplomacy:['外交','Pacts'], army:['兵营','Army'], march:['出征','March'],
 goal:['霸业','Goals'], plan:['核签政令','Orders'], report:['月报','Report'], map:['天下','Map'],
 menu:['系统','Menu'], saves:['存档','Saves'], help:['指引','Guide'], letters:['奏报','Dispatches'],
 province:['领地','Cities'], intel:['城池情报','Intelligence'], setup:['新局','New campaign']
}
export const tabName=(s,k)=>tr(s,...tabs[k])
export const names={
 standard:['江汉初起','River Dawn','前三个月诸侯互不宣战，适合从临川学会经营。','Three months of peace among the great houses. Learn the ropes in Linchuan.',2,'F1'],
 frontier:['北关争马','Northern War','安陵与朔原交战，双方已付 600 文，各增马铁 30、预备 20。','Anling and Shuoyuan start at war. Each pays 600 for 30 horses, 30 iron and 20 reserves.',5,'F3'],
 delta:['百舸争流','River Traders','水城自带码头，临川、江陵、临海各付 120 文，互市一年。','Water cities start with docks. Linchuan, Jiangling and Linhai each pay 120 for a year of trade.',1,'F5']
}
const houseText={
 F1:['一城起家，临河握粮。先与新禾通商，再争清江郡的支持。','A fertile riverside seat. Trade with Xinhe, then seek the county’s support.'],
 F2:['守住安陵才有资格争票。通商将满时先补守军，国库留钱续盟。','Hold Anling to stay eligible. Reinforce before pacts expire and budget for renewals.'],
 F3:['坐拥北关马场。早训劲旅，趁邻国未稳挥师南下。','Build a cavalry force in the northern passes and ride south.'],
 F4:['早取白沙，留意新禾、赤岩的归属。四城安居之前，别错过拓地时机。','Secure Baisha early. Look to Xinhe or Chiyan for a fourth city to settle.'],
 F5:['沿海盐市，商船云集。发展作坊，开辟远郡商路。','Develop coastal workshops to sell goods to distant markets.'],
 F6:['据险守关，采石炼铁。先巩固城防，再伺机东进。','Defend the mountain passes, stock up on iron and strike east.']
}
export function date(s,n=s.month){
 const y=Math.ceil(n/12), m=(n-1)%12+1
 return tr(s,'第'+y+'年 · '+['正','二','三','四','五','六','七','八','九','十','冬','腊'][m-1]+'月','Year '+y+' · '+['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m-1])
}
export const color=id=>({F1:'#096659',F2:'#914929',F3:'#99382c',F4:'#34618c',F5:'#7f547d',F6:'#816222'})[id]||'#414b44'
export const victory=(s,id)=>{const v=D.victory.find(x=>x.id===id);return v?tr(s,v.zh,v.en):tr(s,'十年治绩','Ten-year score')}
function tools(s,muted){
 const t=(...x)=>tr(s,...x)
 return '<div class="toolbelt">'+iconButton(muted?'muted':'sound','sound',t('音效','Sound'))+btn(t('EN','中'),'language','round')+iconButton('full','full',t('全屏','Fullscreen'))+'</div>'
}
export function title(s,current,muted){
 const t=(...x)=>tr(s,...x)
 return '<div class="title-page">'+tools(s,muted)+'<div class="title-block"><div class="ornament">'+t('九 郡 · 二 十 七 城','NINE COUNTIES   ·   27 CITIES')+'</div><h1>'+t('江汉春秋','Jianghan<br>Chronicles')+'<i>九郡</i></h1><div class="lead">'+t('治一城烟火，定九郡山河','Tend your city. Shape a realm.')+'</div><div class="title-actions">'+
 (current?btn(icon('next')+t('继续游戏','Continue')+'<small>'+tr(s,D.factions.find(x=>x.id===current.player)?.zh,D.factions.find(x=>x.id===current.player)?.en)+' · '+date(s,current.month)+'</small>','load:current','imperial'):'')+
 btn(icon('goal')+t('开始新局','New campaign')+icon('next',16),'new',current?'paper':'imperial')+
 '<div>'+btn(icon('save',17)+t('读取存档','Load'),'tab:saves','quiet')+btn(icon('tech',17)+t('玩法指引','Guide'),'tab:help','quiet')+'</div></div></div><div class="title-foot">'+t('架空汉末　·　单人策略','HISTORICAL FICTION   ·   SINGLE PLAYER')+'</div></div>'
}
export function setup(s,cfg,hasAutosave=false){
 const t=(...x)=>tr(s,...x), f=s.factions[cfg.player], own=cities(s,cfg.player), scenario=names[cfg.scenario]
 return '<div class="stack setup"><div class="grid3">'+Object.entries(names).map(([k,v],i)=>
 btn('<small>0'+(i+1)+'</small>'+t(...v),'scenario:'+k,k===cfg.scenario?'active':'')).join('')+'</div><div class="muted">'+t(scenario[2],scenario[3])+'</div>'+
 '<div class="houses">'+rulers.map(id=>{const city=s.cities[s.factions[id].capital];return btn(portrait(city.governor,56)+'<span>'+factionName(s,id)+'<small>'+victory(s,s.factions[id].aim)+'</small></span>',
 'house:'+id,id===cfg.player?'active':'')}).join('')+'</div>'+
 '<div class="setup-details">'+portrait(s.cities[f.capital].governor,85)+'<div><strong>'+factionName(s,f.id)+'</strong>　'+own.map(c=>cityName(s,c.id)).join(' · ')+'　'+num(f.cash)+t(' 文',' coins')+'<p>'+t(...houseText[f.id])+'</p></div></div>'+
 '<div class="row seed-line"><label>'+t('世界种子','World seed')+' <input type="number" min="0" max="'+maxSeed+'" step="1" inputmode="numeric" required id="world-seed" value="'+cfg.seed+'"></label>'+
 '<div class="row">'+btn(t('随机','Random'),'randomSeed','paper')+
 (hasAutosave?btn(t('沿用上局设置','Use last setup'),'previousSetup'):'')+'</div>'+
 '<small>0–'+maxSeed+' · '+t('同一编号可重玩相同天时与奇遇序列。','Reuse a seed to repeat the calendar and encounters.')+'</small></div><div class="row">'+
 btn((cfg.guidance?'✓ ':'')+t('新手引导','Hints'),'hints',cfg.guidance?'active':'')+
 btn(cfg.classic?t('原案快局','Classic'):t('均衡长局','Extended'),'rules')+
 btn(t('执掌印绶','Take command')+icon('next',15),'begin','primary push')+'</div><small>'+
 ruleSummary(cfg,t)+'</small></div>'
}
function ruleSummary(cfg,t){
 const [a,,e,w]=objectives(cfg)
 return t('军事须守住 '+a.target_b+' 城、'+a.target_c+' 座稳固郡治 '+a.streak+' 个月。民生须同四城安居 '+w.streak+' 个月。商贸须年成交 '+num(e.target_a)+' 文、国库 '+num(e.target_e)+' 文等条件连达 '+e.streak+' 个月。',
  'Hold '+a.target_b+' cities with '+a.target_c+' secure seats for '+a.streak+' months. Keep the same four cities prosperous for '+w.streak+' months. Trade requires '+num(e.target_a)+' annual turnover and '+num(e.target_e)+' coins among other goals for '+e.streak+' months.')
}
const spot=[
 ['city','府署','Hall'],['tech','学宫','Study'],['people','访贤','Court'],
 ['army','兵营','Barracks'],['trade','集市','Market'],['diplomacy','使馆','Embassy'],
 ['build','营造','Works'],['march','城门','Gate']
]
function cityScene(s,c){
 const xy=positions[Number(c.id.slice(1))-1]
 return '<div class="scroll-world town"><div class="town-art '+cityArt(c)+'">'+architecture(c)+'<div class="glints"></div>'+
 spot.map(([id,zh,en],i)=>'<button data-act="tab:'+id+'" class="plaque" style="left:'+xy[i*2]+'%;--y:'+xy[i*2+1]+'%;top:var(--y)">'+icon(id,18)+tr(s,zh,en)+'</button>').join('')+'</div></div>'
}
function ventures(s,c){
 const a=s.adventure
 const badges={quests:a.offers.length+a.active.length,explore:Number(a.trip?.choice===null),relics:a.inventory.reduce((sum,n)=>sum+n,0)}
 return '<div class="ventures">'+['explore','quests','relics'].map(id=>btn(icon(id,21)+tabName(s,id)+(badges[id]?'<b>'+badges[id]+'</b>':''),'tab:'+id)).join('')+'</div>'+
 btn(icon('district',17)+landmark(s,c)+icon('next',12),'tab:district','district-link')
}
function mapScene(s,cid,zoom){
 const x=c=>c.x/1060*100,y=c=>c.y/840*100
 const lines=D.edges.map(e=>{
 const a=s.cities[e.a],b=s.cities[e.b]
 return '<line class="'+(e.mode==='water'?'river':'road')+(s.blocked.includes(e.edge)?' cut':'')+([a.id,b.id].includes(cid)?' nearby':'')+'" x1="'+x(a)+'%" x2="'+x(b)+'%" y1="'+y(a)+'%" y2="'+y(b)+'%"/>'
 }).join('')
 return '<div class="scroll-world atlas"><div class="map-art" style="--zoom:'+zoom+'"><svg class="lines">'+lines+'</svg>'+
 Object.values(s.cities).map(c=>'<button class="flag'+(cid===c.id?' chosen':'')+(c.owner===s.player?' ours':'')+'" style="--flag:'+color(c.owner)+';left:'+x(c)+'%;top:'+y(c)+'%" data-act="place:'+c.id+'">'+
 (c.seat?'<b>◆</b>':'')+cityName(s,c.id)+'</button>').join('')+'</div></div>'+
 '<div class="zoom">'+btn(icon('advisor',17)+tr(s,'军师','Ask'),'tab:advisor','adv-map')+btn('−','zoom:out')+btn(Math.round(100*zoom)+'%','zoom:reset')+btn('+','zoom:in')+'</div>'
}
export function intelligenceView(s,c){
 const t=(...v)=>tr(s,...v), own=c.owner===s.player, scan=intelligence(s,c)
 const info=own?regular(c)+' + '+c.reserve:scan.label||scan.troops&&Object.values(scan.troops).reduce((a,b)=>a+b,0)||'—'
 const place=cityName(s,c.id)
 const links=around(s,c.id).map(d=>{
 const e=edge(c.id,d.id), node=D.nodes.find(v=>v.node===e.node), output=D.market.find(r=>r.item===node.output)
 return '<div class="route row">'+btn(cityName(s,d.id),'place:'+d.id)+'<span class="muted">'+t(e.mode==='water'?'水路':'陆路',e.mode==='water'?'River':'Land')+' · '+t(node.zh,node.en)+'</span><span class="gold">'+(s.blocked.includes(e.edge)?t('封闭','Closed'):node.amount?'+'+node.amount+' '+t(output?.zh,output?.en):node.node==='pass'?t('山战','Ridge'):t('运力 +200','Capacity +200'))+'</span><span class="push">'+t('归 ','Held by ')+cityName(s,e.claim)+'</span></div>'
 }).join('')
 return '<div class="stack">'+panel(place+'　·　'+factionName(s,c.owner)+(hostile(s,c.owner,s.player)?t('　交战',' · At war'):''),'<div class="row">'+stat(t('郡属','County'),t(c.region,c.county))+stat(t('城防','Wall'),c.wall)+stat(t('兵力','Garrison'),info)+
 (own?stat(t('户口','Population'),pop(c)):stat(t('情报','Scouted'),scan.month?date(s,scan.month):t('估计','Estimate')))+'</div>')+
 '<div class="row">'+(own?btn(t('进入城内','Enter city'),'home:'+c.id,'primary')+btn(t('民政','City'),'tab:city'):btn(t('派遣使节','Diplomacy'),'contact:'+c.owner,'primary'))+
 btn(t('商路','Trade'),'tab:trade')+btn(t('调兵出征','March'),'tab:march')+btn(landmark(s,c)+' · '+cityType(s,c),'tab:district','push')+'</div>'+panel(t('邻城与沿途据点','Neighbors and outposts'),links)+'</div>'
}
export function scene(s,ui,muted){
 const {cid,map,zoom,orders}=ui, c=s.cities[cid], f=s.factions[s.player], own=c.owner===s.player, t=(...v)=>tr(s,...v)
 const city=own?c:s.cities[f.capital]
 const month=(s.month-1)%12+1, event=s.events.find(e=>e.owner===s.player&&e.choice===undefined)
 const mail=s.letters.filter(l=>l.b===s.player&&l.answer==null&&l.month<s.month).length
 const metric=(id,title,v,act)=>btn(icon(id,20)+'<span><small>'+title+'</small>'+num(v)+'</span>','tab:'+act,'metric')
 const action=id=>btn(icon(id,23)+tabName(s,id),'tab:'+id,'nav-item')
 const personal=heroInbox(s)
 const hint=event?t(...stories[event.id]):personal?t('人物来信','Officer letters'):mail?t('使节来函','New letters'):t('奏报','Dispatches')
 const p=adviser(s),tip=proactive(s)&&briefing(s,city.id,'now',orders)?.steps[0]?.title
 const ask=btn((p?portrait(p.id,32):icon('advisor',24))+'<span><b>'+t('军师问策','Adviser')+'</b>'+
   (tip?'<small title="'+esc(tip)+'">'+esc(tip)+'</small>':'')+'</span>','tab:advisor','adv-call')
 return '<div class="game-board">'+(map?mapScene(s,cid,zoom):cityScene(s,city)+ventures(s,city))+
 '<header class="hud"><button data-act="tab:goal" class="mandate"><b>'+factionName(s,s.player)+'</b><span>'+date(s)+'<small>'+t(['春耕','春耕','春耕','夏种','夏收','盛夏','秋耕','秋耕','秋收','初冬','隆冬','岁末'][month-1],['Spring','Summer','Autumn','Winter'][Math.floor((month-1)/3)])+'　'+(s.sandbox?t('自由演进','Free play'):s.month+' / 120')+'</small></span></button>'+
 '<div class="metrics">'+metric('cash',t('国库','Treasury'),f.cash,'plan')+metric('grain',t('城粮','Grain'),city.grain,'city')+metric('people',t('户口','Homes'),pop(city),'city')+metric('army',t('实兵','Regulars'),regular(city),'army')+metric('tech',t('研究','Science'),f.science,'tech')+'</div>'+
 '<div class="toolbelt">'+iconButton('report','tab:report',tabName(s,'report'))+iconButton('save','tab:saves',tabName(s,'saves'))+iconButton('menu','tab:menu',tabName(s,'menu'))+'</div></header>'+
 '<div class="city-switch">'+iconButton('prev','cycle:-1',t('上座城','Previous city'))+btn(cityName(s,city.id)+icon('down',13),'tab:province','switch-name')+iconButton('next','cycle:1',t('下座城','Next city'))+'</div>'+
 (map?'':'<div class="inbox">'+ask+btn(icon('diplomacy',20)+'<span>'+esc(hint)+'</span>'+(event||mail||personal?'<i></i>':''),'tab:letters','letter')+'</div>')+
 '<nav class="bar">'+btn(icon(map?'city':'map',28)+t(map?'城内':'天下',map?'City':'Map'),'map','atlas-switch')+
 '<div class="nav-strip">'+['city','build','people','tech','trade','diplomacy','army','march','goal'].map(action).join('')+'</div>'+
 btn('<span>'+t('结束本月','End month')+'</span><small>'+t('核签 ','Review ')+orders.length+t(' 道政令',' orders')+'</small>'+icon('next',20),'tab:plan','turn')+'</nav></div>'
}
