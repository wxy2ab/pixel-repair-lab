import {tr,esc,personName,cityName,cities} from './core.js'
import {holders,stats} from './politics-shared.js'
import {landmark,cityType} from './locality.js'
import {btn,portrait,relicArt,panel,num} from './ui.js'
import {labels,relics,encounters,routes,missions,supplies} from './adventure-content.js'
import {travelCheck,decisionCheck,gearCheck,gearPreview,usageCheck,deliveryCheck,currentCard,relicStatus,dateText} from './adventure-rules.js'
export {init,open,order,end,pending,reconcile,validate} from './adventure-rules.js'

const call=(name,cmd,style='')=>btn(name,'adventure:'+cmd,style)
const option=(name,k,active)=>'<option value="'+esc(k)+'"'+(active?' selected':'')+'>'+esc(name)+'</option>'
const select=(label,k,html)=>'<label class="adv-select"><span>'+label+'</span><select data-change="adventure:set:'+k+'">'+html+'</select></label>'
const note=message=>'<small>'+message+'</small>'
const h=message=>'<b class="gold">'+message+'</b>'
const stack=html=>'<div class="stack">'+html+'</div>'
const row=html=>'<div class="row">'+html+'</div>'
const word=(s,k)=>tr(s,...labels[k])
const title=(s,v)=>tr(s,v.zh,v.en)
const err=message=>'<small class="bad">'+esc(message)+'</small>'
const assigned=(s,c)=>Object.values(s.people).filter(p=>p.city===c.id&&p.owner===s.player&&holders(p)).sort((a,b)=>Number(a.busy)-Number(b.busy))
const staff=(s,c)=>Object.values(s.people).filter(p=>p.owner===s.player&&holders(p)).sort((a,b)=>Number(b.city===c.id)-Number(a.city===c.id)||Number(a.busy)-Number(b.busy))
const showPerson=(s,p)=>personName(s,p.id)+' · '+cityName(s,p.city)+(p.busy?tr(s,' · 已派差',' · Assigned'):'')
const officerPicker=(s,tag,group,p)=>select(tr(s,'人选','Officer'),tag,group.map(v=>option(showPerson(s,v),v.id,v===p)).join(''))
const translateRoute=(s,r)=>tr(s,...routes[r])
const routeFor={justice:'court',patrol:'bandit',find:'inn',collect:'ruins'}
const links={works:'build',study:'tech',guard:'army',pact:'diplomacy',market:'trade',battle:'march',goodwill:'city'}
function format(s,values,positive=true){
  return Object.entries(values).map(([k,v])=>word(s,k)+' '+(positive&&v>0?'+':'')+v+(k.endsWith('Pct')?'%':'')).join(' · ')
}
function rider(s,p){
  if(!p)return ''
  const role={general:['驻将','General'],governor:['太守','Governor'],idle:['待命','Idle'],free:['在野','Free'],field:['出征','Field officer']}
  const data=Object.fromEntries(stats.map(k=>[k,p[k]]))
  return '<div class="adv-rider">'+portrait(p.id,56)+'<div>'+h(personName(s,p.id))+' · '+(role[p.role]?tr(s,...role[p.role]):cityName(s,p.city))+note(format(s,data,false))+'</div></div>'
}
function chronicles(s){
  const a=s.adventure
  if(!a.records.length)return ''
  return '<details class="adv-log"><summary>'+tr(s,'探访与委托纪事','Adventure log')+' · '+a.records.length+'</summary>'+
    a.records.map(v=>'<div class="route">'+h(dateText(s,v.month))+'　'+(v.city?cityName(s,v.city)+' · ':'')+esc(title(s,v))+'</div>').join('')+'</details>'
}
function bonusLabel(s,r){
  return format(s,r.bonus)
}
function resultLabel(s,choice){
  const t=(...args)=>tr(s,...args)
  const details=[format(s,choice.delta)]
  if(choice.recruit)details.push(t('下月入仕 · 忠诚 70','Enters next month · Loyalty 70'))
  if(choice.relic!==undefined){
    const r=relics[choice.relic]
    details.push(title(s,r)+(s.adventure.inventory[r.id]&&r.slot!=='book'?t('（副本换 90 文）',' (duplicate worth 90)'):''))
  }
  return details.filter(Boolean).join(' · ')
}
function journal(s,c,local){
  const a=s.adventure,t=(...args)=>tr(s,...args)
  if(a.trip){
    const trip=a.trip,card=currentCard(trip),p=s.people[trip.person],candidate=s.people[trip.candidate],choice=card.choices[trip.choice]
    const intro='<div class="adv-story">'+note(dateText(s,trip.month)+' · '+cityName(s,trip.city)+' · '+landmark(s,s.cities[trip.city])+' · '+translateRoute(s,trip.route))+
      '<h3>'+title(s,card)+'</h3><p>'+t(card.story,card.translation)+'</p>'+rider(s,p)+'</div>'
    const resolution=choice?panel(t('本月已访','Visit concluded'),stack(
      h(title(s,choice))+note(trip.route==='court'?t(choice.credit?'据实判案，百姓信服。':'错失了关键证据。',choice.credit?'The evidence bears out the verdict.':'The crucial evidence was missed.'):
      trip.route==='bandit'?t(choice.credit?'匪患消解，道路重通。':'匪患尚存，来日再议。',choice.credit?'The route is safe again.':'The road remains dangerous.'):'')+
      format(s,choice.delta)+(candidate&&choice.recruit?rider(s,candidate):'')+
      (choice.relic!==undefined?row(relicArt(choice.relic,44)+h(title(s,relics[choice.relic]))+
        (trip.duplicate?note(t('副本已折为 90 文','Duplicate exchanged for 90 coins')):note(bonusLabel(s,relics[choice.relic])))):'')+
      row(btn(t('查看府库','Open vault'),'tab:relics')+btn(t('查看委托','Commissions'),'tab:quests'))+
      note(t('下月可再次出访。本月尚可在政令中撤回。','Travel again next month. You can still undo this visit in Orders.')))):''
    const choices=choice?'':stack(card.choices.map((v,i)=>{
      const problem=decisionCheck(s,trip,v)
      const reward=trip.route==='court'?t('据案情裁断，判错会损失民心或治安。','Weigh the evidence. Mistakes cost approval or order.'):resultLabel(s,v)
      return '<div class="adv-choice">'+(v.relic===undefined?'':relicArt(v.relic,42))+'<div>'+
        (v.need?note(t('需 ','Needs ')+format(s,v.need,false)):'')+h(title(s,v))+note(reward)+
        (trip.route==='court'?note(format(s,Object.fromEntries(Object.entries(v.delta).filter(([k,n])=>n<0&&['wood','stone','cash','goods'].includes(k))))):'')+
        (problem?err(problem):'')+'</div>'+
        (problem?'':call(t('按此办理','Choose'),'decide:'+i,'primary'))+'</div>'
    }).join('')+note(t('若未选择就结束本月，随员自行返城，盘缠不退。','If the month ends before you choose, the party returns without a refund.')))
    return stack(intro+(candidate&&!choice?panel(t('遇见的人才','Traveler'),rider(s,candidate)):'')+resolution+choices)
  }
  const group=assigned(s,c),p=group.find(x=>x.id===local.guide)||group[0]
  const error=travelCheck(s,c,p)
  const head=(p?officerPicker(s,'guide',group,p)+rider(s,p):btn(t('调任官员','Appoint an officer'),'tab:people'))+
    note(t('每月全境限一次。花 50 文和 20 粮。出访者本月不能再调任、出使或领兵。','One trip per realm each month costs 50 coins and 20 grain. The officer cannot transfer, negotiate or lead a march this month.'))+
    (error?err(error):'')
  const cards=Object.entries(routes).map(([k,text],i)=>{
    const task=a.active.find(q=>q.n<missions[q.key].goal&&(routeFor[q.key]===k||(q.key==='journeys'&&!q.routes.includes(k))))
    return '<div class="adv-route adv-place-'+k+'"><span class="adv-stamp" aria-hidden="true">'+t(['案','剿','访','寻'][i],['I','II','III','IV'][i])+'</span><div>'+
      h(t(...text))+'<p>'+t(text[2],text[3])+'</p>'+(task?note(t('委托 · ','Task · ')+title(s,missions[task.key])):'')+'</div>'+
      (error?'<button disabled>'+t('出访','Visit')+'</button>':call(t('出访','Visit'),'go:'+k+':'+p.id))+'</div>'
  }).join('')
  return stack(panel(t('谁去探访','Select an envoy'),head)+'<div class="adv-two">'+cards+'</div>'+
    note(t('朝廷派发的委托需先接下，探访才计进度。','Accept an expedition commission before visiting for it to count.'))+
    row(btn(t('先看委托','View commissions'),'tab:quests')+btn(t('调配宝物','Manage gear'),'tab:relics')))
}

function itemDetail(s,c,r,local){
  const t=(...v)=>tr(s,...v), a=s.adventure
  const summary='<div class="adv-rider">'+relicArt(r.id,66)+'<div>'+h(title(s,r))+' · '+word(s,r.slot)+note(bonusLabel(s,r))+'</div></div>'
  if(!a.inventory[r.id]){
    const sources=[]
    for(const [k,v] of Object.entries(encounters))if(v.some(x=>x.choices.some(y=>y.relic===r.id)))sources.push(translateRoute(s,k))
    for(const m of Object.values(missions))if(m.reward===r.id)sources.push(title(s,m))
    return stack(summary+note(t('尚未持有，可从以下去处或委托获得','Not held. Sources include these routes and commissions'))+sources.join(' · '))
  }
  if(r.slot==='book'){
    const group=cities(s,s.player),dest=group.find(x=>x.id===local.destination)||c
    const problem=usageCheck(s,r,dest)
    return stack(summary+select(t('推行地点','Adopt in'),'destination',group.map(x=>option(cityName(s,x.id),x.id,x===dest)).join(''))+
      note(landmark(s,dest)+' · '+cityType(s,dest))+
      note(t('用掉一份，该城当月起永久受益。每种限一次，城池易主后仍保留。','Consumes one copy and permanently improves the city from this month. Once per charter per city, even after conquest.'))+
      (problem?err(problem):call(t('消耗一份 · ','Use one · ')+cityName(s,dest.id),'use:'+r.id+':'+dest.id,'primary')))
  }
  const owner=relicStatus(s,r.id), group=staff(s,c)
  const target=group.find(p=>p.id===local.wearer)||group.find(p=>p!==owner&&!p.busy)||group[0]
  const selectOfficer=group.length?officerPicker(s,'wearer',group,target):note(t('暂无可用官员。','No available officers.'))
  const problem=gearCheck(s,r,target)
  const remove=owner&&!gearCheck(s,r,null)?call(t('卸下','Remove'),'equip:'+r.id+':'):''
  const old=target&&relics.find(x=>a.gear[x.id]===target.id&&x.slot===r.slot&&x.id!==r.id)
  const occupied=owner?t('持有者 · ','Worn by ')+personName(s,owner.id):t('现存府库','In the vault')
  const preview=target?gearPreview(s,target,r):{}
  const changes=target?stats.filter(k=>preview[k]!==target[k]).map(k=>word(s,k)+' '+target[k]+' → '+preview[k]).join(' · '):''
  return stack(summary+row(occupied+remove)+selectOfficer+rider(s,target)+
    (old?note(t('将替换 ','Replaces ')+title(s,old)):'')+
    (!problem&&target?h(changes||t('已达上限，属性不变。','Already at the cap. No stat change.')):'')+
    (problem?err(problem):target?call(t(owner?'转交给 ':'装备给 ',owner?'Transfer to ':'Equip on ')+personName(s,target.id),'equip:'+r.id+':'+target.id,'primary'):'')+
    note(t('各栏限一件，属性最高 100。每件每月调配一次，离职或被俘时收归府库。太守已核定的月初税率不追溯。','One item per slot. Stats cap at 100. Move each item once per month. Gear returns on capture or departure. Governor tax effects begin next month.')))
}

function treasury(s,c,local){
  const a=s.adventure,t=(...v)=>tr(s,...v), r=relics[local.item]||relics.find(x=>a.inventory[x.id])||relics[0]
  const owned=a.inventory.filter(Boolean).length
  const shelves=relics.map(v=>{
    const n=a.inventory[v.id],id=a.gear[v.id]
    return call(relicArt(v.id,48)+'<span>'+title(s,v)+note(id?personName(s,id):n?'× '+n:t('未持有','Missing'))+'</span>','item:'+v.id,
      'adv-relic'+(r===v?' active':'')+(n?'':' empty'))
  }).join('')
  const active=cities(s,s.player).filter(x=>Object.values(x.blessings).some(Boolean))
  const bonuses=active.map(x=>'<div class="route row">'+h(cityName(s,x.id))+format(s,Object.fromEntries(Object.entries(x.blessings).filter(([,n])=>n)))+'</div>').join('')
  return stack('<div class="adv-vault">'+panel(t('府库 · ','Vault · ')+owned+' / 16','<div class="adv-shelves">'+shelves+'</div>')+
    panel(t('宝物详情','Relic details'),itemDetail(s,c,r,local))+'</div>'+
    panel(t('已推行的城策','Adopted charters'),bonuses||note(t('府库末排为消耗型城策。可在遗址与委托中获得。','The four bottom items permanently improve a city. Find them in ruins and commissions.')))+
    note(t('武备、信物和行装各限一件。同名装备再获时折为 90 文。','Each officer has three slots. Duplicate equipment converts to 90 coins.')))
}
function commission(s,c,q,active){
  const t=(...v)=>tr(s,...v), def=missions[q.key], r=relics[def.reward]
  const duplicate=r.slot!=='book'&&s.adventure.inventory[r.id]>0
  const reward='<div class="adv-rider">'+relicArt(r.id,43)+'<div>'+h(title(s,r))+note(duplicate?t('已持有同名装备，折为 90 文','Already owned. Pays 90 coins instead.'):bonusLabel(s,r))+'</div></div>'
  const cap=s.adventure.active.length>=3
  const value=active?Math.min(q.n,def.goal):0
  const requiresLocation=!!supplies[q.key]||['guard','goodwill'].includes(q.key)
  const scope=cityName(s,q.city)+(requiresLocation?t(' · 本城',' · Local'):t(' · 全境均可',' · Realm-wide'))
  const context=active?t('限期至 ','Due by ')+dateText(s,q.due)+t(' 末',''):t('须在 ','Reply by ')+dateText(s,q.until)+t(' 末前答复','')+' · '+def.months+t(' 个月办妥',' months to finish')
  const meter=active?'<div class="adv-meter"><progress max="'+def.goal+'" value="'+value+'"></progress>'+num(value)+' / '+num(def.goal)+'</div>':''
  const penalty=t('失约 ','Failure ')+format(s,def.penalty)
  let actions
  if(!active)actions=row((cap?note(t('已满三项','Three already active')):call(t('承接','Accept'),'quest:'+q.key+':yes:'+q.until,'primary'))+
      call(t('婉拒','Decline'),'quest:'+q.key+':no:'+q.until))
  else if(q.n>=def.goal)actions=h(t('待月末验收','Awaiting review'))
  else if(supplies[q.key]){
    const problem=deliveryCheck(s,q)
    actions=problem?err(problem)+btn(t('筹措物资','Source supplies'),c.id===q.city?'tab:trade':'home:'+q.city):
      call(t('从','Deliver from ')+cityName(s,q.city)+t('交付',''),'deliver:'+q.key+':'+q.start,'primary')
  }else if(requiresLocation&&c.id!==q.city)actions=btn(t('前往','Go to ')+cityName(s,q.city),'home:'+q.city)
  else if(links[q.key])actions=btn(t('前往办理','Manage'),'tab:'+links[q.key])
  else actions=btn(t('前往探访','Explore'),'tab:explore')
  return panel(title(s,def),stack(note(scope+' · '+context)+
    '<strong>'+t(def.objective,def.translation)+'</strong>'+meter+
    (q.routes?.length?note(q.routes.map(id=>translateRoute(s,id)).join(' · ')):'')+reward+
    '<small class="bad">'+penalty+'</small>'+actions))
}
function board(s,c){
  const t=(...v)=>tr(s,...v),a=s.adventure
  const section=(name,list,active)=>'<h3>'+name+' · '+list.length+'</h3>'+(list.length?'<div class="adv-two">'+list.map(q=>commission(s,c,q,active)).join('')+'</div>':
    note(active?t('暂无在办委托。','Nothing underway.'):t('下季初再来看看。','New offers at the start of next quarter.')))
  return stack('<div class="adv-story">'+h(t('已办妥 ','Fulfilled ')+a.won+'　'+t('失约 ','Failed ')+a.failed+'　'+t('婉拒 ','Declined ')+a.refused)+
    '<p>'+t('每季两封，最多承接三项。婉拒或未接均无损。承接当月计入期限，完成后于月末发奖，委托地失守则立即失约，只扣信誉。','Two offers each quarter. Accept up to three at once. Declining or ignoring is free. The first month counts. Rewards are issued at month end. Losing the host city costs reputation only.')+'</p></div>'+
    section(t('在办','Underway'),a.active,true)+section(t('待答复','New offers'),a.offers,false))
}

export function view(s,cid,tab,local={}){
  const c=s.cities[cid]
  if(!c||c.owner!==s.player)return panel(tr(s,'选一座直辖城','Choose your city'),btn(tr(s,'查看领地','Cities'),'tab:province'))
  if(!s.adventure)return ''
  const page=tab==='explore'?journal(s,c,local):tab==='relics'?treasury(s,c,local):board(s,c)
  return '<div class="adv-root stack">'+page+chronicles(s)+'</div>'
}

export function action(s,cid,tab,local,act,send,value){
  const [,kind,x,y,z]=act.split(':'),city=cid
  if(kind==='set'&&['guide','wearer','destination'].includes(x)){local[x]=value;return}
  if(kind==='item'){local.item=Number(x);return}
  if(kind==='go')return send({type:'adventure.go',city,person:y,route:x})
  if(kind==='decide'){
    const v=s.adventure.trip
    if(v)return send({type:'adventure.decide',city:v.city,choice:Number(x),route:v.route,index:v.index})
  }
  if(kind==='equip')return send({type:'adventure.equip',item:Number(x),person:y})
  if(kind==='use')return send({type:'adventure.use',item:Number(x),city:y})
  if(kind==='quest')return send({type:'adventure.quest',key:x,accept:y==='yes',until:Number(z)})
  if(kind==='deliver')return send({type:'adventure.deliver',key:x,start:Number(y)})
}
