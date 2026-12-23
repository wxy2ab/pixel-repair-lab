import {around,cities,cityName,civ,factionName,level,pair,pop} from './core.js'
import {availableLabor,buildingRow,limits,monthOf,quote,technologies,techProblems} from './economy-model.js'
import {locality,studyCost} from './locality.js'
import {affinity,backing,payroll,treaties,willing} from './politics-shared.js'
import {score,unavailable} from './politics-diplomacy.js'
import {quote as freight} from './trade.js'
import {objectives} from './realm.js'

const english=s=>({lang:'en',cities:s.cities,factions:s.factions})
const name=(s,c)=>cityName(english(s),c.id)
const research={
  welfare:['plow','census','wells','ward','archive','charity','tools','reserve','seed','ledger'],
  military:['plow','census','tools','archive','ledger','reserve','wells','seed','loom','mill'],
  politics:['census','plow','tools','archive','ledger','wells','ward','loom'],
  economy:['census','tools','loom','plow','archive','ledger']
}
const effects={
  cropPct:['提高收成','raise yields'],taxPct:['增加税收','raise tax revenue'],
  craftPct:['提高工坊产量','improve workshops'],goodsPct:['增产商品','produce more goods'],
  healthTarget:['改善卫生','improve health'],orderTarget:['改善治安','improve order'],
  approvalTarget:['提高民心','improve approval'],researchPerCity:['加快研学','speed research'],
  grainCapacity:['扩大储粮','store more grain'],woodStonePct:['增产木石','produce more timber and stone']
}
function study(s,home,reserve,offer){
  const f=s.factions[s.player]
  if(f.studying)return
  for(const id of research[s.target]||[]){
    const c=home.find(c=>level(c,'academy')&&locality(c).study===id)||home[0]
    const q=studyCost(c,technologies.get(id))
    if(f.cash<reserve+q.cash||techProblems(s,f,q).length)continue
    const [zh,en]=effects[q.effect]
    if(offer({type:'economy.tech',city:c.id,id},
      c.name+'用 '+q.points+' 研学、'+q.cash+' 文研究'+q.zh+'，下月起全境'+zh+'。',
      'Study '+q.en+' in '+name(s,c)+' for '+q.points+' points and '+q.cash+' coins to '+en+' across the realm next month.'))break
  }
}

function administer(s,c,reserve,offer,ports){
  const f=s.factions[s.player],welfare=s.target==='welfare',trade=s.target==='economy',army=s.target==='military'
  const en=name(s,c),id=c.id,H=pop(c),cap=limits(s,c),flags=c.manualOrders
  const decree=(field,value,zh,why)=>{
    if(c[field]!==value&&!flags[field])offer({type:'economy.policy',city:id,field,value},c.name+zh,en+' '+why)
  }
  const light=(welfare&&(f.cash>4500||c.approval<64||c.order<63))||c.approval<55||c.order<50
  if(light)decree('tax','light','改收轻税，民户税率 25%，逐季恢复民心与治安。','sets low taxes at 25% to rebuild approval and order each quarter.')
  else if(trade&&f.cash<objectives(s).find(v=>v.id==='economy').target_e&&c.approval>=60&&c.order>=57&&c.grain>=3*H)
    decree('tax','heavy','民心 '+c.approval+'，暂按 55% 征税积累国库，留意下季民心。','sets taxes at 55% to build reserves while approval is '+c.approval+'. Check approval next quarter.')
  else decree('tax','standard','恢复常税，民户税率 40%，保障俸饷。','sets normal taxes at 40% to cover wages.')
  if(welfare)decree('welcome',true,'开放安置，每月最多接纳 50 户流民。','welcomes up to 50 displaced households each month.')
  if(c.grain>=H)decree('ration','full','恢复足粮，每户 1 粮，避免饥荒损伤民心。','provides 1 grain per household to protect approval.')
  const goods=trade||ports?c.goods<250:c.goods<50||c.craft==='goods'&&c.goods<100
  if((army||welfare)&&c.wood<100)decree('craft','timber','木料仅 '+c.wood+'，专伐木以备编训。','focuses on timber for training with only '+c.wood+' left.')
  else if(goods&&ports)decree('craft','goods','改用织造。'+factionName(s,ports)+'已据两座郡治，补足商品争取客源，不必撕毁盟约。',
    'switches to Weave. '+factionName(english(s),ports)+' holds two seats. Compete for customers while honoring existing treaties.')
  else if(goods)decree('craft','goods','改用织造，现存商品 '+c.goods+' 件，补充市集货源。','switches to Weave to replenish its stock of '+c.goods+' goods.')
  else decree('craft','mixed','改用均衡工法，现有木 '+c.wood+'、石 '+c.stone+'，兼顾营造与交易。','resumes mixed production for building and trade with '+c.wood+' timber and '+c.stone+' stone.')
  if(!c.retail&&c.market.merchants>=40&&c.market.level&&c.goods>=Math.ceil(civ(c)/100))
    offer({type:'politics.retail',city:id},c.name+'开启募商，每月每件商品换 12 文，补贴俸饷。',
      'Open retail in '+en+' to earn 12 coins per unit toward wages each month.')
  if(s.month%3===0&&!c.fair&&c.market.level&&c.order>=45){
    const people=c.approval<(welfare?83:62),n=people?10:10*c.market.level
    if(c.goods>=n+(people?0:trade?150:35))offer({type:'politics.fair',city:id,fair:people?'people':'merchant'},
      c.name+'用 '+n+' 件商品开'+(people?'便民集，民心增 1 点。':'行商集，增加收入。'),
      'Spend '+n+' goods in '+en+(people?' on a civic fair for 1 approval.':' on a market fair to earn coins.'))
  }
  const floor=Math.min(c.market.cap.grain,Math.ceil(H*(trade?7:9)/500)*500)
  if(!c.saleNext.grain&&!c.sale.grain?.off&&(c.sale.grain?.min||0)<floor)
    offer({type:'politics.sell',city:id,item:'grain',min:floor,off:false},
      c.name+'从下月起保留 '+floor+' 粮再外销，预留越冬口粮。',
      'Keep '+floor+' grain in '+en+' before exports starting next month for winter rations.')

  const plans=[...c.damaged]
  if(H>=cap.housing-40)plans.push('housing')
  if(level(c,'hall')<2)plans.push('hall')
  if(level(c,'market')<2)plans.push('market')
  if(welfare&&level(c,'watch')<1)plans.push('watch')
  if(army&&level(c,'barracks')<2)plans.push('barracks')
  if(!trade&&s.month<=12&&!level(c,'academy'))plans.push('academy')
  if(!trade&&H>1150&&level(c,'farm')<2)plans.push('farm')
  const build=!c.project&&!flags.projects&&plans.length&&f.cash>=reserve+450&&(!welfare||f.cash>=7000||H>=cap.housing-40)
  const crew=Math.max(c.labor-availableLabor(c),Math.min(civ(c),c.project?.labor||(build?100:0)))
  const need=H*(c.grain<6*H ? .58 : trade||army||welfare ? .50 : .54)
  const farm=Math.min(cap.farm,civ(c)-crew,monthOf(s.month)<=9?Math.ceil(need/10)*10:0)
  const merchant=Math.min(cap.merchant,civ(c)-crew-farm)
  const work=Math.min(cap.work,civ(c)-crew-farm-merchant),labor=civ(c)-farm-merchant-work
  if(!flags.jobs&&(c.farm!==farm||c.merchant!==merchant||c.work!==work||c.labor!==labor))
    offer({type:'economy.jobs',city:id,farm,merchant,work,labor},
      c.name+'分配农 '+farm+'、商 '+merchant+'、工 '+work+'、役 '+labor+'，'+(monthOf(s.month)>9?'冬季停耕，转做工商。':'保收成和俸饷，留足工程用役。'),
      'Assign '+farm+' farmers, '+merchant+' merchants, '+work+' artisans and '+labor+' laborers in '+en+
      (monthOf(s.month)>9?' for industry and trade during winter.':' for crops, wages and building crews.'))
  if(c.project?.paused&&!flags.projects&&c.labor>=c.project.labor)
    offer({type:'economy.project',city:id,mode:'resume'},c.name+'役户已足，恢复余下 '+c.project.left+' 个月的工程。',
      'Crews are available in '+en+' to finish the remaining '+c.project.left+' months of work.')
  if(!build)return
  for(const key of plans){
    const mode=c.damaged.includes(key)?'repair':'build',q=quote(s,c,key,mode)
    if(q.problems.length||f.cash<reserve+q.cash)continue
    const row=mode==='repair'?buildingRow(c,key):q
    const reason=mode==='repair'?['恢复设施功能','restore its benefits']:({
      hall:['解锁二级设施','unlock tier 2 buildings'],market:['扩充商户','employ more merchants'],
      housing:['避免拥挤','avoid overcrowding'],watch:['提高治安上限','raise the order target'],
      academy:['加快研学','speed research'],farm:['扩大农田','expand fields'],barracks:['加快编训','improve training']
    })[key]
    if(offer({type:'economy.build',city:id,id:key,mode,branch:'-'},
      c.name+'花 '+q.cash+' 文'+(mode==='repair'?'修复':'营造')+row.zh+'，工期 '+q.months+' 个月，'+reason[0]+'。',
      (mode==='repair'?'Repair ':'Build ')+row.en+' in '+en+' for '+q.cash+' coins over '+q.months+' months to '+reason[1]+'.'))break
  }
}

function partners(s,home){
  const a=s.player
  const near=new Set(home.flatMap(c=>around(s,c.id)).filter(c=>c.owner!==a))
  const peaceful=c=>c.owner.startsWith('N')&&(!backing(s,c.owner)||backing(s,c.owner)===a)&&!s.wars.some(k=>k.split('|').includes(c.owner))
  const direct=[...near].filter(peaceful)
  const beyond=c=>around(s,c.id).filter(d=>!near.has(d)&&peaceful(d))
  const neighbours=new Set([...direct,...direct.flatMap(beyond)])
  const exposure=c=>new Set(around(s,c.id).map(d=>d.owner).filter(b=>b!==a&&b.startsWith('F'))).size
  const rank=c=>affinity(s,a,c.owner)+(willing(s,a,c.owner,'commerce')?10:0)-
    18*exposure(c)+(near.has(c)?10:home.length===1?15:0)+(c.seat?-16:0)+(near.has(c)&&beyond(c).length?4:0)
  // An accession requires a shared border. Negotiate for a second town
  // beyond the border only after selecting the bridge into its district.
  const towns=[],ranked=[...neighbours].sort((x,y)=>rank(y)-rank(x))
  while(ranked.length){
    const i=ranked.findIndex(c=>near.has(c)||towns.some(t=>beyond(t).includes(c)))
    if(i<0)break
    towns.push(...ranked.splice(i,1))
  }
  return {towns,beyond,exposure}
}

export function welfareCampaign(s){
  const home=cities(s,s.player)
  if(home.length>=4)return 'defend'
  const {towns,exposure}=partners(s,home)
  // A sheltered independent city can secure the mandate. If other rulers
  // surround all remaining options, open one more front before they close it.
  const likely=towns.filter(c=>exposure(c)<2||willing(s,s.player,c.owner,'alliance')||
    (home.length===1&&willing(s,s.player,c.owner,'commerce')))
  return home.length+likely.length<4 ? true : 'defend'
}

// Commerce builds relations every month. A delivery adds another point and
// makes the realm eligible for quarterly reputation before alliances mature.
function welcome(s,home,reserve,offer){
  const a=s.player,f=s.factions[a],city=home[0].id
  const recent=f.peaceful.some(m=>m>s.month-17)||(f.arrivals||[]).reduce((n,r)=>n+(r.month>s.month-17?r.n:0),0)>=80
  const wanted=recent&&home.length>=4?0:Math.max(1,4-home.length)
  const {towns,beyond}=partners(s,home)
  const targets=towns.slice(0,wanted)
  for(const d of targets){
    const b=d.owner,r=s.deals[pair(a,b)],en=name(s,d)
    if(willing(s,a,b,'commerce')&&affinity(s,a,b)<82&&!s.sentOrders.some(o=>o.from===d.id&&o.buyer===a)){
      const dest=home.find(c=>around(s,c.id).includes(d))||home[0]
      const o={type:'politics.buy',city:dest.id,from:d.id,to:dest.id,item:'grain',n:15,min:1}
      const q=freight(s,o,f.cash-reserve)
      if(!q.error&&q.total<=120)offer({...o,n:q.n,limit:q.total},
        dest.name+'向'+d.name+'购 '+q.n+' 粮，最多 '+q.total+' 文，成交后增进互信。',
        'Buy '+q.n+' grain from '+en+' for '+name(s,dest)+' for up to '+q.total+' coins to build trust on delivery.')
    }
    if(f.actions.length>=2||f.actions.includes(b)||s.letters.some(m=>pair(m.a,m.b)===pair(a,b)))continue
    const gift=affinity(s,a,b)<78&&f.cash>=reserve+180&&(r?.gift??-3)+3<=s.month
    const passage=!gift&&targets.some(x=>beyond(d).includes(x))&&!willing(s,a,b,'passage')
    for(const kind of ['accede','endorse','alliance','commerce',...(passage?['passage']:[])]){
      const t=treaties[kind]
      if(f.cash<reserve+t.fee||unavailable(s,a,b,kind)||score(s,a,b,kind)<t.threshold)continue
      if(offer({type:'politics.letter',city,kind,other:b},
        '花 '+t.fee+' 文向'+d.name+'提议'+t.zh+'，'+(kind==='accede'?'争取和平接收该城。':'为和平归附铺路。'),
        'Propose '+t.en+' to '+en+' for '+t.fee+' coins to pursue peaceful accession.'))break
    }
    if(gift&&f.actions.length<2&&!f.actions.includes(b))
      offer({type:'politics.gift',city,other:b},'赠'+d.name+' 180 文，关系提高 8 点，争取归附。',
        'Send 180 coins to '+en+' to gain 8 relations toward peaceful accession.')
  }
  // An expanding realm can ill afford a second front while it is still
  // trying to hold its first four towns.
  if(home.length>=4)return
  for(const war of s.wars){
    const parties=war.split('|')
    if(!parties.includes(a)||f.actions.length>=2)continue
    const b=parties.find(id=>id!==a)
    if(f.actions.includes(b)||s.letters.some(m=>pair(m.a,m.b)===war)||
       unavailable(s,a,b,'truce')||score(s,a,b,'truce')<treaties.truce.threshold)continue
    offer({type:'politics.letter',kind:'truce',city,other:b},
      '向'+s.factions[b].name+'提议停战 6 个月，避免反复易主损伤民心。',
      'Request a 6-month ceasefire with '+factionName(english(s),b)+' to protect approval from repeated sieges.')
  }
}

export function domain(s,offer,ports){
  if(s.phase!=='plan')return
  const home=cities(s,s.player).filter(c=>pop(c)>0)
  if(!home.length)return
  const wages=2*payroll(s,s.player)
  if(s.target==='welfare')welcome(s,home,wages,offer)
  const reserve=wages+(s.target==='military'?1600:s.target==='economy'?0:1200)
  if(s.target!=='welfare'||s.factions[s.player].cash>=4800)study(s,home,reserve,offer)
  for(const c of home)administer(s,c,reserve,offer,ports)
}
