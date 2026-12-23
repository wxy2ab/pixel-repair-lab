import { D, cities, pair, hostile, around, level, pop, tr, log, factionName } from './core.js';
import {draw} from './seed.js'
import { relation, affinity, willing, support, backing, treaties, court, payroll, rep, adjust, valid, ordered, notify, release } from './politics-shared.js';

export const adjacent=(s,a,b)=>cities(s,a).some(c=>around(s,c.id).some(n=>n.owner===b));
export function initRelations(s) {
  Object.assign(s,{deals:{},letters:[],duties:[],releases:{},obligationLog:{},nextLetter:0,accessions:[]});
  for(const f of Object.values(s.factions)) {
    f.peaceful=[];
    f.actions=[];
    f.goal=f.aim;
  }
  if(s.scenario==='frontier') Object.assign(relation(s,'F2','F3'),{affinity:-60,warStart:1});
  if(s.scenario==='delta') {
    for (const [a,b] of [['F1','F4'],['F1','F5'],['F4','F5']]) Object.assign(relation(s,a,b),{affinity:20,until:{commerce:12}});
    for (const id of ['F1','F4','F5']) s.factions[id].cash-=120;
  }
}
function candidate(s,fid) {
  return Object.values(s.deals).some(r=>r.candidate===fid && r.until.endorse>=s.month);
}
function mayAct(s, a,b) {
  if(!a||!b||a===b||!valid(s,a)||!valid(s,b)) return tr(s,'政体无效','Invalid target');
  const f=s.factions[a];
  if(f.actions.length>=2) return tr(s,'本月已用尽两次外交行动','Both diplomatic actions are committed');
  if(f.actions.includes(b)) return tr(s,'本月已向该政体发令','Already addressed this realm');
}
function canDeclare(s,a,b) {
  if(!a || !b || a===b || !valid(s,a) || !valid(s,b)) return tr(s,'无效目标','Invalid target');
  if(a.startsWith('N')) return tr(s,'独立城不得主动宣战','An independent city cannot declare war');
  if((s.month<=3 && s.scenario!=='frontier' && b.startsWith('F')) || willing(s,a,b,'truce') ||
    (s.factions[a].sanctuary===b && s.factions[a].sanctuaryEnd>=s.month) ||
    (s.factions[b].sanctuary===a && s.factions[b].sanctuaryEnd>=s.month))
    return tr(s,'在保护或停战期内','Under protection or truce');
}
export function declareWar(s,a,b,obligation=false) {
  if(hostile(s,a,b)) return;
  const error=canDeclare(s,a,b) || (!obligation && mayAct(s,a,b));
  if(error) return error;
  const r=relation(s,a,b);
  const broken=Object.values(r.until).some(v=>v>=s.month);
  s.wars.push(pair(a,b));
  r.warStart=s.month;
  r.aggressor=a;
  r.until={};
  adjust(s,a,b,broken?-65:-40);
  rep(s,a,broken?-15:-3,broken);
  if(!obligation) s.factions[a].actions.push(b);
  log(s,s.factions[a].name+' 向 '+s.factions[b].name+' 宣战。',factionName(s,a)+' declared war on '+factionName(s,b)+'.','*');
}
function annex(s,m) {
  const {a,b}=m, f=s.factions[a], g=s.factions[b], c=cities(s,b)[0];
  if(!valid(s,a)||!valid(s,b)||c?.id!==m.city||hostile(s,a,b)) {
    f.cash+=m.fee;
    return;
  }
  c.owner=a;
  c.peacefulMonth=s.month;
  f.peaceful.push(s.month);
  f.cash+=g.cash;
  g.cash=0;
  g.alive=false;
  Object.assign(c,{sale:{},saleNext:{},autoTrade:false,retail:false,tax:'standard',craft:'mixed',ration:'full',auto:false});
  for(const p of Object.values(s.people)) {
    if(p.owner===b) {
      p.owner=a;
      p.loyalty=Math.max(60,p.loyalty);
      if(p.captor===a) release(s,p);
    }
    if(p.captor===b) release(s,p);
  }
  for(const transfer of s.transfers) if(transfer.owner===b) transfer.owner=a;
  for(const r of Object.values(s.deals)) if(r.a===b||r.b===b) r.until={};
  s.wars=s.wars.filter(k=>!k.split('|').includes(b));
  log(s,c.name+' 归附 '+f.name+'。',factionName(s,b)+' joined '+factionName(s,a)+'.','*',c.id);
}
export function openRelations(s) {
  for(const f of Object.values(s.factions)) f.actions=[];
  for(const m of s.accessions) annex(s,m);
  s.accessions=[];
  s.tradeHistory=s.tradeHistory.filter(x=>x.month>s.month-12);
  s.duties=s.duties.filter(d=>!d.done);
  s.letters=s.letters.filter(m=> {
    if(valid(s,m.a) && valid(s,m.b)) return true;
    if(valid(s,m.a)) s.factions[m.a].cash+=m.fee;
    return false;
  });
}
const envoys=(s,id)=>court(s,id).filter(p=>['idle','governor'].includes(p.role) && !p.busy);
function bonus(p,kind) {
  const trait=({commerce:'trade',passage:'trade',truce:'peace',alliance:'accord',endorse:'accord'})[kind];
  return Math.floor(((p?.charm??40)-40)/5)+(trait && trait===p?.talent ? kind==='truce'?12:8:0);
}
export function envoy(s,a,kind) {
  return envoys(s,a).sort((x,y)=>bonus(y,kind)-bonus(x,kind)||x.id.localeCompare(y.id))[0];
}
export function score(s,a,b,kind,extra={}) {
  const rule=treaties[kind], who=extra.bonus??bonus(envoy(s,a,kind),kind);
  const bias=s.factions[b][rule.bias+'Bias']||0;
  const situation=kind==='truce'?Math.min(85,45+20*(s.factions[b].losses?.length||0)):kind==='campaign' && hostile(s,b,extra.target)?10:0;
  return affinity(s,a,b)+Math.floor((s.factions[a].rep-50)/2)+who+bias+situation;
}

export function unavailable(s,a,b,kind,o={},reply=false) {
  const f=s.factions[a], g=s.factions[b], rule=treaties[kind];
  if(!rule||a===b||!valid(s,a)||!valid(s,b)) return tr(s,'文书或政体无效','Invalid proposal');
  if(kind!=='truce' && kind!=='ransom' && hostile(s,a,b)) return tr(s,'交战中，需先停战','A ceasefire is required');
  if(affinity(s,a,b)<rule.minRelation) return tr(s,'关系须达 ','Relations required · ')+rule.minRelation;
  if(f.rep<rule.minReputation) return tr(s,'信誉须达 ','Reputation required · ')+rule.minReputation;
  const r=s.deals[pair(a,b)];
  const remaining=(r?.until[kind]||0)-s.month+1;
  if(!reply && remaining>0 && (kind==='truce'||remaining>3||remaining<2))
    return tr(s,'有效期剩 ','Active for ')+remaining+tr(s,' 月',' months');
  if(kind==='commerce' && [a,b].some(id=>!cities(s,id).some(c=>level(c,'market')))) return tr(s,'双方均须有集市','Both parties need markets');
  if(kind==='truce' && (!hostile(s,a,b)||r?.warStart===s.month)) return tr(s,'交战次月可申请','Available after the first month at war');
  if(kind==='alliance' && g.rep<45) return tr(s,'对方信誉不足 45','Partner reputation below 45');
  if(['endorse','accede','campaign'].includes(kind) && !willing(s,a,b,'alliance')) return tr(s,'须先结盟','An alliance is required');
  if(kind==='endorse' && (!a.startsWith('F') || backing(s,a) || candidate(s,b) || (backing(s,b)&&backing(s,b)!==a)))
    return tr(s,'已有拥立关系或无资格','Incompatible endorsement');
  if(kind==='ransom' && !(s.people[o.target]?.role==='captive' && s.people[o.target].owner===a && s.people[o.target].captor===b))
    return tr(s,'无可赎回的人物','No captive held here');
  if(kind==='accede' && (!b.startsWith('N') || support(s,b)!==a || !adjacent(s,a,b) || s.wars.some(k=>k.split('|').includes(b)) ||
      f.wageGap || cities(s,a).some(c=>c.lastShortage))) return tr(s,'需相邻独立盟城拥立且无战事、饥荒或欠俸','Needs a peaceful, adjacent supporter and no arrears or shortages');
  if(kind==='campaign') {
    const t=o.target;
    if(!b.startsWith('F') || !hostile(s,a,t) || !adjacent(s,a,t) || !adjacent(s,b,t) ||
      ['commerce','passage','truce','alliance','endorse'].some(k=>willing(s,b,t,k)) || (!hostile(s,b,t)&&canDeclare(s,b,t)))
      return tr(s,'需要双方均能攻打的相邻敌国','Both allies must be able to attack the target');
  }
}
export function diplomaticOrder(s,o,a) {
  const f=s.factions[a], b=o.other;
  const fail=tr(s,'本月不能执行此令','Unavailable this month');
  if(o.type==='politics.reply') {
    const m=s.letters.find(m=>m.id===o.id && m.b===a && m.month<s.month);
    if(!m || m.answer!=null) return fail;
    if(o.accept) {
      const error=unavailable(s,m.a,m.b,m.kind,m,true);
      if(error) return error;
    }
    m.answer=!!o.accept;
    return;
  }
  if(o.type==='politics.help') {
    const d=s.duties.find(x=>x.id===o.id && x.actor===a && !x.done && !x.paid && !x.campaign);
    if(!d || f.cash<300 || !valid(s,d.ally)) return fail;
    f.cash-=300;
    d.paid=true;
    return;
  }
  const issue=mayAct(s,a,b);
  if(issue) return issue;
  const r=relation(s,a,b);
  const pending=s.letters.find(m=>pair(m.a,m.b)===pair(a,b));
  if (o.type==='politics.war') {
    if(hostile(s,a,b)) return fail;
    return declareWar(s,a,b);
  }
  if (o.type==='politics.break') {
    if (!['commerce','passage','endorse','alliance'].includes(o.kind) || !willing(s,a,b,o.kind)) return fail;
    r.until[o.kind]=0;
    adjust(s,a,b,-20);
    rep(s,a,-8,true);
    r.broken=s.month;
    f.actions.push(b);
    notify(s,a,b,f.name+' 主动解除'+treaties[o.kind].zh,factionName(s,a)+' cancelled '+treaties[o.kind].en);
    return;
  }
  if (pending) return tr(s,'双方已有文书待答','Awaiting the current reply');
  if(o.type==='politics.gift') {
    if(hostile(s,a,b)||r.gift+3>s.month||f.cash<180) return fail;
    f.cash-=180;
    r.gift=s.month;
    r.giver=a;
  } else if(o.type==='politics.intrigue') {
    const t=o.target;
    if(!valid(s,t)||t===b||t===a||hostile(s,b,t)||f.cash<240) return fail;
    const key=pair(b,t);
    f.intrigue??={};
    if(f.intrigue[key]+6>s.month) return fail;
    f.intrigue[key]=s.month;
    f.cash-=240;
    rep(s,a,-4);
    const wit=id=>Math.max(40,...envoys(s,id).map(x=>x.intellect));
    const success=wit(a)>=Math.max(wit(t),wit(b))+5;
    if(success) adjust(s,b,t,-8);
    else {adjust(s,a,b,-10);adjust(s,a,t,-10);}
    log(s,success?'离间成功，目标关系 −8。':'离间被识破，双方关系各 −10。',success?'Intrigue succeeded. Relations −8.':'Exposed. Relations −10 with each party.',a);
  } else if(o.type==='politics.letter') {
    const error=unavailable(s,a,b,o.kind,o);
    if(error) return error;
    const {fee}=treaties[o.kind];
    if(f.cash<fee) return tr(s,'文书费用不足','Insufficient funds for the proposal');
    const p=o.envoy?s.people[o.envoy]:envoy(s,a,o.kind);
    if(p && !envoys(s,a).includes(p)) return fail;
    if(p) p.busy=true;
    f.cash-=fee;
    s.letters.push({id:++s.nextLetter,a,b,kind:o.kind,target:o.target,fee,month:s.month,
      envoy:p?.id||'',bonus:bonus(p,o.kind),mediator:p?.talent==='peace'});
    log(s,treaties[o.kind].zh+'函已遣往'+s.factions[b].name,treaties[o.kind].en+' proposed to '+factionName(s,b),a);
  } else return fail;
  f.actions.push(b);
}


function grantDuty(s,actor,ally,enemy,campaign) {
  const key=[actor,ally,enemy].join('|');
  if (!campaign) {
    if (s.obligationLog[key]+6>s.month) return;
    s.obligationLog[key]=s.month;
  }
  s.duties.push({id:++s.nextLetter,actor,ally,enemy,due:s.month+2,campaign,paid:false,done:false});
  log(s,campaign?'合攻约定生效，三个月内派出至少 40 实兵。':'盟友求援，两月内付 300 文或派出 40 实兵。',
    campaign?'Joint campaign. March with 40 troops within three months.':'Defend an ally. Send 300 or march with 40 troops within two months.',actor);
}

// Keep a route open through the frontier. Once several county seats are
// securely held the army can also operate against neighbouring rulers.
const consolidated=f=>f.stats?.owned>=5 && f.stats?.secure>=2;
function campaignTarget(s,f,other) {
  return [f.frontTarget,f.wingTarget].some(id=>s.cities[id]?.owner===other) ||
    (other.startsWith('N') || consolidated(f)) && adjacent(s,f.id,other);
}

export function refusal(s,m) {
  const {a,b,kind,target}=m, f=s.factions[b];
  const error=unavailable(s,a,b,kind,m,true);
  if(error) return error;
  if(kind==='ransom') return '';
  if(b.startsWith('F')) {
    if(kind==='endorse' && (Object.values(f.streak||{}).some(n=>n>0) || (f.stats?.votes||0)>=(s.factions[a].stats?.votes||0)))
      return tr(s,'对方正争夺胜利或郡票不低于我方','Partner is in contention or has at least as many votes');
    if((f.goal==='military'||f.portTarget===a) && !willing(s,a,b,'alliance') &&
       ['commerce','passage','alliance','endorse'].includes(kind) && campaignTarget(s,f,a))
      return tr(s,'对方拒与主攻方向缔约','Target of their military campaign');
  }
  if(kind==='campaign' && s.duties.some(d=>d.actor===target && d.ally===b && !d.done))
    return tr(s,'目标正在提供援助','Target owes military assistance');
  const points=score(s,a,b,kind,m);
  if(points<treaties[kind].threshold) return tr(s,'谈判分不足 ','Score below threshold ')+points+' / '+treaties[kind].threshold;
  return '';
}

function ratify(s,m) {
  const {a,b,kind,target}=m, r=relation(s,a,b);
  if(kind==='ransom') {
    release(s,s.people[target]);
    s.factions[b].cash+=m.fee;
    if(m.mediator) adjust(s,a,b,2);
    return;
  }
  if(kind==='accede') {
    const c=cities(s,b)[0];
    s.accessions.push({...m,city:c.id,receiver:around(s,c.id).filter(x=>x.owner===a).map(x=>x.id).sort()[0]});
    return;
  }
  if(kind==='truce') {
    s.wars=s.wars.filter(k=>k!==pair(a,b));
    r.affinity=Math.max(-20,r.affinity);
  }
  if(kind==='endorse') Object.assign(r,{candidate:a,backer:b});
  if(kind==='campaign') {
    if(!hostile(s,b,target)) declareWar(s,b,target,true);
    grantDuty(s,a,b,target,true);
    grantDuty(s,b,a,target,true);
  }
  if((kind==='truce'||kind==='alliance') && !(r.until[kind]>=s.month)) {
    for(const id of [a,b]) s.factions[id].peaceMonth=s.month;
    if(kind==='alliance') r.alliedSince=s.month;
  }
  if(kind==='commerce' && !(r.until.commerce>=s.month)) r.delivered=0;
  r.until[kind]=Math.max(s.month-1,r.until[kind]||0)+treaties[kind].months;
}
export function resolveLetters(s) {
  const priority=['ransom','truce','commerce','passage','alliance','endorse','campaign','accede'];
  const rotation=ordered(s);
  const due=s.letters.filter(m=>m.month<s.month);
  s.letters=s.letters.filter(m=>m.month===s.month);
  due.sort((x,y)=>priority.indexOf(x.kind)-priority.indexOf(y.kind)||rotation.indexOf(x.a)-rotation.indexOf(y.a)||x.id-y.id);
  for (const m of due) {
    const {a,b,kind}=m, r=relation(s,a,b), rule=treaties[kind];
    const player=b===s.player&&!s.auto;
    const blocked=r.broken===s.month || r.warStart===s.month || s.accessions.some(x=>x.b===b||x.b===a);
    const error=blocked ? tr(s,'政局有变','Changed circumstances') : player ?
      m.answer ? unavailable(s,a,b,kind,m,true) : tr(s,'未批准','Declined') : refusal(s,m);
    if(error) {
      s.factions[a].cash+=m.fee;
      r.rejected[kind]=s.month;
    } else ratify(s,m);
    notify(s,a,b,s.factions[a].name+'、'+s.factions[b].name+' · '+rule.zh+(error?'未成，退 '+m.fee+' 文 · '+error:'生效'),
      factionName(s,a)+' / '+factionName(s,b)+' · '+rule.en+(error?' failed, refund '+m.fee+' · '+error:' accepted'));
  }
  for(const r of Object.values(s.deals)) if(r.gift===s.month && r.credited!==s.month) {
    s.factions[r.giver===r.a?r.b:r.a].cash+=180;
    r.credited=s.month;
    notify(s,r.a,r.b,s.factions[r.giver].name+' 赠礼 180 文，关系 +8。',factionName(s,r.giver)+' sent a gift of 180. Relations +8.');
  }
  for(const d of s.duties) if(d.paid && !d.credited) {
    s.factions[d.ally].cash+=300;
    d.credited=true;
  }
}

function settleDuties(s) {
  const marches=(s.marches||[]).filter(x=>x.n>=40 && ['blockade','assault'].includes(x.type));
  for(const d of s.duties.sort((x,y)=>x.due-y.due||x.id-y.id)) {
    if(d.done) continue;
    const {actor,ally,enemy}=d, r=relation(s,actor,ally);
    const i=actor.startsWith('F')?marches.findIndex(x=>x.owner===actor && x.enemy===enemy):-1;
    d.done=true;
    if(d.paid||i>=0) {
      if(!d.paid) marches.splice(i,1);
      adjust(s,actor,ally,6);
      rep(s,actor,2);
      notify(s,actor,ally,s.factions[actor].name+' 履约，关系 +6，信誉 +2。',factionName(s,actor)+' honoured the agreement. Relations +6, reputation +2.');
    } else if([actor,ally,enemy].some(id=>!valid(s,id)) || willing(s,ally,enemy,'truce')) {
      continue;
    } else if(d.due<=s.month) {
      rep(s,actor,-12,true);
      adjust(s,actor,ally,-25);
      r.until.alliance=r.until.endorse=0;
      r.broken=s.month;
      notify(s,actor,ally,s.factions[actor].name+' 失约，关系 −25，信誉 −12。盟约已废。',factionName(s,actor)+' defaulted. Relations −25, reputation −12. Alliance cancelled.');
    } else d.done=false;
  }
  for(const x of marches) {
    if(!valid(s,x.enemy) || !hostile(s,x.owner,x.enemy)) continue;
    for(const a of Object.keys(s.factions)) if(a!==x.owner && a!==x.enemy && willing(s,a,x.enemy,'alliance'))
      grantDuty(s,a,x.enemy,x.owner,false);
  }
}

export function settleRelations(s) {
  settleDuties(s);
  for(const c of Object.values(s.cities)) c.lastShortage=!!(c.ledger.shortage||c.ledger.armyShortage);
  const signed=new Set(s.tradeHistory.filter(x=>x.month===s.month).map(x=>pair(x.buyer,x.seller)));
  const trusted=new Set();
  for(const r of Object.values(s.deals)) {
    const {a,b}=r;
    if(!valid(s,a)||!valid(s,b)) continue;
    if(r.gift===s.month) adjust(s,a,b,8);
    if(willing(s,a,b,'commerce')) {
      if(signed.has(pair(a,b))) r.delivered=s.month;
      adjust(s,a,b,r.delivered===s.month?2:1);
      if((r.delivered||0)>s.month-3) { trusted.add(a); trusted.add(b); }
    }
    if(willing(s,a,b,'alliance')) {
      adjust(s,a,b,1);
      if(r.alliedSince<=s.month-2) { trusted.add(a); trusted.add(b); }
    }
  }
  if(s.month%3===0) for(const id of trusted) if(!(s.factions[id].breach>s.month-3)) rep(s,id,2);
  s.accessions=s.accessions.filter(m=>{
    if(s.cities[m.city].changed || s.cities[m.receiver].changed || relation(s,m.a,m.b).broken===s.month ||
      hostile(s,m.a,m.b) || !valid(s,m.a) || !valid(s,m.b)) {
      s.factions[m.a].cash+=m.fee;
      notify(s,m.a,m.b,'交接中断，退还 600 文。','Accession cancelled. Refunded 600.');
      return false;
    }
    return true;
  });
  for(const f of Object.values(s.factions)) f.losses=[...(f.losses||[]).filter(m=>m>s.month-3),
    ...Object.values(s.cities).filter(c=>c.openOwner===f.id && c.owner!==f.id).map(()=>s.month)];
}


export function strategy(s,fid) {
  const f=s.factions[fid], stats=f.stats||{};
  const rules=s.classic?D.victory:D.balanced;
  const goal=rules.find(row=>row.id==='economy');
  const army=rules.find(row=>row.id==='military');
  const target=goal.target_a*.8;
  const near={
    military:stats.secure>=army.target_c && stats.owned>=army.target_b,
    politics:stats.votes>=5 && f.rep>=60,
    economy:stats.trade>=target && stats.exports>=goal.target_b*.8,
    welfare:stats.qualified?.length>=3
  };
  if(fid.startsWith('F') && s.month%3===1) {
    // Do not abandon a multi-season campaign just because three towns
    // are happy. Protect a real winning streak ahead of long-term plans.
    const stay=['military','politics'].includes(f.aim)||near[f.aim];
    f.goal=Object.keys(near).find(k=>f.streak?.[k]>0)||(stay?f.aim:Object.keys(near).find(k=>near[k]))||f.aim;
  }
  // Two healthy cities alone cannot complete the four-city mandate.
  // Build a treasury through existing exports until another accession is viable.
  if(f.aim==='welfare' && stats.owned<4 && stats.trade>3500 && stats.qualified?.length>=2) f.goal='economy';
  // A lone town cannot carry its county without a second ballot. When
  // supplies permit, secure a foothold before resuming the electoral bid.
  if(f.aim==='politics' && !stats.votes && f.cash>(f.frontTarget&&f.goal==='military'?1000:2200)) {
    const own=cities(s,fid);
    if(own.length===1 && own[0].grain>=4*pop(own[0])) f.goal='military';
  }
  // A one-county steward may mobilize early, while a second border is
  // still reachable. The alternative council keeps negotiating accession.
  if(f.aim==='welfare' && (stats.owned??2)<4 && s.month<=22 && !f.streak?.economy &&
     f.cash>1400 && draw(s.seed,18,Number(fid.slice(1)))%10<6) f.goal='military';
  const reserve=Math.max(payroll(s,fid)*2,f.goal==='economy'&&stats.trade>=target ? goal.target_e:0);
  f.militaryBudget=Math.floor(Math.max(0,f.cash-reserve)/3);
  f.diplomaticLimit=Math.min(f.cash-f.militaryBudget,Math.max(payroll(s,fid)*2,f.cash-120));
}
export function diplomaticAI(s,a) {
  const f=s.factions[a], local=f.goal==='local', army=f.goal==='military';
  const own=cities(s,a);
  if(!own.length) return;
  for(const d of s.duties) if(!d.done && !d.campaign && d.actor===a && f.cash>=300+payroll(s,a)*2)
    diplomaticOrder(s,{type:'politics.help',id:d.id},a);
  const remaining=()=>f.actions.length<(army||f.portTarget?1:2);
  function propose(b,kind,target) {
    if(!remaining() || f.diplomaticLimit+treaties[kind].fee>f.cash || s.deals[pair(a,b)]?.rejected[kind]+3>s.month ||
      f.actions.includes(b) || (b===s.player && !s.auto && s.letters.some(m=>m.month===s.month&&m.b===b))) return false;
    if(!['truce','ransom'].includes(kind) && refusal(s,{a,b,kind,target})) return false;
    return !diplomaticOrder(s,{type:'politics.letter',kind,other:b,target},a);
  }
  const all=Object.keys(s.factions).filter(b=>b!==a && valid(s,b));
  // Reassess the opening war before conceding the passes to a third army.
  const parley=!s.classic && s.scenario==='frontier' && s.month<=12 && s.month%3===2;
  if(parley || f.losses?.length || own.some(c=>c.lastShortage||c.grain<2*pop(c))) for(const b of all.filter(b=>hostile(s,a,b))) propose(b,'truce');
  const near=all.filter(b=>adjacent(s,a,b));
  // Accession needs a common border. Cultivate the neighbours of an
  // independent border town early enough to negotiate its next link.
  const contacts=new Set(near);
  if(f.aim==='welfare') for(const id of near) if(id.startsWith('N'))
    for(const c of cities(s,id)) for(const d of around(s,c.id)) contacts.add(d.owner);
  const avoid=b=>f.portTarget===b|| (f.goal==='welfare'?!contacts.has(b):army && (campaignTarget(s,f,b) || near.length===1 && b===near[0]));
  for(const kind of ['endorse','alliance','commerce','passage']) for(const b of all) {
    if(f.goal==='politics' && ['commerce','passage'].includes(kind) && !near.includes(b)) continue;
    const r=s.deals[pair(a,b)], left=r?.until[kind]-s.month;
    if(!avoid(b) && left>=1 && left<=2 && (kind!=='endorse'||r.candidate===a)) propose(b,kind);
  }
  // An endorsed city already supplies votes. Spend scarce letters on new
  // partners unless the candidate needs territory to remain eligible.
  if(['politics','welfare'].includes(f.goal)) for(const b of near)
    if(s.factions[b].aim==='military' && !willing(s,a,b,'commerce')) propose(b,'commerce');
  if(!local && (f.goal!=='politics' || own.length<2 || !own.some(c=>c.seat))) for(const b of near) if(support(s,b)===a) propose(b,'accede');
  for(const p of Object.values(s.people)) if(p.role==='captive' && p.owner===a) propose(p.captor,'ransom',p.id);
  if(!remaining()) return;
  planAlliances(s,a,all,near,avoid,remaining,propose);
}

function planAlliances(s,a,all,near,avoid,remaining,propose) {
  const f=s.factions[a], finance=f.goal==='economy', local=f.goal==='local';
  const own=cities(s,a), votes={};
  for (const c of Object.values(s.cities)) if(c.owner===a || support(s,c.owner)===a) votes[c.county]=(votes[c.county]||0)+1;
  if(a==='F2' && s.month%3===1 && f.rep>=68 && f.cash>=f.diplomaticLimit+240) {
    const supporter=all.find(id=>(s.factions[support(s,id)]?.stats?.votes||0)>=5 && support(s,id)!==a);
    if(supporter) diplomaticOrder(s,{type:'politics.intrigue',other:supporter,target:support(s,supporter)},a);
  }
  if(!local) for(const enemy of near.filter(b=>hostile(s,a,b))) {
    for(const b of near) if(willing(s,a,b,'alliance') && b.startsWith('F') && propose(b,'campaign',enemy)) break;
  }
  const order=b=>{
    const county=cities(s,b)[0].county;
    const political=votes[county]===1?80:votes[county]===2?-100:0;
    const commerce=s.tradeHistory.some(x=>x.buyer===b&&x.seller===a || x.buyer===a&&x.seller===b);
    const proximity=near.includes(b)?(f.goal==='welfare'?180:40):0;
    return (finance?Number(!commerce)*10:political)+proximity+(b.startsWith('N')?20:0)+affinity(s,a,b);
  };
  if(f.goal==='politics') canvass(s,a,votes,all,near,remaining,propose);
  const targets=all.filter(b=>!avoid(b)&&!hostile(s,a,b)&&!f.actions.includes(b)).map(b=>({b,order:order(b)}))
    .sort((x,y)=>y.order-x.order||x.b.localeCompare(y.b)).map(x=>x.b);
  if(f.aim==='welfare') for(const b of targets) {
    if(!remaining()) return;
    if(!b.startsWith('N') || (backing(s,b)&&backing(s,b)!==a)) continue;
    if((votes[cities(s,b)[0].county]||0)>=2 && !near.includes(b)) continue;
    const desired=support(s,b)===a?near.includes(b)?80:0:willing(s,a,b,'alliance')?50:25;
    if(propose(b,'endorse')||propose(b,'alliance')||propose(b,'commerce')) continue;
    const last=s.deals[pair(a,b)]?.gift??-20;
    if(affinity(s,a,b)<desired && willing(s,a,b,'commerce') && s.month-last>=f.giftInterval && f.cash>=f.diplomaticLimit+180)
      diplomaticOrder(s,{type:'politics.gift',other:b},a);
  }
  // Reachability within three unblocked legs. An independent city only opens nearby links.
  const reach=new Set(own.map(c=>c.id));
  for(let i=0;i<(local?1:3);i++) {
    const before=new Set(reach);
    for(const e of D.edges) {
      if(s.blocked.includes(e.edge)) continue;
      if(before.has(e.a) && !hostile(s,a,s.cities[e.b].owner)) reach.add(e.b);
      if(before.has(e.b) && !hostile(s,a,s.cities[e.a].owner)) reach.add(e.a);
    }
  }
  const routeOwners=new Set([...reach].map(cid=>s.cities[cid].owner));
  for(const b of targets) {
    if(!remaining()) return;
    if(!routeOwners.has(b) || (f.goal==='military' && near.includes(b))) continue;
    if(propose(b,'commerce')) continue;
    if(!local && near.includes(b)) propose(b,'passage');
  }
}

// Score a contact by the counties their voters could actually deliver.
// A double vote in a district we lack outweighs a third vote at home.
function canvass(s,a,votes,all,near,remaining,propose){
  const f=s.factions[a];
  const targets=[];
  for(const b of all){
    const g=s.factions[b], pledge=backing(s,b);
    if(hostile(s,a,b)||support(s,b)===a||candidate(s,b)||(pledge&&pledge!==a)) continue;
    if(b.startsWith('F') && (Object.values(g.streak||{}).some(Boolean)||(g.stats?.votes||0)>=(f.stats?.votes||0)))continue;
    const county={};
    for(const c of cities(s,b)){
      if((votes[c.county]||0)>=2)continue;
      county[c.county]=(county[c.county]||0)+1;
    }
    const gain=Object.keys(county).reduce((v,k)=>v+Number((votes[k]||0)+county[k]>=2),0);
    if(!Object.keys(county).length)continue;
    const rank=110*gain+Math.min(50,affinity(s,a,b))+Number(near.includes(b))*25+20*Number(willing(s,a,b,'alliance'));
    targets.push({b,rank});
  }
  targets.sort((x,y)=>y.rank-x.rank||x.b.localeCompare(y.b));
  for(const {b} of targets){
    if(!remaining())return;
    if(propose(b,'endorse')||propose(b,'alliance')) continue;
    const ally=willing(s,a,b,'alliance'), trade=willing(s,a,b,'commerce');
    const desired=ally?50:25;
    if(affinity(s,a,b)>=desired)continue;
    if(!trade && propose(b,'commerce'))continue;
    const gift=s.deals[pair(a,b)]?.gift??-20;
    const giftFloor=f.style==='intrigue'?750:1350
    if(f.cash>Math.max(f.diplomaticLimit+180,giftFloor) && s.month-gift>=f.giftInterval && (trade||ally))
      diplomaticOrder(s,{type:'politics.gift',other:b},a);
  }
}
