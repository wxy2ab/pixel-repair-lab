import { D, cityName, tr } from './core.js'
import { btn, panel, stat } from './ui.js'
import { unitName } from './war-text.js'
import { canBurn, threats, crossingPreview, crossingDay, evacuate, autoCrossing } from './war-crossing.js'

const actions=[['待命','Wait'],['守西','West'],['守东','East'],['整补','Rest'],['袭西','Raid W'],['袭东','Raid E']]
const warnings={
  camp:['先选择要建的营地。','Choose a camp first.'],
  reserve:['仅守阵者可补兵，不可超过 6 或现有预备。','Reinforce defending units only, up to 6 and within reserve.'],
  empty:['该队无兵，补兵后才能防守。','Reinforce this unit to defend.'],
  rest:['每日一队整补，须有 2 粮且兵力未满。','Rest one depleted unit per day for 2 grain.'],
  raid:['每日一队可袭击明日敌军，己方至少有 2 兵。','One raid per day. Need two troops and a target tomorrow.'],
  fire:['火船只能在尚未误船的船期使用一次。','Only a sailing day before any missed boat allows fire.'],
}
const fresh=()=>({commands:[0,0],add:[0,0],camp:'',fire:false})
const planFor=e=>e.plan || fresh()
const mark=flag=>flag?'active':''
const boat=`<svg aria-hidden="true" viewBox="0 0 64 46"><path d="M3 33h58l-9 8H12zM31 2v29H9zM34 7v24h17z"/></svg>`

function timeline(s,c) {
  const side=(id,n)=>n?unitName(s,id)+' '+n:'—'
  return `<details class="war-log"><summary>${tr(s,'十二日敌情','12-day forecast')}</summary><ol>${D.crossing.map(r=>
    `<li class="${c.day===r.day?'gold':''}"><span>${r.day}</span>${side(r.west_type,r.west_force)}　/　${side(r.east_type,r.east_force)} ${r.boat?'◆':''}</li>`).join('')}</ol></details>`
}

export function crossingView(s,e) {
  const c=e.crossing, t=(a,b)=>tr(s,a,b), plan=planFor(e)
  const today=threats(c,plan.fire), tomorrow=threats(c,plan.fire,true)
  const result=crossingPreview(c,plan)
  const host=m=>!m?.n?'—':unitName(s,m.kind)+' '+m.n
  const route=cityName(s,e.from)+' → '+cityName(s,e.to)
  const headquarters=`<div class="wb-header"><h2>${t('孤城六渡','Six crossings')}</h2>
    <b>${t('第 '+c.day+' / 12 日','Day '+c.day+' / 12')}</b></div>
    <div class="wf-river">${Array.from({length:6},(_,i)=>
      `<span class="${i<c.boats?'wf-rescued':i<Math.floor((c.day-1)/2)?'wf-missed':''}">${boat}</span>`).join('')}</div>
    <div class="war-band">${stat(t('内垒','Gate'),c.gate+'/3')}${stat(t('撤船','Boats'),c.boats+'/6')}
      ${stat(t('余粮','Food'),c.grain)}${stat(t('预备','Reserve'),c.reserves+(plan.camp==='levy' && c.day===3?' +4':''))}</div>`
  if (c.result) {
    const message=c.result==='full'?t('六渡全安','All six rescued'):c.result==='safe'?t('五渡得保','Five rescued'):t('撤离终止','Evacuation ended')
    return `<div class="wb-arena stack">${headquarters}${panel(message,`<div class="stack">${route} · ${e.n*c.boats} ${t('户','households')}
      ${btn(t('确认撤民','Confirm outcome'),'battle:accept','primary')}</div>`)}</div>`
  }
  const troops=['spear','bow'].map((kind,i)=>{
    const defend=[1,2].includes(plan.commands[i])
    const options=actions.map(([a,b],j)=>btn(t(a,b),'battle:cmd:'+i+j,mark(plan.commands[i]===j))).join('')
    const add=defend ? `<div class="row">${t('增援','Reinforce')} ${btn('−','battle:minus:'+i)} ${plan.add[i]} ${btn('+','battle:plus:'+i)}</div>`:''
    const projected=result.force?' → '+result.force[i]:''
    return panel(unitName(s,kind)+' · '+c.force[i]+projected,`<div class="stack"><div class="wf-actions">${options}</div>${add}</div>`)
  }).join('')
  const foes=today.map((m,i)=>{
    const test=result.fronts?.[i]
    return `<div class="wf-lane">
      <b>${i?t('东渡','East ferry'):t('西门','West gate')}</b>
      <div>${host(m)}</div>
      <span class="${test?.held?'good':'bad'}">${test?t('守 ','Guard ')+test.power+(test.held?' ✓':' ×'):'—'}</span>
      <small>${t('明日 ','Tomorrow ')}${host(tomorrow[i])}</small></div>`
  }).join('')
  const camp=c.day===3 ? `<div class="row">
    ${btn(t('营房 · 整补增一预备','Barracks · +1 reserve per rest'),'battle:camp:hall',mark(plan.camp==='hall'))}
    ${btn(t('义勇营 · 立即得四预备','Volunteers · +4 now'),'battle:camp:levy',mark(plan.camp==='levy'))}</div>`:''
  const options=c.day===1?`<div class="row">${e.options.map(id=>btn(cityName(s,id),'battle:to:'+id,mark(e.to===id))).join('')}</div>`:''
  const help=t('西门失守扣一内垒。偶数日守住东渡才能发船。内垒归零或误两船终止。枪克骑、弓克枪各加二。整补用二粮恢复三兵。夜袭花一兵削弱明日一路三点。',
    'Losing west costs one gate point. Hold east on even days to sail. Lose two boats or the gate to end. Spears vs cavalry and bows vs spears add 2. Rest costs 2 food to recover 3. Raid spends 1 to cut tomorrow’s threat by 3.')
  const sail=c.day%2?t('今日无船','No ship today'):t('今日有船','Sailing today')
  const forecast=result.error?'<b class="bad">'+tr(s,...warnings[result.error])+'</b>':
    '<div class="'+(result.result==='lost'?'bad':'gold')+'">'+
    t('日末内垒 '+result.gate+' · 余粮 '+result.grain+' · 已渡 '+result.boats+' · 误船 '+result.missed,
      'Dusk · Gate '+result.gate+' · Food '+result.grain+' · Boats '+result.boats+' · Missed '+result.missed)+'</div>'
  const submit=!result.error?btn(t('执行今日军令','End day'),'battle:day','primary'):''
  const fire=canBurn(c)?btn(t('火船 · 误一船，退敌两日','Fire ship · lose 1 boat for 2 safe days'),'battle:fire',mark(plan.fire)):''
  const begin=c.day===1 ? `<div class="row">${btn(t('托管五渡','Auto · 5 boats'),'battle:auto')}
    ${btn(t('放弃撤离','Skip rescue'),'battle:skip','danger')}</div>`:''
  return `<div class="wb-arena stack">${headquarters}
    <div class="grid2"><div class="stack">
      ${panel(route,`<div class="stack">${t('每船 '+e.n+' 户，托管保五船，手动最多六船。',e.n+' homes per boat. Auto saves five boats, manual up to six.')}${options}
        <div class="wf-lanes">${foes}</div><b>${sail}</b>${camp}${fire}${begin}</div>`)}
      <div class="muted war-hint">${help}</div>${timeline(s,c)}</div>
      <div class="stack">${troops}${forecast}<div class="row">${submit}${c.day===1 || e.scripted?btn(t('按托管演示一日','Auto one day'),'battle:demo'):''}</div></div>
    </div></div>`
}

export function crossingAction(e,key,arg) {
  const c=e.crossing
  if (c.result) return e.accepted=key==='accept'
  const plan=e.plan ??= fresh()
  if (key==='to' && c.day===1 && e.options.includes(arg)) e.to=arg
  else if (key==='cmd') {
    const i=Number(arg[0])
    plan.commands[i]=Number(arg[1])
    if (![1,2].includes(plan.commands[i])) plan.add[i]=0
  } else if (key==='plus' || key==='minus') {
    plan.add[arg]=Math.max(0,Math.min(6-c.force[arg],plan.add[arg]+(key==='plus'?1:-1)))
  } else if (key==='fire' && canBurn(c)) plan.fire=!plan.fire
  else if (key==='camp' && c.day===3) plan.camp=arg
  else if (key==='skip' && c.day===1) c.result='lost'
  else if (key==='auto' && c.day===1) evacuate(c)
  else if (key==='demo' && (c.day===1 || e.scripted)) {
    crossingDay(c,autoCrossing(c))
    e.scripted=true
    delete e.plan
  } else if (key==='day' && crossingDay(c,plan)) {
    delete e.plan
    e.scripted=false
  } else return false
  return true
}
