import {D,tr,cityName,level,factionName} from './core.js'
import {locality,landmark,unitTitle,cityType,capacityBonus,artisanDiscount,term} from './locality.js'
import {btn,panel,num} from './ui.js'
import {icon} from './icons.js'
import {regiments,skillName,skillText} from './regiment.js'
import samples from './design/v6-prior/examples.json' with {type:'json'}
import coverage from './design/v6-prior/coverage.json' with {type:'json'}
import {names as scenarios} from './scenes.js'
const names=(s,rows,k)=>{
 const row=rows.find(e=>e.id===k)
 return tr(s,row.zh,row.en)
}
const jobs={farm:['农户','farmers'],trade:['商户','merchants'],craft:['工户','artisans']}
function traits(s,c){
 const t=(...a)=>tr(s,...a),p=locality(c), n=capacityBonus(c,p.industry), skill=names(s,D.units,p.unit)
 const build=names(s,D.buildings,p.upgrade),study=names(s,D.tech,p.study)
 const martial=unitTitle(s,c)+' · '+skill+t('编训省 ',' training −')+p.tuition+'%'
 const own=c.owner===s.player
 const growth=(id,rate)=>'<span class="'+(own&&level(c,id)>=2?'good':'')+'">'+names(s,D.buildings,id)+' +'+rate+'%</span>'
 return {
   army:martial+(p.unit==='spear'||p.unit==='shield'||p.unit==='bow'?'':t('，二级兵营可直接编训。',' · Train with level 2 barracks instead of the usual facility.')),
   build:build+t('新建及升级省 ',' construction and upgrades −')+artisanDiscount(c)+'%',
   trade:t(...jobs[p.industry])+t('岗位上限 +',' capacity +')+n,
   tech:study+t(' · 本城有书院时，研究点省 25%，费用省 20%',' · Local academy saves 25% research and 20% cash'),
   city:t('设施二级起　','From level 2　')+growth('farm',p.crop)+'　'+growth('market',p.commerce)+'　'+growth('works',p.craft)
 }
}
import {cityArt,architecture} from './skyline.js'
export {cityArt}
export function localGuide(s,c,tab){
 if(!['city','build','army','trade','tech'].includes(tab)||c.owner!==s.player)return ''
 return '<div class="local-tip">'+btn(icon('district',16)+landmark(s,c),'tab:district','quiet')+'<span>'+traits(s,c)[tab]+'</span></div>'
}
// This is an archived battle, not the current ruler's own service record.
function battleExample(s,c){
 const r=samples[c.id]
 if(!r)return ''
 const t=(...a)=>tr(s,...a)
 const terrain={siege:['城关','Siege'],plain:['平原','Plains'],ridge:['山隘','Pass'],river:['水道','River']}
 const unit=id=>names(s,D.units,id.split(':')[1])
 const value=r.type==='gate'?t('城门耐久损失','Gate damage'):t('体力损失','HP lost')
 const foe=r.target==='gate'?t('城门','Gate'):unit(r.target)
 const action=r.type==='counter'?t('反击','countered'):t('攻击','struck')
 const mode=r.mode==='cover'?t('掩护','Cover'):r.mode==='drill'?t('变招','Secondary'):t('主战法','Primary')
 const {games,fought,affected,participations,main,drill,cover}=coverage[c.id]
 const effective=[t('主战法 '+num(main),'Primary '+num(main))]
 if(regiments[c.id].drill)effective.push(t('变招 '+num(drill),'Secondary '+num(drill)))
 if(regiments[c.id].cover)effective.push(t('掩护 '+num(cover),'Cover '+num(cover)))
 return '<details class="battle-example"><summary>'+t('实战例证','Battle example')+' · '+skillName(s,c)+'　'+r.base+' → '+r.damage+'</summary>'+
 '<small>'+t(games+' 局推演中，乡兵上阵 '+fought+' 局，战法实际生效 '+affected+' 局。','Across '+games+' games, the regiment fought in '+fought+' and changed damage in '+affected+'.')+'</small>'+
 '<small>'+t('参战 '+num(participations)+' 场，生效次数','Effective hits in '+num(participations)+' battles')+' · '+effective.join(' · ')+'</small>'+
 '<small>'+t(...scenarios[r.scenario])+' · '+t('种子 ','Seed ')+r.seed+' · '+t('第 ','Month ')+r.month+t(' 月','')+' · '+cityName(s,r.battle)+' '+t(...terrain[r.field])+
 ' · '+t('第 ','Round ')+r.round+t(' 轮','')+'</small>'+
 '<strong>'+mode+' '+(r.rate>0?'+':'')+r.rate+'% · '+unit(r.unit)+' '+action+' '+foe+'　'+value+' '+r.base+' → '+r.damage+'</strong>'+
 '<small>'+t('取自自动对局。左侧仅去除这项战法，右侧为实战结算，保留其余修正。','From an AI campaign. Left excludes only this skill. Right is the actual result with all modifiers.')+'</small></details>'
}
export function regionalView(s,c){
 const t=(...a)=>tr(s,...a),p=locality(c),own=c.owner===s.player
 const routeNames={city:['生产','Production'],trade:['产业','Industry'],army:['乡兵','Troops'],build:['营造','Works'],tech:['研学','Study']}
 const navigation=own?btn(t('进入城内','Enter city'),'home:'+c.id,'primary'):btn(t('本城情报','Intelligence'),'place:'+c.id,'primary')
 const cityLine=cityName(s,c.id)+'　'+landmark(s,c)
 const b=c.blessings||{}
 const effects=[['cropPct','农产','Crops'],['taxPct','税收','Tax'],['craftPct','工坊','Crafts'],['research','研学','Study']].filter(([k])=>b[k]).map(([k,a,d])=>t(a,d)+' +'+b[k]+(k==='research'?'':'%'))
 return '<div class="stack"><div class="district-view"><section class="local-banner '+cityArt(c)+'">'+(own?architecture(c):'')+'<div><h2>'+cityLine+'</h2><p>'+cityType(s,c)+' · '+factionName(s,c.owner)+'</p>'+navigation+(own?btn(t('城池变迁','City growth'),'tab:skyline'):'')+'</div></section>'+
 '<section class="local-perks">'+Object.entries(traits(s,c)).map(([k,v])=>'<div>'+(own?btn(t(...routeNames[k]),'tab:'+k,'quiet'):'<b class="gold">'+t(...routeNames[k])+'</b>')+'<span>'+v+'</span></div>').join('')+
 '<div><b class="gold">'+skillName(s,c)+'</b><span>'+skillText(s,c)+'</span></div>'+
 battleExample(s,c)+
 (effects.length?'<div><b class="gold">'+t('城策','Charters')+'</b><span>'+effects.join(' · ')+'</span></div>':'')+'</section></div>'+
 '<div class="muted">'+t('农田提高粮食产量，集市提高税收，作坊提高工产。绿色表示已经生效。','Fields improve yields, markets improve tax income, workshops improve output. Active production perks are green.')+'</div>'+
 panel(t('九郡风物 · 二十七城','Gazetteer · 27 cities'),'<div class="district-index">'+Object.values(s.cities).map(v=>btn('<span class="district-thumb '+cityArt(v)+'"></span><span class="district-tag"><b>'+cityName(s,v.id)+'</b><small>'+landmark(s,v)+' · '+term(s,locality(v).industry)+'</small></span>','browse:'+v.id,v===c?'active':'')).join('')+'</div>')+'</div>'
}
