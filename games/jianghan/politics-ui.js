
import { D, cities, around, edge, hostile, civ, tr, pair, esc, cityName, factionName, personName } from './core.js';
import { btn, panel, stat, num, portrait } from './ui.js';
import { stats, holders, court, goods, treaties, affinity, willing, support } from './politics-shared.js';
import { quote, routes, offered } from './trade.js';
import { recruitQuote, friendship } from './politics-officers.js';
import { envoy, score, unavailable, refusal } from './politics-diplomacy.js';
import { biography, featured, chronicles, letter } from './heroes.js';

const select=(title,field,items,value)=>`<label>${title}<select data-change="politics:set:${field}">${items.map(([id,v])=>
  `<option value="${esc(id)}"${id===value?' selected':''}>${esc(v)}</option>`).join('')}</select></label>`;
const number=(title,field,value,min=1)=>`<label>${title}<input type="number" inputmode="numeric" min="${min}" value="${esc(value)}" data-change="politics:num:${field}"></label>`;
const doBtn=(label,act,style='')=>btn(label,'politics:'+act,style);
const box=body=>`<div class="pol-card">${body}</div>`;
const note=(message,bad=false)=>`<div class="pol-note ${bad?'bad':'muted'}">${message}</div>`;
const row=(...pieces)=>`<div class="row">${pieces.join('')}</div>`;
const names=(s,what)=>Object.fromEntries(Object.entries(what).map(([k,v])=>[k,tr(s,...v)]));
const translated=(s,x)=>tr(s,x.zh,x.en);
const roleNames=s=>names(s,{governor:['太守','Governor'],general:['驻将','General'],idle:['待命','Idle'],free:['在野','Free'],field:['出征','In field'],captive:['被俘','Captive']});
const talents={
  trade:['商谈 · 通商、过境 +8','Trade envoy · +8 to trade and transit'],
  peace:['调停 · 停战 +12，赎回关系 +2','Mediator · +12 to ceasefire, +2 to relations on ransom'],
  accord:['会盟 · 结盟、拥立 +8','Coalition · +8 to alliances and endorsements'],
  mentor:['识人 · 任太守时登庸 +8','Mentor · +8 to recruitment as governor'],
  guard:['乡望 · 保有原籍时待命不减忠','Local ties · no idle penalty while homeland held'],
  marshal:['建功 · 领兵得胜另加 1 功绩','Field service · +1 extra merit on victory']
};
const ideals={
  harvest:['丰年 · 丰收且不缺粮','Harvest · ample yield without shortage'],
  craft:['兴业 · 所在城有工程建成','Builder · complete a construction project'],
  home:['守土 · 守住原籍城','Home · defend their hometown'],
  glory:['立功 · 领军攻胜','Glory · lead a successful attack'],
  peace:['和议 · 新签停战或结盟','Concord · new ceasefire or alliance']
};
// The public gazetteer discloses only immutable home towns and histories.
// The actual roster below it includes salaries, current posts and attributes.
function gazetteer(s,l,accessible) {
  const t=(zh,en)=>tr(s,zh,en);
  const towns=[...new Map(D.cities.map(c=>[c.county,t(c.region,c.county)])).entries()];
  const filter=l.district||'featured';
  const selectDistrict=select(t('查阅人物','Browse lives'),'district',[
    ['featured',t('列传人物','Story officers')+' · '+Object.keys(chronicles).length],
    ...towns,['world',t('全部人物','All lives')+' · '+D.officers.length]
  ],filter);
  const group=D.officers.filter(p=>filter==='world'||(filter==='featured'?featured(p.id):s.cities[p.home].county===filter));
  const selected=group.find(p=>p.id===l.reading)||group[0];
  const portraitList=group.map(p=>doBtn(portrait(p.id,36)+'<span>'+personName(s,p.id)+'</span>','set:reading:'+p.id,p.id===selected.id?'active':'')).join('');
  const tale=chronicles[selected.id];
  const intro=portrait(selected.id,88)+'<div><strong>'+personName(s,selected.id)+'</strong>'+
    note(t('原籍 ','Home ')+cityName(s,selected.home))+'<div class="gold">'+t(...talents[selected.talent])+'</div></div>';
  const contents=tale?panel(t('个人列传','Personal story'),tale.parts.map((x,i)=>
    '<p>'+(i+1)+' · '+t(...x.title)+'</p>').join('')+note(t('入仕后可收来信。首章答复三个月后，后续来信将随先前选择而变化。','Letters arrive after entering service. Your first reply shapes a follow-up three months later.'))):'';
  return '<div class="pol-split"><div>'+selectDistrict+'<div class="pol-roster pol-index">'+portraitList+'</div></div>'+
    '<div class="stack">'+box('<div class="pol-bio">'+intro+'</div><p class="pol-life">'+biography(s,selected.id)+'</p>'+
    (accessible.some(x=>x.id===selected.id)?doBtn(t('前往名册','View in roster'),'visit:'+selected.id):''))+contents+'</div></div>';
}

// The career log is capped. Keep all answered chapters readable even after
// the everyday entries that recorded those decisions have rolled off it.
function pastLetters(s,p,r){
  if(r?.first==null)return '';
  const t=(zh,en)=>tr(s,zh,en),parts=chronicles[p.id].parts;
  const entries=[r.first,r.second].map((pick,step)=>{
    if(pick==null)return '';
    const part=parts[step],month=step?r.secondMonth:r.firstMonth;
    const [zh,en]=part.options[pick];
    return '<h4>'+t('第 '+month+' 月','M'+month)+' · '+t(...part.title)+'</h4>'+
      '<p>'+t(...(step?part.body[r.first]:part.body))+'</p>'+note(t('答复 · ','Reply · ')+t(zh,en));
  }).join('');
  return '<details class="pol-past"><summary>'+t('重读往来书信','Read earlier letters')+'</summary>'+entries+'</details>';
}

function correspondence(s,p){
  if(!featured(p.id))return '';
  const t=(zh,en)=>tr(s,zh,en),r=s.heroes?.progress[p.id],msg=letter(s,p.id);
  if(msg){
    const actions=msg.options.map(({label,detail,affordable},i)=>{
      const inner='<strong>'+label+'</strong><small>'+detail+'</small>';
      return affordable?doBtn(inner,'hero:'+p.id+':'+msg.step+':'+i,'pol-reply'):
        '<button class="pol-reply" disabled>'+inner+'<small>'+t('物资不足','Insufficient supplies')+'</small></button>';
    }).join('');
    const expiry=msg.expires===s.month?t('本月最后期限','Final month'):t('含本月剩 ','Months left · ')+(msg.expires-s.month+1)+t(' 个月','');
    return '<section class="pol-letter"><small>'+personName(s,p.id)+' · '+t('来信 ','Letter ')+(msg.step+1)+' / 2　'+expiry+'</small>'+
      '<h3>'+msg.title+'</h3><p>'+msg.body+'</p><div class="pol-replies">'+actions+'</div>'+
      '<small>'+t('物资取自驻城及国库。到期未复，列传就此搁置。','Costs come from this city and the treasury. An unanswered letter closes this story.')+'</small></section>'+pastLetters(s,p,r);
  }
  if(!r)return p.role==='free'?note(t('此人有两章专属列传，登庸后可收到来信。','Two personal letters become available after hiring.')):'';
  const status=r.closed==='complete'?t('列传已完','Story complete'):r.closed?t('逾期搁置','Story closed'):
    r.next?t('下章最早于第 '+r.next+' 月送达','Next letter from month '+r.next):t('列传待启','Story pending');
  return note(status)+pastLetters(s,p,r);
}

function people(s,c,l) {
  const t=(zh,en)=>tr(s,zh,en), labels=roleNames(s), mine=s.player;
  const staff=court(s,mine);
  if(l.base!==c.id){ l.base=c.id; l.person=''; l.post=''; l.filter=''; l.library=false; }
  const accessible=Object.values(s.people).filter(p=>p.owner===mine||p.captor===mine||(p.role==='free'&&s.cities[p.city].owner===mine));
  const mail=(s.heroes?.active||[]).filter(x=>letter(s,x.id));
  const menu='<div class="row pol-tabs">'+doBtn(t('名册','Roster')+' '+accessible.length,'visit',l.library?'':'active')+
    doBtn(t('人物志','Lives')+' '+D.officers.length,'toggle:library',l.library?'active':'')+
    mail.map(x=>doBtn('✉ '+personName(s,x.id),'visit:'+x.id,'primary')).join('')+'</div>';
  if(l.library)return menu+gazetteer(s,l,accessible);
  if(!accessible.length) return menu+note(t('境内暂时无人可任。','No officers available.'));
  const groups={all:accessible,local:accessible.filter(p=>p.city===c.id),court:staff,free:accessible.filter(p=>p.role==='free'),featured:accessible.filter(p=>featured(p.id))};
  const labelsOf={all:t('全部','All'),local:t('本城','Local'),court:t('在仕','Serving'),free:t('在野','Free'),featured:t('列传','Featured')};
  const filter=groups[l.filter]?.length?l.filter:'all';
  const list=groups[filter];
  const scope=select(t('查找人才','Filter roster'),'filter',Object.entries(groups).filter(([,arr])=>arr.length).map(([id,arr])=>[id,labelsOf[id]+' · '+arr.length]),filter);
  const order=p=>Number(p.city!==c.id)*2+Number(p.role==='free');
  list.sort((a,b)=>order(a)-order(b));
  const p=list.find(x=>x.id===l.person)||list.find(x=>x.id===mail[0]?.id)||list[0];
  if(l.person!==p.id)l.post=p.city;
  l.person=p.id;
  const pos=x=>cityName(s,x.city)+' · '+labels[x.role];
  const rank=x=>x.busy?t('已派差','Assigned'):holders(x)?t('忠 ','Loyalty ')+x.loyalty:'';
  const roster=`<div class="pol-roster">${list.map(x=>doBtn(portrait(x.id,42)+
    `<span>${featured(x.id)?'<i class="pol-star">◆</i> ':''}${personName(s,x.id)}<small>${pos(x)}</small><small class="${x.loyalty<30?'bad':'gold'}">${rank(x)}</small></span>`,
    'set:person:'+x.id,x===p?'active':'')).join('')}</div>`;
  const attributes=t(['统率','武力','智谋','政治','魅力'],['Command','Might','Wisdom','Politics','Charm']);
  const partners=staff.filter(x=>x!==p&&x.city===p.city).map(x=>personName(s,x.id)+' '+friendship(s,x.id,p.id));
  const bio=`<div class="pol-bio">${portrait(p.id,96)}
    <div><strong>${personName(s,p.id)}</strong><span>${pos(p)}</span>
    <div>${t('原籍 ','Home ')+cityName(s,p.home)}　${rank(p)}</div>
    <div class="gold">${t(...talents[p.talent])}</div><div class="muted">${t(...ideals[p.ideal])}</div></div></div>
    <div class="pol-abilities">${stats.map((k,i)=>`<div>${attributes[i]}<b>${p[k]}</b><i style="--a:${p[k]}%"></i></div>`).join('')}</div>`
    +(partners.length?note(t('同城交情　','Local ties · ')+partners.join('　')):'')+
    '<p class="pol-life">'+biography(s,p.id)+'</p>';
  let manage='';
  if(p.role==='free') {
    const offered=[120,240,360].map(gift=>({gift,...recruitQuote(s,p,gift)})), r=offered[0];
    const breakdown=[
      [t('太守魅力','Charm'),r.charm],[t('民心','Approval'),r.approval],[t('酒馆','Tavern'),r.tavern],[t('引荐','Referral'),r.introduce],
      [t('识人','Mentor'),r.mentor],[t('乡荐','Local'),r.local]
    ].map(([k,v])=>k+' +'+v).join('　');
    manage=panel(t('登庸门槛 ','Recruitment threshold ')+r.threshold,note(breakdown)+
      (p.busy?note(t('已接聘，下月到任。','Hired. Joins next month.')):p.left+3>s.month?note(t('离职满三个月后可重聘。','Rehire after three months.')):row(
        ...offered.map(x=>doBtn(t('聘礼 ','Offer ')+x.gift+' · '+x.score+t(' 分',' pts'),'hire:'+p.id+':'+x.gift,x.score>=x.threshold?'primary':''))))+
      note(t('分数足够才扣聘礼，下月转为待命。','Only successful offers cost money. Starts idle next month.')));
  } else if(p.role==='captive') {
    manage=panel(t('俘虏','Captive'),row(
      t('扣押方 ','Held by ')+factionName(s,p.captor),
      p.captor===mine?doBtn(t('无偿释放','Release'),'release:'+p.id):doBtn(t('遣使赎回 · 300','Ransom · 300'),'letter:ransom:'+p.captor+':'+p.id,'primary')));
  } else {
    const homes=cities(s,mine).filter(x=>x.id===p.city||edge(p.city,x.id));
    if(!homes.some(x=>x.id===l.post)) l.post=p.city;
    const roles=['governor','general','idle'].filter(r=>r!==p.role || l.post!==p.city);
    const posts=p.busy?note(t('本月已有差遣。','Already assigned this month.')):
      select(t('调往','Post'),'post',homes.map(x=>[x.id,cityName(s,x.id)]),l.post)+
      roles.map(r=>{
        const target=s.cities[l.post], old=r!=='idle'&&s.people[target[r]];
        const fee=l.post===p.city?'':' · 40';
        return `<div class="pol-line"><span>${labels[r]}${r==='idle'?'':' · '+personName(s,old?.id)}</span>${row(
          doBtn((r==='idle'?t('转待命','Stand down'):t('任命','Appoint'))+fee,'assign:'+p.id+':'+r),
          old&&p.role!=='idle'?doBtn(t('对调','Swap')+(fee?' · 80':''),'swap:'+p.id+':'+r):'')}</div>`;
      }).join('')+note(t('下月到任。任命将原任转为待命，对调则两人换岗。','Transfers next month. Appointing displaces the incumbent. Swap exchanges both posts.'));
    manage=panel(t('职位与俸禄','Office and salary'),
      `<div class="pol-metrics">${stat(t('忠诚','Loyalty'),p.loyalty)}${stat(t('任期','Tenure'),p.months)}${stat(t('功绩','Merit'),p.merit+'/12')}${stat(t('晋阶','Rank'),p.rank)}</div>`+
      posts+row(p.award+3<=s.month && p.loyalty<=90?doBtn(t('赏赐 · 120　忠诚 +10','Reward · 120　Loyalty +10'),'reward:'+p.id,'primary'):'',
        p.role==='idle'&&!p.busy&&p.award!==s.month?doBtn(t('辞退 · 30','Dismiss · 30'),'dismiss:'+p.id,'danger'):''));
  }
  const history=[...p.history].reverse().map(e=>note(t('第 '+e.month+' 月','M'+e.month)+'　'+esc(translated(s,e))));
  const record=history.length?panel(t('履历','Career'),history.slice(0,5).join('')+(history.length>5?
    '<details><summary>'+t('更早的履历','Earlier entries')+'</summary>'+history.slice(5).join('')+'</details>':'')):'';
  return menu+`<div class="pol-split"><div>${panel(t('月俸 ','Payroll ')+staff.length*30,scope+roster)}</div>
    <div class="stack">${correspondence(s,p)}${box(bio)}${manage}${record}</div></div>`;
}


function letters(s) {
  const t=(zh,en)=>tr(s,zh,en), a=s.player;
  const messages=s.letters.filter(m=>m.a===a||m.b===a && m.month<s.month);
  const duties=s.duties.filter(d=>d.actor===a && !d.done);
  if(!messages.length&&!duties.length) return '';
  const received=messages.map(m=>{
    const inbound=m.b===a, b=inbound?m.a:m.b;
    const error=inbound?unavailable(s,b,a,m.kind,m,true):'';
    const target=m.target?' · '+(m.kind==='ransom'?personName(s,m.target):factionName(s,m.target)):'';
    const actions=inbound ? m.answer==null?row(
      error?note(error,true):doBtn(t('同意','Accept'),'reply:'+m.id+':yes','primary'),doBtn(t('拒绝','Decline'),'reply:'+m.id+':no')
    ):m.answer?t('已同意','Accepted'):t('已拒绝','Declined'):note(t('下月答复','Reply next month'));
    return `<div class="pol-line">${doBtn(factionName(s,b)+(inbound?' → ':' ← ')+translated(s,treaties[m.kind])+target,'set:other:'+b)}${actions}</div>`;
  });
  const help=duties.map(d=>box(row(t('盟友 ','Ally ')+factionName(s,d.ally),t('对敌 ','Enemy ')+factionName(s,d.enemy),
    t('余 ','Remaining ')+(d.due-s.month+1)+t(' 月',' months'),
    d.paid?t('已付援金','Aid sent'):d.campaign?'':doBtn(t('援金 · 300','Send aid · 300'),'help:'+d.id,'primary'))+
    note(t('派至少 40 实兵攻城或截运，可抵一份到期义务。','March 40+ troops in an assault or blockade to fulfil one pledge.'))));
  return panel(t('国书与承诺','Dispatches and obligations'),[...received,...help].join(''));
}

const treatyEffects={
  commerce:['次月起允许外贸。每月关系 +1，有签收则 +2。','External trade from the following month. +1 relations, +2 on delivery.'],
  passage:['商队借道，每经一座第三方城付 5 文。','Caravans pay 5 per transit city.'],
  alliance:['每月关系 +1。受袭可要求两月内派兵或支援 300 文。','+1 relations monthly. Defend each other with troops or 300.'],
  endorse:['对方支持我方参与郡议，盟约须同时有效。','Support in county ballots while allied.'],
  truce:['立即停战，关系至少回到 −20。','End the war and raise relations to at least −20.'],
  campaign:['双方三月内各派至少 40 人攻城或截运。','Each side must send 40+ troops within 3 months.'],
  accede:['独立城连同国库、名册与在建工程归入我方。','Add an independent city with its treasury, officers and projects.'],
  ransom:['赎回一名被俘的将领。','Return one captive.']
};
function diplomacy(s,cid,c,l) {
  const t=(zh,en)=>tr(s,zh,en), a=s.player, f=s.factions[a];
  const neighbours=around(s,c.id).map(x=>x.owner);
  const others=Object.keys(s.factions).filter(id=>id!==a&&s.factions[id].alive&&cities(s,id).length);
  if(!others.length) return note(t('九郡已归一。','All counties united.'));
  others.sort((x,y)=>Number(neighbours.includes(y))-Number(neighbours.includes(x))||affinity(s,a,y)-affinity(s,a,x));
  if(l.diplomaticBase!==cid) { l.other=s.cities[cid]?.owner; l.diplomaticBase=cid; }
  if(l.target) { l.other=l.target; delete l.target; }
  if(!others.includes(l.other)) l.other=others[0];
  const b=l.other, g=s.factions[b], r=s.deals[pair(a,b)];
  const opponent=x=>factionName(s,x)+(neighbours.includes(x)?' · '+t('邻境','Adjacent'):'')+
    (hostile(s,a,x)?' · '+t('交战','War'):'')+'　'+affinity(s,a,x);
  const gate=!!s.letters.find(m=>pair(m.a,m.b)===pair(a,b)), used=f.actions.includes(b)||f.actions.length>=2;
  const options=others.filter(k=>k!==b);
  if(!options.includes(l.third)) l.third=options.find(k=>hostile(s,a,k))||options[0];
  const hold=Object.values(s.people).find(x=>x.role==='captive'&&x.owner===a&&x.captor===b);
  const header=select(t('往来政体','Realm'),'other',others.map(x=>[x,opponent(x)]),b)+
    `<div class="pol-metrics">${stat(t('关系','Relations'),affinity(s,a,b))}${stat(t('对方信誉','Partner rep.'),g.rep)}
    ${stat(t('我方信誉','Our rep.'),f.rep)}${stat(t('剩余行动','Actions left'),2-f.actions.length+'/2')}</div>`+
    row(`<b class="${hostile(s,a,b)?'bad':'good'}">${hostile(s,a,b)?t('交战','At war'):t('和平','At peace')}</b>`,
      support(s,b)?t('拥立 ','Supports ')+factionName(s,support(s,b)):'',
      !used&&!gate&&!hostile(s,a,b)?(r?.gift+3>s.month?note(t('赠礼冷却 ','Gift in ')+(r.gift+3-s.month)+t(' 月',' mo.')):
      doBtn(t('赠礼 · 180　关系 +8','Gift · 180　Relations +8'),'gift:'+b,'primary')):'',
      !hostile(s,a,b)&&!used?doBtn(t('宣战','Declare war'),'war:'+b,'danger'):'')+
    (gate?note(t('文书待复，答复前不能追加提案。','A proposal awaits a reply.')):used?note(t('本月已向该政体发令或两次外交行动已用尽。','Already addressed this realm or out of actions.')):'');
  const external=options.length?panel(t('第三方','Third realm'),
    select(t('合攻或离间对象','Campaign or intrigue target'),'third',options.map(x=>[x,opponent(x)]),l.third)+
    row(doBtn(t('离间 · 240','Intrigue · 240'),'intrigue:'+b+':'+l.third),
      note(t('信誉 −4。智谋高出双方至少 5，使对方关系 −8，否则两家对我各 −10。','Reputation −4. Beat both by 5 wisdom for −8 relations between them, else lose 10 with each.')))):'';
  const records=Object.values(treaties).filter(v=>v.id==='ransom'?hold : hostile(s,a,b)?v.id==='truce':v.id!=='truce').map(v=>{
    const k=v.id, p=envoy(s,a,k), target=k==='ransom'?hold?.id:k==='campaign'?l.third:'';
    const active=willing(s,a,b,k);
    const months=active?r.until[k]-s.month+1:v.months;
    const error=unavailable(s,a,b,k,{target}), points=score(s,a,b,k,{target});
    const prediction=!error && refusal(s,{a,b,kind:k,target});
    const title=translated(s,v)+(target?' · '+(k==='ransom'?personName(s,target):factionName(s,target)):'');
    const allowCancel=active&&['commerce','alliance','passage','endorse'].includes(k);
    return box(`<div class="pol-line"><b class="${active?'good':'gold'}">${title}</b>${months?(active?t('还余 ','Active • '):'')+months+t(' 月',' mo.') : ''}</div>`+
      note(t(...treatyEffects[k]))+
      (error?note(error):note((p?personName(s,p.id):t('文吏','Clerk'))+' · '+(k==='ransom'?t('合法即同意','Automatic acceptance'):
        t('谈判分 ','Score ')+points+' / '+v.threshold)+(prediction?' · '+prediction:'　'+t('可达成','Likely accepted')),!!prediction))+
      row(!error&&!gate&&!used?doBtn((active?t('续约 · ','Renew · '):t('发函 · ','Propose · '))+v.fee,'letter:'+k+':'+b+':'+target,prediction?'':'primary'):'',
        allowCancel&&!used?doBtn(t('解约','Cancel pact'),'break:'+k+':'+b,'danger'):''));
  });
  const summary=Object.values(s.deals).filter(x=>(x.a===a||x.b===a) && Object.values(x.until).some(m=>m>=s.month)).map(x=>{
    const id=x.a===a?x.b:x.a;
    return doBtn(factionName(s,id)+'　'+Object.keys(x.until).filter(k=>x.until[k]>=s.month).map(k=>translated(s,treaties[k])+' '+(x.until[k]-s.month+1)).join(' · '),'set:other:'+id);
  });
  return `<div class="stack">${letters(s)}${panel(factionName(s,b),header)}
    ${panel(t('国书 · 次月回函','Proposals · reply next month'),`<div class="pol-duo">${records.join('')}</div>`+
      note(t('解约使信誉 −8、关系 −20。无约宣战信誉 −3，有约宣战 −15。','Cancelling a pact costs 8 reputation and 20 relations. Declaring war costs 3 reputation or 15 if breaking a pact.')))}
    ${external}${summary.length?panel(t('现行条约 · 剩余月数','Treaties · months remaining'),row(...summary)):''}</div>`;
}


function trade(s,c,l) {
  const t=(zh,en)=>tr(s,zh,en), a=s.player;
  if(l.market!==c.id) { l.market=c.id; l.from=''; l.road=''; l.protect=null; }
  const m=c.market, name=k=>translated(s,goods[k]);
  const k=l.item??='goods';
  const prices=D.market.map(({item})=>doBtn(
    `<span>${name(item)}</span><b>${num(m.price[item])}</b><small class="${c[item]<m.target[item]?'bad':'muted'}">${num(c[item])} / ${num(m.target[item])}</small>`,
    'set:item:'+item,k===item?'active':'')).join('');
  const header=panel(cityName(s,c.id)+t('行市 · 每百件文价',' market · prices per 100'),
    `<div class="pol-market">${prices}</div>`+note(t('下排为库存 / 目标。点货种比较三段路内的各城报价。','Stock / target below. Pick a commodity for offers within three legs.')));
  const quantity=l.qty??20, min=l.minimum??1, limit=l.limit||undefined;
  const suppliers=[];
  for (const x of Object.values(s.cities)) {
    const ways=routes(D.edges,x.id,c.id);
    if(!ways.length) continue;
    const own=x.owner===a, available=offered(x,k,own);
    const q=quote(s,{from:x.id,to:c.id,n:quantity,item:k,min,limit});
    const rank=q.error?(willing(s,a,x.owner,'commerce')||own?1e5:2e5)+x.market.price[k]:q.total/q.n;
    const label=cityName(s,x.id)+' · '+(own?t('调拨','Transfer'):num(x.market.price[k]))+
      '　'+t('可发 ','Avail. ')+num(available)+(q.error?'　×':'');
    suppliers.push({x,label,rank,ways,own,available});
  }
  suppliers.sort((x,y)=>x.rank-y.rank||x.x.id.localeCompare(y.x.id));
  const src=suppliers.find(v=>v.x.id===l.from)||suppliers[0];
  if(!src) return header;
  const from=l.from=src.x.id;
  const wayLabel=path=>path.cities.map(id=>cityName(s,id)).join(' → ');
  if(!src.ways.some(x=>x.id===l.road)) l.road='';
  const order={city:c.id,to:c.id,from,n:quantity,min,limit,item:k,repeat:!!l.repeat,path:l.road};
  const q=quote(s,order);
  const commit=q.error?box(note(q.error,true)+(!src.own&&!willing(s,a,src.x.owner,'commerce')?
    doBtn(t('发通商函 · 60','Propose trade · 60'),'letter:commerce:'+src.x.owner):btn(t('查看外交','Diplomacy'),'tab:diplomacy'))):
    box(`<b class="gold">${q.via.map(id=>cityName(s,id)).join(' → ')}</b>
    <div class="pol-metrics">${stat(t('发货','Units'),num(q.n))}${stat(t('货款','Price'),num(q.payment))}
    ${stat(t('运费','Freight'),num(q.freight))}${stat(t('总额','Total'),num(q.total))}</div>`+
    note(q.ids.join(' · ')+'　'+t('载重 ','Load ')+q.load+'/'+q.capacity+t('　含过路费 ',' · Tolls ')+q.tolls.length*5+
      t('　比本城估值',' · Cost vs local value ')+(q.total>q.value?'+':'')+(q.total-q.value))+
    (q.risk?note(t('途经交战地区，截运将损失两成货物，运费不退。','Wartime route. A blockade loses 20% of cargo and all freight.'),true):'')+
    (src.own&&k==='grain'&&src.x.grain-q.n<src.x.market.reserve.grain?note(t('发出后起运城将低于储粮线。','Origin will fall below its grain reserve.'),true):'')+
    row(doBtn(l.repeat?t('每月 · 开','Repeat · on'):t('每月 · 关','Repeat · off'),'toggle:repeat',l.repeat?'active':''),
      doBtn((src.own?t('调入 ','Transfer '):t('买入 ','Buy '))+q.n+' '+name(k),'buy','primary')));
  const requests=panel(t('采购与调拨','Purchase and transfer'),
    `<div class="stack">${select(t('起运城 · 每百件文价','Origin · price per 100'),'from',suppliers.map(u=>[u.x.id,u.label]),from)}
    ${select(t('路径','Route'),'road',[['',t('自动 · 优先足量，再比运费','Automatic · fill, then cost')],...src.ways.map(x=>[x.id,wayLabel(x)])],l.road)}
    <div class="pol-units">${number(t('期望件数','Quantity'),'qty',quantity)}${number(t('最少件数','Minimum'),'minimum',min)}
    ${number(t('限总价 · 0 不限','Limit · 0 none'),'limit',limit||0,0)}</div>${commit}</div>`);
  const sale=c.saleNext[k]||c.sale[k]||{}, reserve=l.protect??sale.min??0;
  const outlet=panel(name(k)+t(' · 本城外销',' · export policy'),
    `<div class="pol-metrics">${stat(t('可售','Supply'),num(offered(c,k)))}${stat(t('商队','Caravans'),m.slots)}
    ${stat(t('保有线','Reserve'),num(m.reserve[k]))}${stat(t('仓容','Capacity'),num(m.cap[k]))}</div>`+
    number(t('最低保有量 · 下月生效','Minimum on hand · from next month'),'protect',reserve,0)+
    row(doBtn(t('公开出售','List for sale'),'sell:on',sale.off?'':'active'),doBtn(t('保留自用','Hold'),'sell:off',sale.off?'active':''))+
    note(t('下月政策　','Next month · ')+(sale.off?t('不外销','No exports'):t('公开，至少留 ','Listed, keep ')+num(sale.min||0))));
  const count=Math.ceil(civ(c)/100), fairCount=10*m.level;
  const policy=panel(t('市政','Market policy'),
    row(doBtn(t('自动采购','Auto-buy')+(c.autoTrade?' ✓':''),'autoTrade',c.autoTrade?'active':''),
      doBtn(t('募商','Retail')+(c.retail?' ✓':''),'retail',c.retail?'active':''))+
    note(t('募商每月消耗 ','Retail uses ')+count+t(' 商品，收入 ',' goods for ')+count*12+t(' 文。',' per month.'))+
    (c.fair?note(t('本月已开集。','Fair booked.')):s.month%3?note(t('每季末可开集，消耗商品。','Hold a fair at quarter end.')):
      row(doBtn(t('便民集 · 10 商品换民心 +1','Civic fair · 10 goods, +1 approval'),'fair:people'),
        doBtn(t('行商集 · ','Market fair · ')+fairCount+t(' 商品换 ',' goods for ')+fairCount*(s.weather[c.id]?.fair?12:8),'fair:merchant'))));
  const recurring=s.standing.filter(o=>o.buyer===a);
  const book=recurring.length?panel(t('常设商单','Standing orders'),recurring.map(o=>`<div class="pol-line"><span>${cityName(s,o.from)} → ${cityName(s,o.to)}
    · ${name(o.item)} × ${o.n} ${o.failures>=3?t('已暂停','Paused'):''}</span>${doBtn(t('取消','Cancel'),'cancelTrade:'+o.orderId)}</div>`).join('')):'';
  const deals=s.tradeHistory.filter(x=>x.buyer===a||x.seller===a).slice(-6).reverse();
  return `<div class="stack">${header}<div class="pol-duo">${requests}<div class="stack">${outlet}${policy}</div></div>${book}
    ${deals.length?panel(t('最近外贸 · 有效成交','Recent trade · qualifying value'),deals.map(o=>`<div class="pol-line"><span>M${o.month}　${cityName(s,o.from)} → ${cityName(s,o.to)} · ${name(o.item)} × ${o.n}</span><b>${num(o.value)}</b></div>`).join('')):''}</div>`;
}

function home(s,cid) {
  return s.cities[cid]?.owner===s.player?s.cities[cid]:cities(s,s.player)[0];
}

export function view(s,cid,tab,local) {
  const c=home(s,cid);
  if(!c) return note(tr(s,'没有直辖城。','No cities under your control.'));
  const html=tab==='people'?people(s,c,local):tab==='trade'?trade(s,c,local):diplomacy(s,cid,c,local);
  return `<div class="pol-surface">${html}</div>`;
}

export function action(s,cid,tab,l,act,send,value) {
  const [,verb,x,y,z]=act.split(':'), c=home(s,cid);
  if(!c) return;
  const issue=(type,fields={})=>send({type:'politics.'+type,city:c.id,...fields});
  if(verb==='visit'){
    l.library=false;
    if(x){l.person=x;l.post=s.people[x]?.city;l.filter='all';}
    return;
  }
  if(verb==='hero')return issue('hero',{city:s.people[x]?.city,id:x,step:Number(y),pick:Number(z)});
  if(verb==='set') {
    l[x]=value??y;
    if(x==='person') l.post=s.people[l.person]?.city;
    if(x==='item') l.protect=null;
    if(x==='from') l.road='';
    return;
  }
  if(verb==='toggle') {l[x]=!l[x];return;}
  if(verb==='num') {l[x]=Math.max(['limit','protect'].includes(x)?0:1,Math.floor(Number(value)||0));return;}
  if(verb==='buy') return issue('buy',{from:l.from,to:c.id,n:l.qty??20,item:l.item,min:l.minimum??1,
    limit:l.limit||undefined,repeat:!!l.repeat,path:l.road});
  if(verb==='sell') return issue('sell',{item:l.item,off:x==='off',min:l.protect??c.saleNext[l.item]?.min??c.sale[l.item]?.min??0});
  if(verb==='fair') return issue(verb,{fair:x});
  if(['retail','autoTrade'].includes(verb)) return issue(verb);
  if(verb==='assign'||verb==='swap') return issue('assign',{id:x,to:l.post,role:y,swap:verb==='swap'});
  if(verb==='hire') return issue(verb,{id:x,gift:Number(y)});
  if(['reward','dismiss','release'].includes(verb)) return issue(verb,{id:x});
  if(verb==='letter') return issue(verb,{kind:x,other:y,target:z});
  if(verb==='break') return issue(verb,{kind:x,other:y});
  if(['war','gift','intrigue'].includes(verb)) return issue(verb,{other:x,target:y});
  if(['reply','help','cancelTrade'].includes(verb)) return issue(verb,{id:Number(x),accept:y==='yes'});
}
