import military from './design/proofs/military.json' with { type:'json' }
import politics from './design/v6-prior/F2.json' with { type:'json' }
import economy from './design/proofs/economy.json' with { type:'json' }
import welfare from './design/v6-prior/F4.json' with { type:'json' }
import {cityName,factionName,tr} from './core.js'
import {objectives} from './realm.js'
import {date,names,victory} from './scenes.js'
import {icon} from './icons.js'
import {skillName} from './regiment.js'
import {btn,num,stat} from './ui.js'

const runs={military,politics,economy,welfare}
const goal=id=>objectives({classic:false}).find(v=>v.id===id)
const chart={
 military:['secure','稳固郡治','Secure seats','先在边城囤粮练兵，主力出征后郡治仍要留下 60 实兵。新占郡治还要恢复城防与治安。','Grow a frontier army and stockpile grain. Leave 60 regulars in each seat and restore order and walls after conquest.'],
 politics:['votes','郡票','County votes','优先争取能补足郡内第二票的盟友。九月前检查拥戴和同盟，隔年再保住六郡。','Seek partners who add a second vote in a county. Renew alliances and endorsements before both September ballots.'],
 economy:['trade','近十二月成交','12-month trade','先打开五个以上的市场，再看郡数和出口额。旧商单会逐月过期，连续达标时也要接新单。','Open at least five markets and watch exports and county coverage. Keep making deals as older sales expire.'],
 welfare:['qualified','安居城','Prosperous cities','给移民留足住房和口粮，让同四座城连续安居 '+goal('welfare').streak+' 个月。','Keep the same four cities prosperous for '+goal('welfare').streak+' straight months. Leave housing and food for new arrivals.']
}
const value=(m,id)=>id==='welfare'?m.qualified.length:m[chart[id][0]]
const stepButton=(n,label)=>btn(label,'frame:'+n,'review-step')
export function review(s,id){
 const t=(...args)=>tr(s,...args),run=runs[id],end=run.month,def=chart[id]
 return '<div class="stack review"><div class="review-tabs">'+Object.keys(runs).map(key=>btn(victory(s,key),'review:'+key,key===id?'active':'')).join('')+'</div>'+
 '<div class="row"><h3 class="gold">'+factionName(s,run.player)+' · '+t(...names[run.scenario])+'</h3><span class="muted">'+t('种子 ','Seed ')+run.seed+t('　均衡长局',' · Extended')+'</span>'+btn(icon('back',14)+t('返回霸业','Goals'),'tab:goal','quiet push')+'</div>'+
 '<section class="jh-section"><div id="review-frame">'+reviewFrame(s,id,end)+'</div>'+
 '<div class="review-slider">'+stepButton(-1,icon('prev',18)+t('上月','Prev'))+
 '<input type="range" id="review-month" aria-label="'+t('复盘月份','Replay month')+'" min="1" max="'+end+'" step="1" value="'+end+'">'+
 stepButton(1,t('下月','Next')+icon('next',18))+'</div>'+
 '<div class="row">'+btn(t('开局','Start'),'frame:first')+btn(t('达标起点','Winning streak'),'frame:streak')+btn(t('胜局','Finish'),'frame:last')+'</div></section>'+
 '<p>'+t(def[3],def[4])+'</p><small>'+t('四份战报来自正常开局的电脑对局。拖动时间轴看当月实绩，当前存档不会变化。','These four records come from AI campaigns with ordinary starts. Drag to see each month without affecting your save.')+'</small></div>'
}
function reviewFrame(s,id,month){
 const t=(...args)=>tr(s,...args),run=runs[id],def=chart[id],m=run.months[month-1],g=goal(id)
 const target=g.target_a, series=run.months.map(r=>value(r,id)),peak=Math.max(...series,target)
 const x=i=>+(1000*i/(series.length-1)).toFixed(2),y=n=>+(95-85*n/peak).toFixed(2)
 const path=series.map((n,i)=>x(i)+','+y(n)).join(' ')
 const v=value(m,id), count=m.streak[id]||0
 const line='<svg aria-hidden="true" viewBox="0 0 1000 100" preserveAspectRatio="none" class="review-chart">'+
 '<path d="M0,'+y(target)+'H1000" stroke="#eac478" stroke-dasharray="6 5"/>'+
 '<polygon points="0,100 '+path+' 1000,100" fill="#71d9b724"/>'+
 '<polyline points="'+path+'" fill="none" stroke="#85dac0" stroke-width="3" vector-effect="non-scaling-stroke"/>'+
 '<path d="M'+x(month-1)+',0V100" stroke="#fff4ce" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>'
 const metric=(a,b,n)=>stat(t(a,b),num(n))
 const common=metric('直辖城','Cities',m.owned)+metric('国库','Treasury',m.cash)
 const extra={
   military:metric('实兵','Regulars',m.soldiers)+metric('郡治','Seats',m.seats),
   politics:metric('郡治','Seats',m.seats)+metric('信誉','Reputation',m.rep),
   economy:metric('出口','Exports',m.exports)+metric('伙伴','Partners',m.peers)+metric('郡','Counties',m.reach),
   welfare:metric('迁入户','Arrivals',m.accepted)+stat(t('近两年归附','Accession'),m.peace?t('有','Yes'):t('无','No'))
 }
 const clashes=m.clashes.filter(b=>[b.winner,b.loser].includes(run.player)).map(b=>cityName(s,b.city)+' · '+factionName(s,b.winner)+t('胜',' won')+(b.conquest?t('，城池易主',', captured'):''))
 const activity=m.activity
 const counts=activity?'<div class="jh-rival-stats review-activity">'+
   metric('累计出访','Total trips',activity.trips)+metric('委托完成','Fulfilled',activity.won)+
   metric('装备调配','Equips',activity.equipped)+metric('推行城策','Charters',activity.used)+
   metric('战法触发','Skill uses',activity.triggers)+metric('克制命中','Counters',activity.counters)+'</div>':''
 const skills=m.clashes.flatMap(clash=>clash.skills||[]).filter(r=>r.owner===run.player&&r.triggers).map(r=>skillName(s,r.city)+' ×'+r.triggers)
 const notes=id==='politics'?(month%12===9?t('九月表决','September ballot'):t('试票','Indicative vote')):id==='welfare'?m.qualified.map(c=>cityName(s,c)).join(' · '):''
 return '<div class="row"><b>'+date(s,month)+t('　月末',' · Close')+'</b><span class="push gold">'+month+' / '+run.month+'</span></div>'+
 '<div class="row review-label"><b class="good">'+t(def[1],def[2])+'　'+num(v)+'</b><span class="gold">'+t('门槛 ','Target ')+num(target)+'</span><span class="push">'+t('连续达标 ','Streak ')+count+' / '+g.streak+t(id==='politics'?' 届':' 月',id==='politics'?' ballots':' months')+'</span></div>'+line+
 '<div class="row">'+common+extra[id]+'</div>'+counts+'<small class="review-events">'+[notes,...clashes,...skills].filter(Boolean).join('　')+'</small>'
}
// Updating only the reading keeps pointer capture on the range input.
export function frame(s,id,where,dialog){
 const slider=dialog.querySelector('#review-month'),run=runs[id]
 if(!slider)return
 const streak=[...run.months].reverse().find(m=>!m.streak[id])
 const clicked=where==='first'?1:where==='last'?run.month:where==='streak'?(streak?.month||0)+1:Number(slider.value)+Number(where)
 slider.value=String(clicked)
 dialog.querySelector('#review-frame').innerHTML=reviewFrame(s,id,Number(slider.value))
}
