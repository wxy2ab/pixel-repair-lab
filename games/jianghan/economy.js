import { D, army, civ, pop, level, cities, around, cityName, tr, esc } from './core.js';
import { panel, num, btn } from './ui.js';
import { offered } from './trade.js';
import {
  workshops, limits, production, targets, foodForecast, priority, quote, buildingRow,
  techProblems, availableLabor, monthOf, jobIds, taxTable, rationTable, fixed, buildKeys, technologies,
} from './economy-model.js';

export * from './economy-model.js';
import {studyCost} from './locality.js';
import {miniature} from './skyline.js';
import {icon} from './icons.js';

const {floor,ceil,min,max} = Math;
// The stat labels here use the same units as the slot and recruitment tables.
const techEffects = {
  cropPct: ['农收', 'Harvest', '%'], taxPct: ['实收税额', 'Tax yield', '%'],
  craftPct: ['工坊产量', 'Craft yield', '%'], goodsPct: ['织造产量', 'Goods yield', '%'],
  woodStonePct: ['木石产量', 'Wood / stone', '%'], grainCapacity: ['每城粮仓', 'Grain storage', ''],
  researchPerCity: ['每城月研究', 'Study per city', ''], healthTarget: ['健康目标', 'Health target', ''],
  orderTarget: ['治安目标', 'Order target', ''], approvalTarget: ['民心目标', 'Approval target', ''],
};
const craftNames = {
  mixed: ['均衡', 'Mixed'], timber: ['伐木', 'Timber'], quarry: ['采石', 'Quarry'], goods: ['织造', 'Weave'],
};
const duties = {
  relief: ['赈济', 'Relief'], normal: ['安民', 'Civil'], trade: ['兴商', 'Trade'], front: ['边防', 'Border'],
};
function buildingEffect(row, t) {
  const n = row.level;
  switch (row.id === 'dock' && n > 1 ? row.branch : row.id) {
    case 'hall': return t('可用地块', 'Lots') + ' ' + (2*n+1);
    case 'housing': return t('可容户数', 'Housing') + ' ' + [900,1200,1600,2000][n];
    case 'granary': return t('可存粮', 'Storage') + ' ' + [12000,18000,26000,36000][n];
    case 'farm': return t('农户上限', 'Farmers') + ' ' + [450,600,750,900][n];
    case 'market': return t('商户上限', 'Traders') + ' ' + [0,120,200,280][n];
    case 'works': return t('工户上限', 'Artisans') + ' ' + [100,150,200,250][n];
    case 'barracks': return t('月征上限', 'Levy limit') + ' ' + [0,40,60,80][n];
    case 'wall': return t('门减伤', 'Gate armor') + ' ' + n*10 + '% · ' + t('箭伤', 'Arrows') + ' ' + n*100;
    case 'canal': return t('旱涝减产', 'Flood / drought loss') + ' −' + n*10 + '%';
    case 'clinic': return t('健康目标', 'Health target') + ' +' + n*5;
    case 'academy': return t('月研究', 'Monthly study') + ' +' + n*2;
    case 'tavern': return t('登庸分', 'Persuasion') + ' +' + n*8;
    case 'dock': return t('运力 +100，升级可选专精', 'Water +100, upgrade for specialty');
    case 'commercial': return t('始发水运费', 'Shipping fee') + ' −' + (n-1)*20 + '%';
    case 'transport': return t('额外水运力', 'Bonus freight') + ' +' + (n-1)*300;
    case 'fish': return t('水路畅通月粮', 'Open water yield') + ' +' + (n===2?90:150);
    case 'navy': return n===2?t('可训练水军', 'Naval training'):t('每十水军省 3 木', 'Save 3 wood per 10 marines');
    case 'recruit': return t('编训槽', 'Training slots') + ' ' + (n+1);
    case 'drill': return t('开战士气', 'Morale') + ' +' + n*3;
    case 'stable': return [null,t('可训练骑兵','Train cavalry'),t('每骑省 1 文','Save 1 per rider'),t('骑兵工期 −1 月','Horse training −1 mo.')][n];
    case 'armory': return [null,t('可训练弩兵','Train crossbows'),t('可造攻城器械','Build siege engines'),t('弩兵、器械工期 −1 月','Siege & crossbow −1 mo.')][n];
    case 'watch': return t('治安目标','Order target') + ' +' + n*5;
  }
}
const jobNames = {
  farm:['农','Farm'], work:['工','Craft'], merchant:['商','Trade'], labor:['役','Labor'],
};

const resourceNames = {
  cash:['文','Cash'], wood:['木','Wood'], stone:['石','Stone'], iron:['铁','Iron'],
  horse:['马','Horses'], goods:['货','Goods'], grain:['粮','Grain'], labor:['役','Labor'],
};

const categories = {
  all:['全部','All'], civil:['民生','Civil'], defence:['军备','Military'], water:['水运','Ports'],
};
const military = new Set(['barracks','wall','recruit','drill','stable','armory']);
const shortMonth = (t,turn) => t('第' + ceil(turn/12)+'年'+monthOf(turn)+'月', 'Y'+ceil(turn/12)+' M'+monthOf(turn));
const signed = n => (n>0?'+':'')+num(n);
const act = (label,command,style='') => btn(label,'economy:'+command,style);
const inactive = label => `<button type="button" disabled>${label}</button>`;
const pill = (label,command,on) => act(label,command,on?'active':'');
const textOf = (t,row) => t(row.zh,row.en);
const metric = (label,value,color='') =>
  `<span class="ec-metric"><small>${label}</small><strong class="${color}">${value}</strong></span>`;
const hint = (text,style='') => `<div class="ec-hint ${style}">${text}</div>`;
const line = (left,right) => `<div class="ec-line">${left}${right}</div>`;
const rowOf = parts => `<div class="row">${parts.join('')}</div>`;

function transferAmount(s,c,local,to) {
  const from = local.source || 'labor';
  const pool = from === 'labor' ? availableLabor(c) : c[from];
  const room = to === 'labor' ? pool : limits(s,c)[to]-c[to];
  return max(0,min(pool,room,local.step || 10));
}

function jobsPanel(s,c,t,local,prod) {
  const caps=limits(s,c), source=local.source||'labor', step=local.step||10;
  const names = {
    farm:t('农田','fields'), work:t('工坊','workshop'), merchant:t('集市','market')
  };
  const details = {
    farm:t('田账','Crops')+' +'+num(prod.contribution),
    work:t('木石货','Output')+' +'+num(prod.wood+prod.stone+prod.goods),
    merchant:t('商税基','Levy')+' +'+(c.tax==='exempt'?0:c.merchant),
    labor:t('可用','Free')+' '+num(availableLabor(c)),
  };
  const roles = jobIds.map(k=>{
    const now=c[k], cap=caps[k];
    const label = t(...jobNames[k]);
    const amount = transferAmount(s,c,local,k);
    const button = k===source ? `<b class="ec-source">${t('调出','Source')}</b>` :
      amount ? act('+'+amount,'shift:'+k,'ec-plus') : inactive(cap===now?t('已满','Full'):t('无余','None'));
    return `<div class="ec-job ${source===k?'is-source':''}">
      ${pill(label,'source:'+k,source===k)}
      <div class="ec-job-values">
        <b>${now}</b> <small>/ ${cap ?? '∞'}</small>
        <span class="ec-bar"><i style="width:${min(100,100*now/(cap||civ(c)||1))}%"></i></span>
      </div>
      <small>${now===cap?t('扩建'+names[k],'Expand '+names[k]):details[k]}</small>${button}
    </div>`;
  }).join('');
  const restore = c.manualOrders.jobs && civ(c)===civ(c.baseline.jobs)
    ? act(t('恢复月初','Restore jobs'),'restore') : '';
  return panel(t('四业调配','Households') + ' · ' + civ(c) + t(' 户',' civilian'),
    line(`<span>${t('每次调拨','Move')}</span>`,rowOf([1,10,50,9999].map(n=>pill(n===9999?t('最大','Max'):n,'step:'+n,step===n)))) +
    `<div class="ec-jobs">${roles}</div>` +
    line(hint(t('点左侧选调出职业，再点 + 调入。','Select a job on the left, then use + to move homes.')),restore));
}

function grainPanel(s,c,t,prod,plan) {
  const H=pop(c), rows=plan.rows, highest=max(1,2*H,...rows.map(x=>x.grain));
  const lowest = rows.find(r=>r.grain===plan.min);
  const first=rows.find(r=>r.month===5), last=rows.find(r=>r.month===9);
  const cols = rows.map(r=>{
    const status = r.grain<2*H?'short':r.harvest?'ready':'';
    const desc = shortMonth(t,r.turn)+' · '+t('余粮 ','Stock ')+num(r.grain)+' · '+t('收成 ','Harvest ')+num(r.harvest);
    return `<span class="ec-col ${status}" title="${esc(desc)}" aria-label="${esc(desc)}">
      <i style="height:${max(2,r.grain/highest*100)}%"></i><small>${r.month}</small></span>`;
  }).join('');
  const safety = plan.safe?t('粮足','Safe'):t('差 ','Short ')+num(plan.shortBy);
  const ledger = rows.map(r=>`<span>${shortMonth(t,r.turn)}</span><span>${r.farm}</span><span>${num(r.harvest)}</span><span class="${r.grain<2*H?'bad':''}">${num(r.grain)}</span>`).join('');
  return panel(t('十二月粮账','12-month outlook'),
    `<div class="ec-measures">
      ${metric(t('存粮','Stock'),num(c.grain),'gold')}
      ${metric(t('五月夏收','M5 harvest'),num(first.harvest))}
      ${metric(t('九月秋收','M9 harvest'),num(last.harvest))}
    </div>
    <div class="ec-chart" role="img" aria-label="${t('各月末粮食预测','Monthly closing grain')}">
      <span class="ec-threshold" style="bottom:${2*H/highest*100}%"></span>${cols}
    </div>` +
    line(`<span>${t('最低 ','Low ')}${lowest.month}${t('月',' mo.')} · <b>${num(plan.min)}</b></span>`,
      `<b class="${plan.safe?'good':'bad'}">${safety}</b>`) +
    hint(t('每月军民足食需 '+num(H)+'，虚线为两月口粮。暂不计据点、商运与渔获。',
      'Full rations cost '+num(H)+'/mo. Dashed line = two months. Excludes outposts, shipping and fish.')) +
    `<details><summary>${t('逐月收支','Monthly figures')} · ${t('待收','In fields')} ${num(c.crop)} ${signed(prod.contribution)}</summary>
      ${hint(t('每月月末至少留 '+num(2*H)+' 粮，末月留 '+num(plan.target)+' 粮。只计已预告天气、现有设施与科技。',
        'Keep '+num(2*H)+' grain monthly, '+num(plan.target)+' at the end. Includes announced weather and current upgrades.'))}
      <div class="ec-table"><small>${t('月份','Date')}</small><small>${t('农户','Farm')}</small><small>${t('入仓','Harvest')}</small><small>${t('月末粮','Stock')}</small>${ledger}</div>
    </details>`);
}

function cityPolicy(s,c,t,prod) {
  const aims=targets(s,c), f=s.factions[c.owner];
  const norm=ceil(civ(c)*rationTable.get(c.ration).ration/100);
  const taxLabel = id=>textOf(t,taxTable.get(id))+' '+taxTable.get(id).levy+'%';
  const foodLabel = id=>t(rationTable.get(id).zh,{full:'Full',short:'Reduced',crisis:'Restricted'}[id])+' '+rationTable.get(id).ration+'%';
  const choices=(label,field,ids,fmt,help)=>
    `<div class="ec-policy"><b>${label}</b>${rowOf([...ids].map(k=>pill(fmt(k),'policy:'+field+':'+k,c[field]===k)))}${hint(help)}</div>`;
  const gains = ['wood','stone','goods'].map(k=>t(...resourceNames[k])+' +'+prod[k]).join(' · ');
  return panel(t('本城政令','City decrees'),
    `<div class="ec-measures ec-conditions">${
      [['approval','民心','Approval'],['order','治安','Order'],['health','健康','Health']].map(([key,zh,en])=>
        metric(t(zh,en)+' → '+t('目标','target'),c[key]+' → '+aims[key], c[key]<40?'bad':'' )).join('')}
    </div>` +
    choices(t('征税','Tax'),'tax',taxTable.keys(),taxLabel,
      t('税基 '+prod.taxBase+'，加成 '+signed(prod.taxBonus)+'%，本月税收 '+prod.tax+' 文。',
        'Base '+prod.taxBase+' · bonus '+signed(prod.taxBonus)+'% · income '+prod.tax))+
    choices(t('民粮','Rations'),'ration',rationTable.keys(),foodLabel,
      t('民粮 '+num(norm)+'，另付军粮 '+army(c)+'。','Civilian '+num(norm)+' and army '+army(c)+'. ')+
      (norm<civ(c)?t('减配会损失民心、治安与健康。','Cuts lower approval, order and health.') : '')) +
    choices(t('工法','Craft'),'craft',Object.keys(workshops),id=>t(...craftNames[id]),gains) +
    line(pill(t('接纳流民','Accept refugees')+' · '+(c.welcome?t('开','On'):t('关','Off')), 'policy:welcome:'+(!c.welcome),c.welcome),
      btn(t('商路调粮','Ship grain'),'tab:trade')) +
    (c.foodGap ? hint(t('上月缺 '+c.foodGap+' 粮，已连续减配 '+c.hunger+' 月。可调粮、减征或增派农户。',
      'Short '+c.foodGap+' last month, '+c.hunger+' months below full rations. Import grain or assign farmers.'),'bad'):'') +
    (f.cash<army(c)?hint(t('国库不足本城月饷。','Treasury below monthly garrison payroll.'),'bad'):''));
}

function storePanel(s,c,t,prod) {
  const caps = limits(s,c);
  const products = D.market.map(({item,cap0})=>{
    const canSell=c.market?offered(c,item):0;
    const output=item==='grain' ? prod.harvest+prod.fish : prod[item]||0;
    return `<span>${t(...resourceNames[item])}</span><span>${num(c[item])} / ${num(item==='grain'?caps.grain:cap0)}</span>
      <span class="good">${output?'+'+num(output):'—'}</span><span>${num(canSell)}</span>`;
  }).join('');
  const sum = list => list.reduce((v,x)=>v+x.n,0);
  let moves='';
  for (const target of around(s,c.id)) {
    if (target.owner!==c.owner || civ(target)>=200 || civ(c)<=200) continue;
    const maximum=min(50,civ(c)-200,floor(c.grain/3),limits(s,target).housing-pop(target));
    if (maximum<=0) continue;
    moves+=line(`<span>${t('移户至 ','Resettle in ')}${cityName(s,target.id)}</span>`,
      rowOf([...new Set([1,min(10,maximum),maximum])].map(n=>act(n+t(' 户',' homes')+' · '+n*3+t(' 粮',' grain'),'move:'+target.id+':'+n))));
  }
  return panel(t('户籍与仓廪','Registers & stores'),
    line(`<b>${t('户籍','Population')} ${num(pop(c))} / ${num(caps.housing)}</b>`,
      `<span>${t('军户','Military')} ${army(c)}</span>`)+
    hint(t('实兵 '+Object.values(c.troops).reduce((x,y)=>x+y,0)+' · 预备 '+c.reserve+' · 在训 '+sum(c.training)+' · 新征 '+c.recruits+' · 伤兵 '+sum(c.wounded),
      'Active '+(army(c)-c.reserve-c.recruits-sum(c.training)-sum(c.wounded))+' · Reserve '+c.reserve+' · Training '+sum(c.training)+' · Draft '+c.recruits+' · Wounded '+sum(c.wounded)))+
    (pop(c)>caps.housing?hint(t('住房不足，居民将出逃。','Overcrowding will force families to flee.'),'bad'):'')+
    `<div class="ec-table"><small>${t('品类','Stock')}</small><small>${t('存量 / 上限','Stored / cap')}</small><small>${t('自产','Made')}</small><small>${t('可售','Sell')}</small>${products}</div>` +
    hint(t('铁、马依靠据点与贸易补充。','Acquire iron and horses from outposts and trade.'))+moves);
}

function delegation(s,c,t) {
  const name=priority(s,c);
  const details={
    relief:['上月断粮或余粮不足三月','Recent shortfall or under three months of food'],
    front:['邻国交战或本城备战','Hostile frontier or preparing to march'],
    trade:['兴商路线且足粮五月','Commerce goal and five months of food'],
    normal:['储粮稳定，安民先行','No emergency, civil works take priority'],
  };
  const controls = [['jobs','分工','Jobs'],['policy','政令','Decrees'],['projects','营建','Building']].map(([key,zh,en])=>
    pill((c.auto && c.manage[key]?'✓ ':'')+t(zh,en),'manage:'+key,c.auto && c.manage[key]));
  const harvest = auto=>foodForecast(s,c,{auto}).rows.find(r=>r.month===9).harvest;
  const diff=harvest(true)-harvest(false);
  return panel(t('太守委任','Delegation'),
    line(rowOf(controls),act(c.auto?t('收回委任','Revoke'):t('全部委任','Delegate all'),'manage:all'))+
    hint(t(...duties[name])+' · '+t(...details[name])+' · '+t('委任分工后秋收 ','Automated autumn harvest ')+signed(diff)+
      t('。本月手令优先。',' vs. current. Manual orders take priority.')));
}

function cityPanel(s,c,t,local) {
  const prod=production(s,c), plan=foodForecast(s,c);
  return `<div class="ec-pair">${jobsPanel(s,c,t,local,prod)}${grainPanel(s,c,t,prod,plan)}
    ${cityPolicy(s,c,t,prod)}${storePanel(s,c,t,prod)}</div>`+delegation(s,c,t);
}

function price(row,t,workers=true) {
  const keys = ['cash','wood','stone','iron'];
  if (workers) keys.push('labor');
  return keys.filter(k=>row[k]).map(k=>num(row[k])+t(...resourceNames[k])).join(' · ') || t('无支出','Free');
}

function projectName(t,p,c) {
  if (p.mode==='fort') return t('整修城防','Fortify');
  if (p.mode==='build') return textOf(t,p);
  return (p.mode==='remove'? t('拆除','Remove ') : t('修复','Repair ')) + textOf(t,buildingRow(c,p.id));
}

function workPanel(s,c,t,local) {
  const p=c.project, f=s.factions[c.owner], cap=limits(s,c);
  const status=p ? (p.paused?t('已暂停','Paused'):t('施工中','Underway')) : t('施工队待命','Crew available');
  const supplies = ['cash','wood','stone','iron','labor'].map(k=>
    metric(t(...resourceNames[k]),num(k==='cash'?f.cash:k==='labor'?availableLabor(c):c[k]))).join('');
  let body=`<div class="ec-measures">${supplies}</div>`;
  if (p) {
    const cancel = local.confirm === 'cancel:'+c.id;
    body+=line(`<strong class="gold">${projectName(t,p,c)} · ${p.months-p.left}/${p.months}</strong>`,rowOf([
      act(p.paused?t('复工','Resume'):t('暂停','Pause'),'project:'+(p.paused?'resume':'pause')),
      act(cancel?t('保留','Keep'):t('取消工程','Cancel'),'confirm:'+(cancel?'':'cancel:'+c.id),'danger'),
    ]));
    body+=`<span class="ec-bar"><i style="width:${(p.months-p.left)/p.months*100}%"></i></span>`+
      hint(shortMonth(t,p.started)+t('开工',' started')+' · '+p.labor+t('役',' workers')+' · '+
        (p.paused?t('复工后还需 '+p.left+' 月',p.left+' mo. after resuming'):shortMonth(t,s.month+p.left)+t('启用',' opens')));
    if (cancel) body+=line(hint(t('取消后不返还 ','Forfeit ')+price(p,t,false),'bad'),
      act(t('确认取消','Confirm cancellation'),'project:cancel','danger'));
  }
  const lots=Array.from({length:7},(_,i)=>{
    const n=i+1, name=Object.keys(c.lots).find(k=>c.lots[k]===n);
    if (n>cap.lots) return inactive(t('衙'+(n<=5?2:3)+'级','Office '+(n<=5?2:3)));
    if (name) return act(n+' '+textOf(t,buildingRow(c,name)),'inspect:'+name,local.building===name?'active':'');
    if (p?.slot===n) return inactive(n+' '+textOf(t,p));
    return pill(n+' '+t('空地','Open'),'lot:'+n,local.lot===n);
  });
  body+=`<div class="ec-lots">${lots.join('')}</div>`+hint(t(
    '用地 '+cap.used+'/'+cap.lots+'，新建默认使用首块空地。工程完结的次月生效。',
    cap.used+'/'+cap.lots+' lots. New buildings use the first free lot unless selected. Effects begin the month after completion.'));
  return panel(status+btn(icon('city',17)+t('城池变迁','City growth'),'tab:skyline','push'),body);
}

function buildingCard(s,c,t,local,id,mode='build',branch='-') {
  const now=buildingRow(c,id), actual=level(c,id);
  const damaged=c.damaged.includes(id);
  const q=quote(s,c,id,mode,branch);
  const fort=mode==='fort', repair=mode==='repair', done=mode==='build' && !q.level;
  const title=fort?t('整修城防','Fortify'):textOf(t,q.level?q:now);
  const number=fort?c.wall+'/100':t((q.level || now.level)+' 级','Lv '+(q.level || now.level));
  const label=fort?t('整修','Fortify'):repair?t('修复','Repair'):now?t('升级','Upgrade'):t('新建','Build');
  const before=now && !fort ? textOf(t,now)+' · '+(actual?buildingEffect({...now,level:actual},t):t('停用','Inactive')) : '';
  const benefit = fort ? t('城防耐久','Integrity')+' '+c.wall+' → '+min(100,c.wall+20)+' · '+t('门减伤','Armor')+' '+10*actual+'%'
    : (done||repair) ? buildingEffect(now,t) : buildingEffect(q,t);
  const change=now && !done && mode==='build' ? miniature(id,now.level,now.branch,'previous')+icon('next',13) : '';
  const drawing=miniature(id,q.level||now?.level,q.branch||now?.branch);
  let body=line(`<div class="build-sketch">${change}${drawing}<b>${title}</b></div>`,`<span class="ec-rank">${number}</span>`) +
    `<strong class="ec-benefit">${benefit}</strong>`;
  if (before && !done) body+=hint((damaged?t('受损','Damaged'):t('当前','Current'))+' · '+before);
  if (!done) {
    body+=hint(price(q,t),'ec-price');
    body+=line(`<span>${q.months}${t('月',' mo.')} · ${shortMonth(t,s.month+q.months)}${t('启用',' opens')}</span>`,
      q.problems.length ? inactive(label) : act(label,'start:'+mode+':'+id+':'+branch,'primary'));
    if (q.problems.length) body+=hint(q.problems.join(' · '),'bad');
  } else body+=hint(t('已满级','Maximum level'));
  if (now && !fixed.has(id) && !c.project && (branch==='-' || branch==='commercial' || branch===c.port)) {
    const remove=quote(s,c,id,'remove');
    const selected=local.confirm==='remove:'+c.id+':'+id;
    body+=line(hint(remove.problems.join(' · ') || t('拆除需 20 役，1 月','Remove · 20 workers, 1 mo.')),
      remove.problems.length ? inactive(t('拆除','Remove')) : act(selected?t('保留','Keep'):t('拆除','Remove'),
        'confirm:'+(selected?'':'remove:'+c.id+':'+id),'danger'));
    if (selected) {
      const invested={cash:0,wood:0,stone:0,iron:0};
      for (const item of D.buildings.filter(b=>b.id===id && b.level<=now.level && (b.branch==='-' || b.branch===now.branch))) {
        for (const key of Object.keys(invested)) invested[key]+=item[key];
      }
      body+=hint(t('拆除整栋，原造价不返还。','Entire building removed without refund. ')+price(invested,t,false),'bad')+
        act(t('确认拆除','Confirm removal'),'start:remove:'+id+':-','danger');
    }
  }
  return `<article class="ec-card ${damaged?'ec-broken':''}">${body}</article>`;
}

function builds(s,c,t,local) {
  const category=local.category||'all', selected=local.building;
  const filters=Object.keys(categories).map(k=>pill(t(...categories[k]),'filter:'+k,!selected && category===k));
  const cards=[];
  for (const id of buildKeys) {
    const kind=military.has(id)?'defence':id==='dock'?'water':'civil';
    if (selected ? id!==selected : category!=='all' && kind!==category) continue;
    if (id==='wall') cards.push(buildingCard(s,c,t,local,id,'fort'));
    if (c.damaged.includes(id)) cards.push(buildingCard(s,c,t,local,id,'repair'));
    else if (id==='dock' && c.buildings.dock===1) {
      for (const port of ['commercial','transport','fish','navy']) cards.push(buildingCard(s,c,t,local,id,'build',port));
    } else cards.push(buildingCard(s,c,t,local,id,'build',id==='dock' && c.port?c.port:'-'));
  }
  return workPanel(s,c,t,local)+line(rowOf(filters),btn(t('调配役户','Assign labor'),'tab:city'))+
    `<div class="ec-cards">${cards.join('')}</div>`;
}

function techPanel(s,c,t) {
  const f=s.factions[c.owner], realm=cities(s,c.owner);
  const rate=realm.reduce((sum,city)=>sum+production(s,city).research,0);
  const header=panel(t('学府 · 全境共享','Research · realm-wide'),
    `<div class="ec-measures">${metric(t('研究点','Points'),num(f.science)+' / 999','gold')}
    ${metric(t('月增','Monthly'),'+'+num(rate),'good')}${metric(t('已成','Mastered'),f.tech.length+' / '+D.tech.length)}
    ${metric(t('国库','Treasury'),num(f.cash))}</div>`+
    line(hint(f.studying ? textOf(t,technologies.get(f.studying))+t(' · 下月生效',' active next month') :
      t('每月可研一项，次月各城生效。每城每月贡献 2 点，书院每级另加 2 点。','One discovery per month, active next month. Each city and each academy level produce 2 points.')),
      pill(t('委任研究','Auto study')+' · '+(f.autoTech?t('开','On'):t('关','Off')),'manage:tech',f.autoTech)));
  const tiers = [[0,'基础','Foundation'],[1,'进阶','Advanced'],[2,'集成','Mastery']].map(([i,zh,en])=>{
    const cards=D.tech.slice(4*i,4*i+4).map(tech=>{
      const r=studyCost(c,tech);
      const learned=f.tech.includes(r.id), active=f.studying===r.id;
      const problems=techProblems(s,f,r), missing=max(0,r.points-f.science);
      const due = !missing ? t('点数已足','Ready points') : rate ? shortMonth(t,s.month+ceil(missing/rate))+t('攒足',' funded') : t('研究停滞','No progress');
      const [zhLabel,enLabel,unit]=techEffects[r.effect];
      const requires = r.requires==='-' ? '' : r.requires.split('|').map(key=>
        `<span class="${f.tech.includes(key)?'good':''}">${textOf(t,technologies.get(key))}</span>`).join(' ＋ ');
      const effect=t(zhLabel,enLabel)+' +'+r.add+unit;
      let content=`<strong>${textOf(t,r)}</strong><span class="ec-benefit">${effect}</span>`;
      if (r.local) content+=hint(t('本城专长 · 点数七五折，费用八折','Local school · 25% fewer points and 20% less cash'),'good');
      if (requires) content+=hint('↑ '+requires);
      if (learned || active) content+=hint(learned?t('已掌握','Mastered'):t('下月生效','Active next month'),'good');
      else {
        content+=hint(r.points+t(' 点',' pts')+' · '+r.cash+t(' 文',' cash'),'ec-price');
        content+=line(`<span>${due}</span>`,problems.length ? inactive(t('研究','Study')) : act(t('研究','Study'),'tech:'+r.id,'primary'));
        if (problems.length) content+=hint(problems.join(' · '));
      }
      return `<article class="ec-card ${learned?'ec-done':''}">${content}</article>`;
    }).join('');
    return `<div class="ec-tier"><h4>${t(zh,en)}</h4><div class="ec-cards">${cards}</div></div>`;
  });
  return header+tiers.join('');
}

export function view(s,cid,tab,local={}) {
  const c=s.cities[cid], t=(zh,en)=>tr(s,zh,en);
  if (!c || c.owner!==s.player) {
    return panel(t('不在治下','Outside your realm'),t('请选择己方城池办理政务。','Select a city you govern.'));
  }
  const content = tab==='tech'?techPanel(s,c,t):tab==='build'?builds(s,c,t,local):cityPanel(s,c,t,local);
  return `<div class="econ">${content}</div>`;
}

export function action(s,cid,tab,local,command,send) {
  const c=s.cities[cid];
  if (!c || c.owner!==s.player) return;
  const [,kind,a,b,branch]=command.split(':');
  const issue=(k,args)=>send({type:'economy.'+k,city:cid,...args});
  switch (kind) {
    case 'manage': return issue(kind,{field:a});
    case 'policy': return issue(kind,{field:a,value:a==='welcome'?b==='true':b});
    case 'source': local.source=a; return;
    case 'step': local.step=Number(a); return;
    case 'shift': {
      const from=local.source||'labor', n=transferAmount(s,c,local,a);
      const jobs=Object.fromEntries(jobIds.map(k=>[k,c[k]]));
      if (!n || from===a) return;
      jobs[from]-=n;
      jobs[a]+=n;
      return issue('jobs',jobs);
    }
    case 'restore': return issue('jobs',c.baseline.jobs);
    case 'move': return issue(kind,{to:a,n:Number(b)});
    case 'filter': Object.assign(local,{building:'',category:a,confirm:''}); return;
    case 'inspect': Object.assign(local,{building:a,confirm:''}); return;
    case 'lot': Object.assign(local,{lot:local.lot===Number(a)?0:Number(a),building:'',confirm:''}); return;
    case 'start': {
      const args={mode:a,id:b,branch};
      if (a==='build' && !c.buildings[b] && local.lot && local.lot<=limits(s,c).lots && !Object.values(c.lots).includes(local.lot)) args.slot=local.lot;
      local.confirm='';
      local.lot=0;
      return issue('build',args);
    }
    case 'confirm': local.confirm=command.split(':').slice(2).join(':'); return;
    case 'project': local.confirm=''; return issue(kind,{mode:a});
    case 'tech': return issue(kind,{id:a});
  }
}
