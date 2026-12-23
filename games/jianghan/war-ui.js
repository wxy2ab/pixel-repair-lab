import { D, level, tr, cityName, factionName, personName, army, regular, around, edge, hostile, esc } from './core.js'
import {locality,unitTitle,specialty} from './locality.js'
import { willing } from './politics.js'
import { btn, panel, stat, num, portrait } from './ui.js'
import { unitStats, regularKinds, batchSum, countTroops, estimate } from './war-tables.js'
import {
  homePower, intelligence, batchLimit, reserveLimit, slots, available, draftLimit,
  fee, canTrain, nextSlot,
} from './war-camp.js'
import { unitName, unitList, label, battleLog, doctrine, skillReport } from './war-text.js'
import { selectTroops } from './war-ai.js'

function pick(title,key,choices,current) {
  const entries = choices.map(([value,text])=>
    `<option value="${value}"${value===current?' selected':''}>${esc(text)}</option>`)
  return `<label class="war-control"><span>${title}</span><select data-change="war:${key}">${entries.join('')}</select></label>`
}
function choose(title,key,n,max,step=1) {
  return `<label class="war-count"><span>${title}</span><input type="number" min="0" max="${max}" step="${step}" inputmode="numeric" value="${n}" data-change="war:amount:${key}"><small>/ ${max}</small></label>`
}
const hint = text=>'<div class="muted war-hint">'+text+'</div>'
const block = body=>'<div class="stack">'+body+'</div>'
const row = body=>'<div class="row">'+body+'</div>'
const submit = (label,key,disabled,style='primary') => disabled
  ? `<button disabled>${label}</button>` : btn(label,'war:'+key,style)
const place = (s,c) => c.owner.startsWith('N') ? cityName(s,c.id)+' · '+tr(s,'独立城','Independent') :
  cityName(s,c.id)+' · '+factionName(s,c.owner)

function reset(s,c,v) {
  if (v.city===c.id && v.month===s.month && v.fid===s.player) return
  const ours = c.owner === s.player
  const nearby = around(s,c.id)
  Object.assign(v,{city:c.id,month:s.month,fid:s.player,kind:'spear',proposal:'',retireKind:'reserve',
    recruit:Math.min(40,draftLimit(c)),train:Math.min(40,Math.floor(c.reserve/10)*10),retire:Math.min(10,c.reserve),
    from:ours ? c.id : nearby.find(d=>d.owner===s.player)?.id,to:ours ? nearby[0]?.id : c.id,
    units:null,mission:'assault',lead:true,declare:false,first:''})
}
function muster(s,c,v) {
  const t = (a,b)=>tr(s,a,b)
  const money = s.factions[s.player].cash
  const n = army(c)
  const header = panel(t('军籍 · ','Garrison · ')+cityName(s,c.id),block(
    row((c.general?portrait(c.general):'') + '<b>'+ (c.general ? personName(s,c.general) : label(s,'captain'))+'</b>'
      + btn(t('调将','Officers'),'tab:people')+btn(t('出兵','Dispatch'),'tab:march','primary')) +
    `<div class="war-band">${stat(t('实兵','Regulars'),regular(c))}${stat(label(s,'reserve'),c.reserve+'/'+reserveLimit(c))}
      ${stat(t('新征','Drafted'),c.recruits)}${stat(t('在训','Training'),batchSum(c.training))}
      ${stat(t('伤兵','Wounded'),batchSum(c.wounded))}${stat(t('守城军力','Defense'),num(homePower(c)))}</div>`+
    unitList(s,c.troops)+doctrine(s,c)+
    hint(t('军户每月各领一粮一饷，现需各 '+n+'。预备守城时出列为乡勇。','Each soldier costs 1 grain and 1 coin per month. Current cost '+n+' each. Reserves defend as militia.'))+
    (c.wounded.length ? hint(c.wounded.map(w=>t('第 '+w.due+' 月回预备 '+w.n,'Month '+w.due+' · '+w.n+' return to reserve')).join(' / ')):'')+
    (c.penalty ? '<strong class="bad">'+t('上月欠给，停征一月，士气 −','Supply shortage. No drafts. Morale −')+c.penalty+'</strong>':'')))
  const rMax = draftLimit(c), retMax = available(c,v.retireKind)
  const recruit = panel(t('征召与复员','Recruitment'),block(
    choose(t('民转兵','Draft'), 'recruit', v.recruit,rMax) +
    submit(t('征召 ','Recruit ')+v.recruit+' · '+2*v.recruit+t(' 文',' coins'),'recruit',!Number.isInteger(v.recruit) || v.recruit<1 || v.recruit>rMax || money<2*v.recruit)+
    hint(t('优先征闲役，再征工、商、农。下月转入预备，至少留下 200 民户。','Draw labor, artisans, merchants, then farmers. New troops join the reserve next month. Keep 200 civilian homes.'))+
    pick(t('复员兵种','Demobilize'),'retireKind',['reserve',...regularKinds].map(k=>[k,k==='reserve'?label(s,k):unitName(s,k)]),v.retireKind)+
    choose(t('兵转役','Return'), 'retire',v.retire,retMax)+
    submit(t('复员为闲役 ','Return to labor ')+v.retire,'retire',!Number.isInteger(v.retire) || v.retire<1 || v.retire>retMax,'')
  ))
  const k = v.kind, u = unitStats[k]
  const max = Math.floor(Math.min(batchLimit(c),c.reserve)/10)*10
  const free = nextSlot(c)
  const season = !c.proposal && (s.month-1)%3===0 && level(c,'recruit')>0
  const proposals = [['',t('常规','Standard')]]
  if (season && !free) proposals.push(['extra',t('增设营房 · 加一槽 60 文','Extra slot · 60')])
  if (season && free && fee(c,k,10).months>1) proposals.push(['rush',t('紧急整训 · 新训减一月 100 文','Rush new classes · 100')])
  if (!proposals.some(([p])=>p===v.proposal)) v.proposal = ''
  const cost = fee(c,k,v.train,v.proposal)
  const costList = [['cash',t('文','coins')],['wood',t('木','wood')],['iron',t('铁','iron')],['horse',t('马','horses')]]
  const short = id=>cost[id]>(id==='cash'?money:c[id])
  const costText = costList.filter(([id])=>cost[id]).map(([id,name])=>
    `<span class="${short(id)?'bad':'gold'}">${cost[id]} ${name}</span>`).join(' · ')
  const building = k=>' '+(k==='navy'?t('军港','Naval port'):D.buildings.find(x=>x.id===unitStats[k].facility)[s.lang])+' '+unitStats[k].level
  const regiment = key=>specialty(c,key)?unitTitle(s,c):unitName(s,key)
  const train = panel(t('编训','Training')+' · '+c.training.length+'/'+(slots(c)+c.training.filter(a=>a.slot>100).length),block(
    c.training.map(b=>stat(regiment(b.kind)+' ×'+b.n,canTrain(c,b.kind)?t('还需 '+b.remaining+' 月',b.remaining+' mo left'):t('已暂停，修复','Repair')+building(b.kind))).join('')+
    pick(t('训练兵种','Unit type'),'kind',regularKinds.map(key=>[key,regiment(key)+(specialty(c,key)?' · '+unitName(s,key)+' −'+locality(c).tuition+'%':'')+(canTrain(c,key)?'':' · '+building(key))]),k)+
    hint(t('攻 '+u.attack+'　甲 '+u.armor+'　移动 '+u.move+'　射程 '+u.range_min+'–'+u.range_max+'　破门 '+u.breach,
      'Attack '+u.attack+' · Armor '+u.armor+' · Move '+u.move+' · Range '+u.range_min+'–'+u.range_max+' · Breach '+u.breach))+
    (proposals.length>1 ? pick(t('季首提案','Quarterly proposal'),'proposal',proposals,v.proposal):'')+
    choose(label(s,'reserve'),'train',v.train,max,10)+
    row(costText+' · '+cost.months+t(' 月',' mo'))+
    submit(t('编训 ','Train ')+regiment(k)+' ×'+v.train,'train',!canTrain(c,k) || v.train<10 || v.train%10 || v.train>max || costList.some(([id])=>short(id)) || !(free || v.proposal))+
    hint(!canTrain(c,k)?(specialty(c,k)&&u.facility!=='barracks'?t('可升级至二级兵营，或另建','Upgrade barracks to level 2 or build')+building(k):t('尚需','Still requires')+building(k)):!free && !v.proposal?t('常设槽已满，升级募兵所可加槽。','No open slots. Upgrade the recruitment hall.'):t('每批 10 人起。编训中不能守城，先留足守军。','Train in tens. Trainees cannot defend.'))
  ))
  return header+'<div class="grid2">'+train+recruit+'</div>'
}

function report(s,d) {
  const t = (a,b)=>tr(s,a,b), info = intelligence(s,d)
  return block(
    row(place(s,d)+' · '+label(s,'gate')+' '+d.wall)+
    stat(t('守备人数','Garrison'),info.label)+stat(info.month ? t('侦得军力','Scouted power') : t('估计军力','Estimated power'),num(info.estimate))+
    (info.month ? unitList(s,info.troops)+' · '+label(s,'reserve')+' '+info.reserve+
      hint(t('第 '+info.month+' 月军报','Month '+info.month+' report')+' · '+(info.general?personName(s,info.general):label(s,'captain'))+
      (info.observed ? t(' · 战后守军',' · After battle') : ' · '+label(s,info.order))+(info.n?' '+info.n+' → '+cityName(s,info.to):'')+
      (info.grain!==undefined?t(' · 粮 ',' · Grain ')+info.grain+' '+info.training.map(a=>unitName(s,a.kind)+' M'+a.due).join(' '):'')) :
      hint(t('按上月兵力区间估计。侦察在军队出发后揭示城内军情。','Based on the last troop band. Scouts reveal the garrison after troops depart.'))))
}

function expedition(s,current,v) {
  const t = (a,b)=>tr(s,a,b)
  const ours = current.owner===s.player, c=s.cities[v.from], d=s.cities[v.to]
  if (!c || !d) return panel(t('军情','Intelligence'),hint(t('没有与此城相邻的直辖城。','No adjacent controlled city.'))+btn(t('交涉','Diplomacy'),'tab:diplomacy'))
  const ally = d.owner===s.player, road = edge(c.id,d.id), closed = s.blocked.includes(road.edge)
  const enemy = hostile(s,s.player,d.owner), needWar=!ally&&!enemy
  const key = c.id+'-'+d.id
  if (v.route!==key || !v.units) {
    v.route=key
    v.units=selectTroops(c,d,Math.max(0,Math.min(300,regular(c)-60)),ally)
    v.declare=false
  }
  const route = pick(ours ? t('目的地','Destination'):t('起兵城','From'),ours?'to':'from',
    around(s,current.id).filter(a=>ours || a.owner===s.player).map(a=>[a.id,place(s,a)]),ours?v.to:v.from)
  const field = road.mode==='water'?'river':road.node==='pass'?'ridge':'plain'
  const scout = !ally && !closed ? (c.scout ? stat(t('已派斥候','Scouting'),cityName(s,c.scout)) :
    btn(t('侦察 ','Scout ')+cityName(s,d.id)+t(' · 20 文',' · 20 coins'),'war:scout')):''
  const intel = panel(t('军情与路线','Route & intelligence'),block(route+
    row((closed?'<b class="bad">'+t('封路','Closed')+'</b>':'')+cityName(s,c.id)+' → '+cityName(s,d.id)+' · '+label(s,field))+
    (ally?stat(t('友军驻兵','Friendly regulars'),regular(d)):report(s,d)+scout)+
    doctrine(s,d,t('当地 · ','Local · '))+
    hint(t('调防入城后改用当地战法。敌军特长仅在相应兵种参战时生效。','Transfers adopt local tactics on arrival. A specialty only applies if the matching unit fights.'))))
  const m=c.march
  if (m) return intel+panel(t('已拟军令','Order ready'),block(label(s,m.type)+' → '+cityName(s,m.to)+' · '+m.n+
    hint(unitList(s,m.units)) + hint(t('撤销此单后可重新下令。','Undo this order to issue another.'))))
  const n=countTroops(v.units), type=ally?'transfer':v.mission
  const numbers = regularKinds.filter(k=>c.troops[k]>0).map(k=>choose(unitName(s,k),'unit:'+k,v.units[k],c.troops[k])).join('')
  const invalid = regularKinds.some(k=>v.units[k]<0 || v.units[k]>c.troops[k] || !Number.isInteger(v.units[k]))
  const breach = regularKinds.some(k=>v.units[k] && unitStats[k].breach)
  const general = c.general && !s.people[c.general]?.busy
  const broken = needWar && ['commerce','passage','alliance','endorse'].some(k=>willing(s,s.player,d.owner,k))
  const power = estimate(v.units,type==='assault')+(type==='blockade' && field==='river'?v.units.navy*6-v.units.horse*5-v.units.engine*3:0)
  const armyPanel = panel(cityName(s,c.id)+' · '+t('调兵','Dispatch'),block(
    (ally?label(s,'transfer'):row(['assault','blockade'].map(k=>btn(label(s,k),'war:mission:'+k,k===v.mission?'active':'')).join('')))+
    hint(ally?t('调防后改在目的地领取粮饷。','The destination will supply transferred troops.'):type==='blockade'?
      t('截断此边运输和据点产出，获胜也不进城。','Stop transit and outpost income on this road for one month.'):t('相向而行先打边战，再攻城。攻方须在十轮内取胜。','Meet opposing forces on the road, then win the siege within ten rounds.'))+
    row(btn(t('留 60 人','Keep 60'),'war:fill:60')+btn(t('尽出','Fill ranks'),'war:fill:0')+btn(t('清空','Clear'),'war:clear'))+
    (numbers || hint(t('无实兵可派','No trained troops')))+
    (v.units[locality(c).unit]?doctrine(s,c,t('随军 · ','Fielded · ')):'')+
    (general?pick(t('领军','Commander'),'lead',[['yes',personName(s,c.general)],['no',label(s,'captain')]],v.lead?'yes':'no'):stat(t('领军','Commander'),label(s,'captain')))+
    (ally?'':pick(t('托管首轮','Auto first order'),'first',[['',t('临阵决定','Adaptive')],...['wait','charge','volley','form','rally'].map(k=>[k,label(s,k)])],v.first))+
    stat(t('实兵出征 / 留守','March / stay'),n+' / '+(regular(c)-n))+stat(t('出征军力','Attack power'),power)+
    stat(t('出兵后守城军力','Remaining defense'),homePower(c)-estimate(v.units))+
    (type==='assault' && d.wall && !breach?'<b class="bad">'+t('所选部队无法破门，可增派枪兵或器械。','No breach capability. Add spearmen or engines.')+'</b>':'')+
    (type==='assault'?hint(t('败退优先回师。若起城失守且无邻城可退，军队缴械、主将被俘。','Defeated troops return home. If it falls and no retreat remains, troops disarm and the commander is captured.')):'')+
    stat(t('行粮 / 库存','Rations / stock'),n+' / '+c.grain)+
    (needWar ? hint(broken?t('将毁约宣战，信誉 −15，关系 −65。','Treaties will break. Reputation −15, affinity −65.'):
      t('须同时宣战，信誉 −3，关系 −40。','War declaration required. Reputation −3, affinity −40.'))+
      btn((v.declare?'✓ ':'')+t('同意附宣战','Include declaration'),'war:declare',v.declare?'danger active':'danger'):'')+
    (n>c.grain?'<b class="bad">'+t('行粮还差 ','Rations short by ')+(n-c.grain)+'</b>':'')+
    hint(ally?t('每城每月一令，可派 1–300 人。','One order per city per month, 1–300 troops.'):t('每城每月一令，可派 20–300 人。','One order per city per month, 20–300 troops.'))+
    submit((needWar && v.declare?t('宣战 · ','Declare war · '):'')+label(s,type)+' '+n+' → '+cityName(s,d.id),'march',closed || invalid || (needWar && !v.declare) || n>300 || n<(ally?1:20) || n>c.grain)))
  return '<div class="grid2">'+intel+armyPanel+'</div>'
}

export function view(s,cid,tab,local) {
  const c=s.cities[cid]
  reset(s,c,local)
  const content = tab==='army' && c.owner===s.player ? muster(s,c,local) : expedition(s,c,local)
  const history = tab==='army' && s.campaigns.length ? panel(tr(s,'战纪','Battle records'),
    [...s.campaigns].reverse().map(r=>`<details class="war-record"><summary>${r.id} · ${cityName(s,r.city)} · ${label(s,r.field)} · ${label(s,r.winner===s.player?'winner':'loser')}</summary>${skillReport(s,r.skills)}${battleLog(s,r.log,r.side,true)}</details>`).join('')):''
  return '<div class="stack war-panel">'+content+history+'</div>'
}

export function action(s,cid,tab,v,act,send,value) {
  const [,key,part,unit] = act.split(':')
  const c=s.cities[v.from], d=s.cities[v.to]
  if (key==='amount' && part==='unit') v.units[unit]=Number(value)
  else if (key==='fill') v.units=selectTroops(c,d,Math.min(300,regular(c)-Number(part)),d.owner===s.player)
  else if (key==='clear') v.units=selectTroops(c,d,0)
  else if (key==='lead') v.lead=value==='yes'
  else if (key==='declare') v.declare=!v.declare
  else if (key==='mission') v.mission=part
  else if (['from','to','kind','proposal','first','retireKind'].includes(key)) {
    v[key]=value
    if (key==='kind') v.proposal=''
    if (key==='retireKind') v.retire=Math.min(10,available(c,value))
  } else if (key==='amount' && ['recruit','retire','train'].includes(part)) v[part]=Number(value)
  else {
    const common={type:'war.'+key,city:c.id}
    if (key==='scout') send({...common,to:d.id})
    if (key==='march') send({...common,to:d.id,mission:d.owner===s.player?'transfer':v.mission,
      lead:v.lead && !!c.general && !s.people[c.general]?.busy,units:{...v.units},declare:v.declare,first:v.first})
    if (key==='recruit') send({...common,n:v.recruit})
    if (key==='retire' && send({...common,n:v.retire,kind:v.retireKind})) v.units=null
    if (key==='train' && send({...common,n:v.train,kind:v.kind,proposal:v.proposal})) v.proposal=''
  }
}
