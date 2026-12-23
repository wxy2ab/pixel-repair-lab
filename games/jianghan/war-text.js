import { tr,cityName } from './core.js'
import {regiments,skillName,skillText} from './regiment.js'
import { unitStats } from './war-tables.js'
import { coordinate } from './war-battle.js'

export const unitName = (s,k) => unitStats[k]?.[s.lang] || k
export const label = (s,key) => tr(s,...names[key])
const names = {
  plain:['平野','Plains'], ridge:['山隘','Pass'], river:['水道','River'], siege:['攻城','Siege'],
  transfer:['调防','Transfer'], assault:['攻城','Assault'], blockade:['截运','Blockade'], hold:['留守','Hold'],
  reserve:['预备','Reserve'], captain:['伍长','Captain'], counter:['反击','Counter'],
  hit:['攻击','Strike'], tower:['箭楼','Tower'], gate:['城门','Gate'], guard:['防御','Guard'], stop:['待机','Wait'],
  wait:['观望','Observe'], charge:['突击','Charge'], volley:['齐射','Volley'], form:['结阵','Brace'],
  rally:['振奋','Rally'], retreat:['撤退','Retreat'], rout:['士气溃败','Routed'], timeout:['守住阵地','Time held'],
  annihilation:['全军覆没','Wiped out'], vacant:['无兵驻守','Undefended'],
  winner:['胜','Victory'], loser:['负','Defeat'], enemy:['敌','Foe'], ally:['我','Us'],
  matchup:['兵种相克','Matchup'], officer:['主将','Officer'], morale:['士气','Morale'],
  command:['阵令','Order'], cavalry:['冲锋','Cavalry charge'], hill:['高地','Hill'], forest:['林地','Woods'],
  shield:['邻盾','Shields'], cover:['城内掩护','Cover'],
}

export function doctrine(s,c,prefix=''){
  const r=regiments[c?.id??c]
  if(!r)return ''
  const title=tr(s,r.guard,r.guardEn)+' · '+skillName(s,c)
  const stacking=tr(s,'地方修正与基础兵种相克叠加。','Local modifiers add to the base unit matchup.')
  return '<div class="war-doctrine"><b>'+prefix+title+'</b><small>'+unitName(s,r.unit)+' · '+skillText(s,c)+' · '+stacking+'</small></div>'
}
export function skillReport(s,records) {
  if(!Array.isArray(records))return ''
  const t=(a,b)=>tr(s,a,b)
  return records.filter(r=>r&&Object.hasOwn(regiments,r.city)).map(r=>{
    const template=regiments[r.city]
    const breakdown=r.main!=null&&r.effective>0&&(template.drill||template.cover)
      ? t('主战法 ','Primary ')+Number(r.main)+t(' · 变招 ',' · Secondary ')+Number(r.drill)+
        (template.cover?t(' · 掩护 ',' · Cover ')+Number(r.cover):''):''
    return '<div class="war-doctrine"><b>'+cityName(s,r.city)+' · '+tr(s,template.guard,template.guardEn)+' · '+skillName(s,r.city)+'</b>'+
      '<small>'+t('发动 ','Triggered ')+Number(r.triggers)+(r.effective!=null?t(' 次 · 改变伤害 ',' · Changed damage ')+Number(r.effective):'')+t(' 次 · 克敌 ',' · Advantage ')+Number(r.counters)+
      t(' 次 · 受克 ',' · Weakness ')+Number(r.weaknesses)+t(' 次','')+'</small>'+
      (breakdown?'<small>'+t('实际生效　','Effective hits · ')+breakdown+'</small>':'')+'</div>'
  }).join('')
}
export function modifiers(s,mods) {
  return Object.entries(mods || {}).filter(([,n])=>Number.isFinite(n)&&n).map(([k,n])=>{
    const city=k.slice(-3)
    const source=regiments[city]
    const local={
      skill:source&&skillName(s,city),
      edge:source&&tr(s,source.guard+'克敌',source.guardEn+' advantage'),
      weak:source&&tr(s,source.guard+'受克',source.guardEn+' weakness'),
    }
    const text=source?local[k.slice(0,-3)]:Object.hasOwn(names,k)&&label(s,k)
    return text?text+(n>0?' +':' ')+n+'%':''
  }).filter(Boolean).join(' · ')
}

export function unitList(s,units) {
  return Object.entries(units).filter(([,n])=>n).map(([k,n])=>unitName(s,k)+' '+n).join(' · ') || '—'
}

export function battleLog(s,log,side,open=false) {
  const team = i=>label(s,Number(i) === side ? 'ally' : 'enemy')
  const unit = id=>id?.includes(':') ? team(id[0])+' '+unitName(s,id.split(':')[1]) : label(s,id || 'tower')
  const lines = log.filter(e=>e.type !== 'deploy').map(e=>{
    let text
    if (e.type === 'move') {
      text = unit(e.unit)+' '+(e.path || [e.from,e.at]).map(coordinate).join(' → ')
      if (['guard','stop'].includes(e.target)) text += ' '+label(s,e.target)
    } else if (e.type === 'order') {
      text = e.orders.map((k,i)=>team(i)+' '+label(s,k)).join(' / ')
    } else {
      const source = e.type === 'tower' ? label(s,'tower') : unit(e.unit)
      text = source+' '+label(s,e.type === 'counter' ? 'counter':'hit')+' '+unit(e.target || 'gate')
      text += ' · '+(e.hp+e.damage)+' −'+e.damage+' → '+e.hp+' · '+tr(s,'士气 ','Morale ')+e.morale
      if (e.factor) text += ' · '+e.factor+'% '+modifiers(s,e.mods)
      else if(e.type==='gate'&&e.mods)text+=' · '+modifiers(s,e.mods)
    }
    return '<li><span>'+e.round+'</span>'+text+'</li>'
  }).reverse().join('')
  return `<details class="war-log"${open ? ' open' : ''}><summary>${tr(s,'阵中记录','Action log')}</summary><ol>${lines || '<li>—</li>'}</ol></details>`
}
