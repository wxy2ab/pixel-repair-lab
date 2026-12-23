import {D,around,army,cities,cityName,civ,hostile,level,pop,tr} from './core.js'
import {limits,production,quote as buildQuote,rationTable,targets} from './economy-model.js'
import {affinity,backing,payroll,support,treaties,willing} from './politics-shared.js'
import {quote as tradeQuote} from './trade.js'
import {objectives,standing} from './realm.js'

// Estimate the next settlement from current orders, not the previous report.
// A purchase only reserves money, so count the quoted amount, not its requested cap.
function accounts(s,city){
  const owned=cities(s,s.player).filter(c=>pop(c)>0)
  const focus=owned.find(c=>c.id===city?.id)||owned[0]
  const f=s.factions[s.player],cost=payroll(s,s.player),net={}
  const recurring=s.standing.filter(o=>o.created<s.month&&o.failures<3)
  for(const o of [...s.sentOrders,...recurring]){
    if(o.buyer!==s.player||o.item!=='grain')continue
    if(s.cities[o.from]?.owner!==o.seller||s.cities[o.to]?.owner!==o.buyer)continue
    const n=tradeQuote(s,o,o.reserved??Math.max(0,f.cash-2*cost)).n||0
    net[o.to]=(net[o.to]||0)+n
    net[o.from]=(net[o.from]||0)-n
  }
  let taxes=0
  const towns=owned.map(c=>{
    const income=production(s,c),people=pop(c)
    const rent=s.factions[f.sanctuary]?.alive&&f.sanctuaryCity===c.id&&f.sanctuaryEnd>=s.month
    taxes+=income.tax-(rent?Math.floor(income.tax*.3):0)
    let stock=c.grain+income.harvest+income.fish+(net[c.id]||0)
    for(const e of D.edges)if(e.claim===c.id&&!s.blocked.includes(e.edge)){
      const node=D.nodes.find(n=>n.node===e.node)
      if(node.output==='grain')stock+=node.amount
    }
    const need=army(c)+Math.ceil(civ(c)*rationTable.get(c.ration).ration/100)
    return {c,name:cityName(s,c.id),people,stock,need,housing:limits(s,c).housing}
  })
  return {focus,towns,taxes,cost,cash:f.cash}
}

function grainAdvice(s,row,gap,urgent){
  const {c,name,stock,need,people}=row,t=(zh,en)=>tr(s,zh,en)
  return {id:(urgent?'urgent-food-':'welfare-stock-')+c.id,city:c.id,tab:'trade',local:{item:'grain',qty:gap,repeat:false},
    title:t((urgent?'救急调粮':'补足存粮')+' · '+name,(urgent?'Supply ':'Restock ')+name),
    why:urgent?
      t(name+'本月军民需粮 '+need+'，按已排商单和收成估计还缺 '+gap+'，可能断粮。',
        name+' needs '+need+' grain this month and could run short by '+gap+' after planned shipments and harvest.') :
      t(name+'足食后预计余粮 '+(stock-people)+'，距安居所需的 '+(3*people)+' 粮还差 '+gap+'。',
        name+' would retain '+(stock-people)+' grain after full rations, '+gap+' below the '+(3*people)+' needed.'),
    how:t('在商路选粮食，先从有余粮的己城调入，再向通商城买入。核对实际发货量和运费，运力不足可分城补齐。',
      'In Trade, choose Grain and transfer surplus from your towns before buying from partners. Check units and freight, splitting shipments across suppliers if needed.')}
}

export function urgentAdvice(s,city){
  const {focus,towns,taxes,cost,cash}=accounts(s,city)
  if(!focus)return []
  const t=(zh,en)=>tr(s,zh,en),out=[]
  // Tax arrives before wages. A small opening balance by itself is not a crisis.
  if(cash+taxes<cost)out.push({
    id:'urgent-payroll',tab:'plan',city:focus.id,title:t('留足本月俸饷','Protect payroll'),
    why:t('国库 '+cash+' 文加预计税收 '+taxes+' 文，距俸饷 '+cost+' 文还差 '+(cost-cash-taxes)+' 文，欠付会中断全境安居。',
      'With '+cash+' coins and '+taxes+' expected tax, payroll of '+cost+' is short by '+(cost-cash-taxes)+', risking every prosperity streak.'),
    how:t('在核签政令中撤回可推迟的开支，查看预计结余。仍为负时到民政核对征税，先保俸饷再减税。',
      'In Orders, undo optional spending and check the estimate. If still negative, review Tax under City before granting relief.')})
  const shortages=towns.filter(r=>r.stock<r.need).sort((a,b)=>a.stock/a.need-b.stock/b.need)
  for(const row of shortages.slice(0,2-out.length))out.push(grainAdvice(s,row,row.need-row.stock,true))
  return out
}

function expansion(s,focus,towns,goal){
  const t=(zh,en)=>tr(s,zh,en),a=s.player
  const neighbours=[]
  for(const {c} of towns)for(const d of around(s,c.id)){
    const id=d.owner,pledge=backing(s,id)
    if(!id.startsWith('N')||hostile(s,a,id)||(pledge&&pledge!==a))continue
    const rank=(support(s,id)===a?400:willing(s,a,id,'alliance')?200:0)+affinity(s,a,id)
    neighbours.push({c,id,d,rank})
  }
  const pick=neighbours.sort((x,y)=>y.rank-x.rank||Number(y.c===focus)-Number(x.c===focus))[0]
  const count=towns.length,n=goal.target_a
  const card={id:'welfare-expand',title:t('再纳 '+(n-count)+' 城','Add '+(n-count)+' cities'),
    why:t('现有 '+count+' 城，万民来归需要同一批 '+n+' 城连续安居 '+goal.streak+' 个月。',
      'You have '+count+' cities and need the same '+n+' to prosper for '+goal.streak+' consecutive months.')}
  if(!pick)return {...card,tab:'goal',city:focus.id,
    how:t('在霸业查看安居进度。当前没有合适的独立邻城，先稳住'+cityName(s,focus.id)+'，在天下留意边界变化。',
      'Check prosperity in Goals. No suitable independent neighbour is available, so stabilize '+cityName(s,focus.id)+' and watch the map for new borders.')}
  const {c,d,id}=pick,name=cityName(s,d.id),rel=affinity(s,a,id)
  const pending=s.letters.some(m=>m.a===a&&m.b===id||m.a===id&&m.b===a)
  const relation=treaties.alliance.minRelation
  const step=support(s,id)===a?t('保持盟约与拥立','Maintain the alliance and endorsement'):
    willing(s,a,id,'alliance')?t('争取拥立','Seek endorsement'):
    rel<relation?t('先通商或赠礼把关系提升到 '+relation+'，再结盟、求拥立','Trade or send gifts to reach '+relation+' relations, then seek an alliance and endorsement'):
      t('先结盟再争取拥立','Ally first, then seek endorsement')
  const rule=treaties.accede
  return {...card,city:c.id,tab:'diplomacy',local:{target:id},
    how:pending?t(name+'有文书待复，在外交核对回函后再推进归附。', 'Check pending letters with '+name+' in Pacts before pursuing accession.') :
      t('在外交选'+name+'（关系 '+rel+'），'+step+'。归附需关系 '+rule.minRelation+'、信誉 '+rule.minReputation+' 及 '+rule.fee+' 文，发函前查看谈判分。',
        'In Pacts select '+name+' (relations '+rel+'). '+step+' and check the accession score for '+rule.minRelation+' relations, '+rule.minReputation+' reputation and '+rule.fee+' coins.')}
}

function development(s,row,canCutTaxes){
  const {c,name,people,housing,stock}=row,t=(zh,en)=>tr(s,zh,en)
  const base={city:c.id,tab:'city'}
  const policy=(field,value)=>({type:'economy.policy',city:c.id,field,value})
  if(people>housing){
    const repair=c.damaged.includes('housing')
    const q=buildQuote(s,c,'housing',repair?'repair':'build')
    const blocked=q.problems[0]
    return {...base,id:'welfare-housing-'+c.id,tab:'build',local:{building:'housing'},
      title:t('缓解拥挤 · '+name,'Ease crowding in '+name),
      why:t(name+'共有 '+people+' 户，住房仅容 '+housing+' 户，超额会损害民心、治安和健康。',
        name+' has '+people+' households and room for '+housing+', reducing approval, order and health.'),
      how:blocked?t('到营造查看住房工程，先解决「'+blocked+'」。扩容前暂停接纳流民。','In Build, address “'+blocked+'” first. Pause refugee intake until housing expands.') :
        t('到营造'+(repair?'修复':'升级')+'住房，需 '+q.cash+' 文和 '+q.labor+' 役。完工次月生效。',
          'In Build, '+(repair?'repair':'upgrade')+' housing for '+q.cash+' coins and '+q.labor+' workers. Capacity increases the month after completion.')}
  }
  if(stock<row.need)return null // Covered by the immediate food warning.
  if(stock<people)return {...base,id:'welfare-meal-'+c.id,tab:'trade',local:{item:'grain',qty:people-stock,repeat:false},
    title:t('补齐口粮 · '+name,'Cover full rations in '+name),
    why:t(name+'恢复足食还缺 '+(people-stock)+' 粮，继续减配会中断安居。',
      name+' needs '+(people-stock)+' more grain to restore full rations and keep its prosperity streak.'),
    how:t('在商路调入粮食，核对实际发货量够用再到民政恢复足食。',
      'Import grain in Trade. Check the shipment covers the deficit before restoring full rations in City.')}
  if(c.ration!=='full')return {...base,id:'welfare-rations-'+c.id,order:policy('ration','full'),
    title:t('恢复足食 · '+name,'Restore full rations in '+name),
    why:t(name+'军民足食需 '+people+' 粮，预计可用 '+stock+' 粮，继续减配会损害安居。',
      name+' needs '+people+' grain for full rations and expects '+stock+' available. Further ration cuts hurt prosperity.'),
    how:t('到民政的本城政令，将民粮改为足食，再看十二月粮账的最低余粮。','In City decrees, set Rations to Full and review the low point in the 12-month outlook.')}
  if(stock<4*people)return grainAdvice(s,row,4*people-stock,false)
  const aim=targets(s,c)
  if(canCutTaxes&&['heavy','standard'].includes(c.tax)&&(aim.approval<75||aim.order<70)){
    const next={...c,tax:'light'},loss=production(s,c).tax-production(s,next).tax
    return {...base,id:'welfare-tax-'+c.id,order:policy('tax','light'),
      title:t('改行轻税 · '+name,'Lower taxes in '+name),
      why:t(name+'民心 '+c.approval+'、治安 '+c.order+'，当前目标 '+aim.approval+'、'+aim.order+' 不能同时保住安居所需的 75 和 70。',
        name+' has '+c.approval+' approval and '+c.order+' order, but targets of '+aim.approval+' and '+aim.order+' fall short of sustaining 75 and 70.'),
      how:t('到民政的本城政令，将征税改为轻税，本月预计少收 '+loss+' 文。民心与治安按季调整，留意俸饷。',
        'Set Tax to Low Tax in City decrees for '+loss+' less income this month. Approval and order adjust quarterly, so check payroll.')}
  }
  if(c.approval<75&&!c.fair&&s.month%3===0&&c.order>=45&&c.market.level&&c.goods>=10)return {
    ...base,id:'welfare-fair-'+c.id,tab:'trade',order:{type:'politics.fair',city:c.id,fair:'people'},
    title:t('开便民集 · '+name,'Hold a civic fair in '+name),
    why:t(name+'民心 '+c.approval+'，距安居还差 '+(75-c.approval)+' 点，本季可用商品换取民心。',
      name+' is '+(75-c.approval)+' approval below 75 and can spend goods on a fair this quarter.'),
    how:t('在商路选择便民集，用 10 商品换民心 1 点。季末只能开一次集。','In Trade, choose Civic fair to spend 10 goods for 1 approval. Only one fair is allowed per quarter end.')}
  if(aim.order<70&&level(c,'watch')<3&&!c.project)return {
    ...base,id:'welfare-watch-'+c.id,tab:'build',local:{building:'watch'},
    title:t('增设巡检 · '+name,'Improve the watch in '+name),
    why:t(name+'治安目标 '+aim.order+'，低于安居要求 70，单靠等待无法达标。',
      name+' targets '+aim.order+' order, below the required 70. Waiting alone will not suffice.'),
    how:t('在营造查看巡检设施，每级提高治安目标 5 点。有损坏先修复，开工前留足俸饷。',
      'In Build, inspect the watch for +5 target order per level. Repair damage first and reserve payroll.')}
  if(c.health<75)return {...base,id:'welfare-health-'+c.id,
    title:t('恢复健康 · '+name,'Restore health in '+name),
    why:t(name+'健康 '+c.health+'，距安居要求 75 至少还需 '+Math.ceil((75-c.health)/2)+' 个月。',
      name+' has '+c.health+' health and needs at least '+Math.ceil((75-c.health)/2)+' months to reach 75.'),
    how:t('在民政保持足食，在户籍与仓廪确认住房能容纳全城。无饥荒且不拥挤时，每月健康最多恢复 2 点。',
      'Keep full rations in City and check housing in Registers & stores. Without hunger or crowding, health can recover by 2 per month.')}
  return null
}

export function welfareAdvice(s,city){
  const {focus,towns,cash,cost}=accounts(s,city)
  if(!focus)return []
  const t=(zh,en)=>tr(s,zh,en),goal=objectives(s).find(r=>r.id==='welfare')
  const stats=standing(s,s.player),out=[]
  // Preserve established streaks first, then consider the selected city.
  towns.sort((a,b)=>(b.c.goodMonths||0)-(a.c.goodMonths||0)||Number(b.c===focus)-Number(a.c===focus))
  const needs=towns.map(row=>development(s,row,cash>=2*cost)).filter(Boolean)
  if(needs.length)out.push(needs.shift())
  if(towns.length<goal.target_a)out.push(expansion(s,focus,towns,goal))
  if(!stats.peace&&stats.accepted<80){
    const town=towns.find(({c,housing,people,stock})=>!c.welcome&&c.order>=40&&c.ration==='full'&&housing>people&&stock>=4*people+3)
    const c=town?.c||focus
    out.push({id:'welfare-arrivals',city:c.id,tab:'city',
      title:town?t('开放接纳 · '+town.name,'Welcome refugees to '+town.name):t('争取外来户','Attract new households'),
      why:t('近 24 个月已接纳 '+stats.accepted+' 户，尚差 '+(80-stats.accepted)+' 户或一次和平归附才能累计安居月数。',
        'With '+stats.accepted+' arrivals in 24 months, prosperity needs '+(80-stats.accepted)+' more households or a peaceful accession.'),
      how:t('在'+cityName(s,c.id)+'的民政核对接纳流民、空房和三个月余粮。与邻城通商才可接收其流民，境内移户不计。',
        'Check Accept refugees, spare housing and three months of grain in '+cityName(s,c.id)+'. Trade with neighbouring realms enables migration. Domestic moves do not count.'),
      ...(town?{order:{type:'economy.policy',city:c.id,field:'welcome',value:true}}:{})})
  }
  if(needs.length&&out.length<3)out.push(needs.shift())
  if(out.length<2){
    const streak=s.factions[s.player].streak?.welfare||0
    out.push({id:'welfare-streak',city:focus.id,tab:'goal',title:t('核对安居月数','Check prosperity streaks'),
      why:t('当前有 '+stats.qualified.length+' 城达标，全境已累计 '+streak+' / '+goal.streak+' 月，换城不能接续。',
        stats.qualified.length+' cities qualify with '+streak+' of '+goal.streak+' months. Different towns cannot continue the streak.'),
      how:t('在霸业查看万民来归，保持同四城足食、住房充足且全境不欠俸饷。第 '+goal.open_month+' 月起可获胜。',
        'Check the People’s Mandate in Goals. Keep the same four cities fed and housed, pay all wages, and claim victory from month '+goal.open_month+'.')})
  }
  if(out.length<2){
    const {c,name}=towns.reduce((a,b)=>a.stock/a.people<b.stock/b.people?a:b)
    out.push({id:'welfare-outlook',city:c.id,tab:'city',title:t('查粮账 · '+name,'Check food in '+name),
      why:t(name+'现存 '+c.grain+' 粮，安居需月末保有 '+3*pop(c)+' 粮，否则本城连续月数清零。',
        name+' stores '+c.grain+' grain and needs '+3*pop(c)+' at month end to retain its streak.'),
      how:t('在民政展开十二月粮账的逐月收支，在最低余粮月份前调粮。','In City, open Monthly figures under the 12-month outlook. Import grain before the lowest month.')})
  }
  return out
}
