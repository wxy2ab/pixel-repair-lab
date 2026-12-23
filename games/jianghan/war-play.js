import { tr, cityName, factionName, personName, esc } from './core.js'
import { panel, btn, portrait } from './ui.js'
import { unitStats } from './war-tables.js'
import { regimentOf, skillName, skillSummary } from './regiment.js'
import { unitName, label, battleLog, modifiers, doctrine, skillReport } from './war-text.js'
import {
  coordinate, activeUnit, tileAt, soldiers, remaining, commands, deploy, orderBattle,
  reachable, targets, act, autoOrder, autoAction, advanceBattle, losses, routeTo,
} from './war-battle.js'
import { crossingView, crossingAction } from './war-ferry.js'

const glyphs = {spear:'Sp',shield:'Sh',horse:'Cv',bow:'Ar',levy:'Mi',engine:'En',crossbow:'Xb',navy:'Ma'}
const tileLabels = {
  p:['平地','Flat'], f:['林地','Woods'], h:['高地','Hill'], x:['障碍','Obstacle'],
  w:['江面','Water'], s:['江岸','Bank'], b:['渡桥','Bridge'], g:['城门','Gate'],
}
const motifs = {
  f:'<path d="M14 35v7m19-9v8M5 34l6-10H8l7-13 7 13h-3l6 10zM21 33l8-14h-4l8-15 8 15h-4l8 14z"/>',
  h:'<path d="M3 39l15-22 5 8 9-19 15 33M17 39l6-14m4-8 6 3 3-5M12 27l5 3 3-4"/>',
  x:'<path d="M2 42l9-18 8-1L27 6l11 10 10 26zM13 41l7-17L27 8l-1 23 6-7 6 18"/>',
  wall:'<path d="M3 1h44v48H3zM3 13h44M3 26h44M3 39h44M25 1v12m0 13v13m-12-26v13m24-13v13M13 39v10m24-10v10"/>',
  g:'<path d="M1 15l8 1 15-9 15 9 10-1-5 6H6zM8 22v19h9V31q8-10 16 0v10h9V22z"/>',
  b:'<path d="M4 13h42M4 36h42M8 11v27m9-27v27m9-27v27m9-27v27m8-27v27"/>',
  w:'<path d="M-3 19q7-6 14 0t14 0 14 0 14 0M6 28q7-6 14 0t14 0M15 37q7-6 14 0t14 0" fill="none"/>',
  s:'<path d="M6 29q7-6 14 0t14 0M15 36q7-6 14 0t14 0" fill="none"/>',
}
const orderHelp = {
  wait:['无消耗','Free'],charge:['移动 +1，近战 +20%','Move +1, melee +20%'],
  volley:['对军远攻 +20%，原地对军射程 +1','Ranged vs troops +20%, range vs troops +1 if still'],
  form:['原地驻守，减伤 20%','No moves, damage taken −20%'],
  rally:['士气 +15','Morale +15'],retreat:['立刻认负','Concede immediately'],
}

function roster(s,e,i) {
  const b=e.board, side=b.sides[i], army=i ? e.task.right : e.task.left
  const gen=army.general
  const result=b.step==='done' ? losses(b,i) : null
  const tag=label(s,e.human===i?'ally':'enemy')
  const t=(zh,en)=>tr(s,zh,en)
  return `<div class="wb-roster wb-team-${i}">
    ${gen?portrait(gen,42):''}<div><b>${tag} · ${factionName(s,army.owner)}</b>
    <div>${gen ? personName(s,gen):label(s,'captain')}　${remaining(b,i)}/${side.initial}</div>
    <div>${t('士气 ','Morale ')}${side.morale} · ${t('令 ','Orders ')}${side.tokens} ${b.step==='move'?label(s,side.order):''}</div>
    <div class="wb-meter"><i style="width:${side.morale}%"></i></div>
    ${result?'<small>'+t('阵亡 '+result.dead+' · 伤 '+result.wounded+' · 两月归队',result.dead+' dead · '+result.wounded+' wounded for 2 mo')+'</small>':''}</div></div>`
}

function tiles(s,e) {
  const b=e.board, u=activeUnit(b), dest=e.dest ?? u?.at
  const moves=u?reachable(b):[], hits=u?targets(b,u,dest):[]
  const trail=u ? routeTo(b,u,dest) : []
  return Array.from({length:45},(_,p)=>{
    const v=b.units.find(v=>v.at===p && v.hp)
    const tile=tileAt(b,p), motif=motifs[tile==='x' && b.field==='siege'?'wall':tile]
    const hit=hits.find(h=>h.to===p), pos=moves.find(m=>m.at===p)
    const cls=['wb-tile','wb-ground-'+tile]
    if (pos) cls.push('wb-reachable')
    if (hit) cls.push('wb-hit')
    if (v?.id && v.id===u?.id) cls.push('wb-active')
    if (dest===p || (v && v.id===e.swap) || (hit && hit.target===e.target)) cls.push('wb-selected')
    if (v && v.side===e.human && b.step==='deploy') cls.push('wb-deploy')
    const local=v&&regimentOf(b,v)
    const name=coordinate(p)+' · '+tr(s,...tileLabels[tile])+(v?' · '+unitName(s,v.kind)+' '+soldiers(v):'')+
      (local?' · '+tr(s,local.guard,local.guardEn)+' · '+skillName(s,local.city):'')+(hit?' −'+hit.damage:'')
    let content=motif ? `<svg aria-hidden="true" viewBox="0 0 50 50">${motif}</svg>`:''
    if (v) {
      const glyph=tr(s,unitName(s,v.kind)[0],glyphs[v.kind])
      content+=`<span class="wb-piece wb-team-${v.side}${v.blocked?' wb-guard':''}${local?' wb-local':''}"><b>${glyph}</b><small>${soldiers(v)}</small></span>`
    } else if (tile==='g') {
      content+='<b class="wb-gate">'+b.gate+'</b>'
    } else if (pos) {
      const marker=dest===p ? '◆' : trail.includes(p) ? '•' : targets(b,u,p).length ? '✦' : '·'
      content+='<span class="wb-dot">'+marker+'</span>'
    }
    else if (p%9===0 || p<9) content+='<small class="wb-coord">'+coordinate(p)+'</small>'
    return `<button type="button" class="${cls.join(' ')}" aria-label="${esc(name)}" title="${esc(name)}" data-act="battle:cell:${p}">${content}</button>`
  }).join('')
}

function rangeText(s,b,u,at=u.at) {
  const {range_min:min,range_max:max,breach}=unitStats[u.kind]
  const extra=b.step==='move'&&b.sides[u.side].order==='volley'&&at===u.at&&max>1
  const range=min+'–'+(max+Number(extra))
  if (u.side===0 && b.gate>0 && breach) {
    return tr(s,'对军射程 ','Troop range ')+range+tr(s,' · 破门 ',' · Gate ')+min+'–'+max
  }
  return tr(s,'射程 ','Range ')+range
}

function decisions(s,e) {
  const b=e.board, me=b.sides[e.human]
  const t=(zh,en)=>tr(s,zh,en)
  const row=html=>'<div class="row">'+html+'</div>'
  if (b.step==='done') {
    const report=skillReport(s,skillSummary(b,e.task))
    return panel(label(s,b.winner===e.human?'winner':'loser')+' · '+label(s,b.reason),
      '<div class="stack">'+btn(t('确认战果','Confirm outcome'),'battle:accept','primary')+report+'</div>')
  }
  const fullAuto = btn(t('托管余战','Auto-finish'),'battle:auto')
  const retreat = e.confirmRetreat ?
    btn(t('确认认负','Concede'),'battle:retreat','danger')+btn(t('再战','Stay'),'battle:stay') :
    btn(label(s,'retreat'),'battle:askRetreat','danger')
  if (b.step==='deploy') {
    const first=b.units.find(u=>u.id===e.swap)
    return panel(t('列阵','Deployment'),`<div class="stack">
      <span>${t('可选两队己军交换一次站位，或按现有阵形开战。士气低于 20 即溃败，守方撑至最后一轮获胜。',
        'Swap two friendly units once, or keep the formation. Morale below 20 routs an army. Defenders win on time.')}</span>
      ${first ? '<b class="gold">'+coordinate(first.at)+' · '+unitName(s,first.kind)+' → '+t('再选一队','Select another unit')+'</b>':''}
      ${row(btn(t('照原阵开战','Keep formation'),'battle:deploy','primary')+fullAuto+retreat)}</div>`)
  }
  if (b.step==='orders') {
    const actions=commands(me).filter(k=>k!=='retreat').map(k=>btn(
      `<b>${label(s,k)}</b><small>${tr(s,...orderHelp[k])}</small>`,'battle:order:'+k,'wb-order'+(autoOrder(b,e.human)===k?' active':''))).join('')
    return panel(t('全军阵令 · 余 ','Commands · ')+me.tokens,`<div class="stack">
      <span class="muted">${t('每轮同时发令，除观望与撤退外消耗一个令符。','Both sides issue orders at once. Only Observe and Retreat are free.')}</span>
      <div class="wb-orders">${actions}</div>${row(retreat+fullAuto)}</div>`)
  }
  const u=activeUnit(b), d=e.dest ?? u.at
  const hits=targets(b,u,d)
  const enemy=hits.find(h=>h.target===e.target)
  const detail=enemy ? `<div class="wb-damage">${enemy.target==='gate'?label(s,'gate'):unitName(s,enemy.target.split(':')[1])}
    ${enemy.factor?' × '+enemy.factor+'%':''} <b>−${enemy.damage}</b> · ${label(s,'counter')} −${enemy.counter?.damage||0}
    ${enemy.rout?t(' · 溃败',' · Rout'):''}<div class="war-hint">${modifiers(s,enemy.mods)}</div>
    ${enemy.counter?'<div class="war-hint">'+label(s,'counter')+' · '+modifiers(s,enemy.counter.mods)+'</div>':''}</div>`:''
  const actionButtons=hits.map(hit=>btn(coordinate(hit.to)+' '+(hit.target==='gate'?label(s,'gate'):unitName(s,hit.target.split(':')[1]))+' −'+hit.damage,
    'battle:cell:'+hit.to,hit===enemy?'active':'')).join('')
  const instruction=t('点青格试走，✦ 为能出手的位置。点朱框目标预览攻防。','Pick a teal square. ✦ marks firing positions. Select a red target to preview damage.')
  const r=regimentOf(b,u)
  return panel((r?t(r.guard,r.guardEn):unitName(s,u.kind))+' · '+coordinate(u.at)+' → '+coordinate(d),`<div class="stack">
    <span>${t('体力 ','HP ')}${u.hp} · ${rangeText(s,b,u,d)}
    · ${tr(s,...tileLabels[tileAt(b,d)])}</span>
    <span class="muted">${instruction}</span>
    ${actionButtons?row(actionButtons):''}${detail}
    ${row((enemy?btn(t('确认攻击','Strike'),'battle:strike','primary'):'')+
      btn(label(s,'guard')+' −25%','battle:guard')+btn(label(s,'stop'),'battle:stop'))}
    ${row(btn(t('托管这队','Auto unit'),'battle:one')+fullAuto)}</div>`)
}

function describe(s,b) {
  const tip = {
    siege:['门未破时，城内守军所受远攻 −25%。每轮末箭楼射击门外三格内敌军。','Intact gates reduce ranged damage inside by 25%. Towers fire within three spaces each round.'],
    plain:['林地减远伤 20%，高地远攻 +15%，两地移动各耗两点。','Woods cut ranged damage by 20%. Hills add 15% ranged attack. Both cost two moves.'],
    ridge:['守隘一方减伤 10%。林地、高地耗两点移动。','Pass holders take 10% less damage. Woods and hills cost two moves.'],
    river:['水军移动 5，增伤 30%。其余移动至多 2，骑与器械伤害 −25%。','Marines move 5 and deal +30%. Others move at most 2. Cavalry and engines deal −25%.'],
  }
  const ground=b.terrain==='grove'
    ? tr(s,'B5、B8 为林地，远程承伤 −20%。','Woods on B5 and B8 reduce ranged damage taken by 20%.')
    : b.terrain==='slope'?tr(s,'D5、D8 为高地，远攻 +15%。','Hills on D5 and D8 add 15% ranged damage.'):''
  return [ground,tr(s,...tip[b.field])].filter(Boolean).join(' ')
}

export function battleView(s) {
  const e=s.battle
  if (e.type==='crossing') return crossingView(s,e)
  const b=e.board
  const seen=e.inspect!=null && b.units.find(v=>v.at===e.inspect && v.hp)
  const local=seen&&regimentOf(b,seen)
  const active=activeUnit(b)
  const card=seen?(local?tr(s,local.guard,local.guardEn)+' · '+skillName(s,local.city):unitName(s,seen.kind))+' · '+tr(s,'体力 ','HP ')+seen.hp+' · '+rangeText(s,b,seen,seen===active?e.dest??seen.at:seen.at):''
  const movement=active && e.dest!=null && e.dest!==active.at ? routeTo(b,active,e.dest).map(coordinate).join(' → ') : ''
  const objective=tr(s,'攻方须在时限内击溃守军，士气低于 20 即败。','Attackers must rout defenders before time runs out. Morale below 20 loses.')
  const recent=b.log.filter(l=>['tower','gate','counter','hit'].includes(l.type)).slice(-2)
    .map(l=>(l.target?unitName(s,l.target.split(':')[1]):label(s,'gate'))+' −'+l.damage+
      Object.keys(l.mods||{}).filter(k=>/^skillC\d{2}$/.test(k)&&s.cities[k.slice(-3)]).map(k=>' · '+skillName(s,k.slice(-3))).join('')).join(' / ')
  const tactics=b.step==='done'?'':b.sides.map((a,i)=>{
    if(!b.units.some(u=>u.side===i&&u.hp&&regimentOf(b,u)))return ''
    return doctrine(s,a.origin,label(s,i===e.human?'ally':'enemy')+' · ')
  }).join('')
  const swap=b.step==='deploy'&&b.log.find(l=>l.type==='deploy'&&l.side!==e.human&&l.first&&l.second)
  const swapped=swap?b.units.filter(u=>u.id===swap.first||u.id===swap.second):[]
  const deployment=swapped.length===2?'<div class="war-hint">'+tr(s,'敌军换位','Enemy swap')+' · '+
    swapped.map(u=>unitName(s,u.kind)).join(' ↔ ')+'</div>':''
  return `<div class="wb-arena">
    <div class="wb-header"><h2>${cityName(s,e.task.left.to)} · ${label(s,b.field)}</h2>
      <b>${tr(s,'第 '+b.round+' / '+b.limit+' 轮','Round '+b.round+' / '+b.limit)}</b></div>
    <div class="wb-layout">
      <div class="wb-table">
        <div class="wb-armies">${roster(s,e,0)}${roster(s,e,1)}</div>
        <div class="wb-board">${tiles(s,e)}</div>
        <div class="wb-note">${card || movement || recent || objective}</div>
      </div>
      <div class="wb-controls">${decisions(s,e)}
        ${deployment}${tactics}<div class="muted war-hint">${describe(s,b)}</div>${battleLog(s,b.log,e.human)}</div>
    </div></div>`
}

export function battleAction(s,action) {
  const e=s.battle
  if (!e || e.accepted) return false
  const [,key,arg]=action.split(':')
  if (e.type==='crossing') return crossingAction(e,key,arg)
  const b=e.board, me=e.human
  if (b.step==='done') return e.accepted=key==='accept'
  const issue = cmd=>orderBattle(b,[0,1].map(i=>i===me?cmd:autoOrder(b,i)))
  const u=activeUnit(b)
  if (key==='auto') {
    advanceBattle(b)
  } else if (key==='cell') {
    const at=Number(arg)
    const v=b.units.find(v=>v.at===at && v.hp)
    e.inspect=at
    if (b.step==='deploy' && v?.side===me) {
      if (e.swap && v.id!==e.swap) deploy(b,me,e.swap,v.id)
      else {
        e.swap=e.swap ? '' : v.id
        return true
      }
    } else {
      if (b.step==='move') {
        if (reachable(b).some(p=>p.at===at)) {
          e.dest=at
          e.target=''
        } else {
          e.target=targets(b,u,e.dest ?? u.at).find(h=>h.to===at)?.target || ''
        }
      }
      return true
    }
  } else if (key==='askRetreat' || key==='stay') {
    e.confirmRetreat=key==='askRetreat'
    return true
  } else if (key==='retreat' && e.confirmRetreat) {
    if (b.step==='deploy') deploy(b,me)
    issue('retreat')
  } else if (key==='deploy') deploy(b,me)
  else if (key==='order' && arg!=='retreat' && b.step==='orders') issue(arg)
  else if (key==='one' && u) {
    const choice=autoAction(b)
    act(b,choice.at,choice.target)
  } else if (['strike','guard','stop'].includes(key) && u) {
    act(b,e.dest ?? u.at,key==='strike'?e.target:key)
  } else return false
  for (const field of ['dest','target','swap','inspect','confirmRetreat']) delete e[field]
  advanceBattle(b,me)
  return true
}
