import { D, cities, level, pop, tr, log, pair, personName, clamp, edge } from './core.js';
import { holders, stats, court, localRecord, release, freePerson, nearestHome, payroll, adjust, rep } from './politics-shared.js';
import { permanentGain } from './heroes.js';

export function initPeople(s) {
  s.friends={};
  s.transfers=[];
  for(const p of Object.values(s.people)) {
    Object.assign(p,{ history:[], merit:0, low:0, idle:0, rank:0, award:-3, idealMonth:-6, left:-3, months:0 });
  }
}

export const friendship=(s,a,b)=>s.friends[pair(a,b)] ?? (s.people[a].home===s.people[b].home?10:0);
function bond(s,a,b,n) {
  if(a && b && a!==b) s.friends[pair(a,b)]=clamp(friendship(s,a,b)+n,-30,30);
}
const localTeam=(s,c)=>Object.values(s.people).filter(x=>x.city===c.id && x.owner===c.owner && holders(x));

export function recruitQuote(s,p,gift) {
  const c=s.cities[p.city], boss=s.people[c.governor];
  const threshold=60+Math.floor(Math.max(...stats.map(k=>p[k]))/5);
  const friend=Math.max(0,...localTeam(s,c).map(x=>friendship(s,p.id,x.id)));
  const charm=Math.floor((boss?.charm ?? 40)/2), approval=Math.floor(c.approval/5);
  const tavern=8*level(c,'tavern'), mentor=boss?.talent==='mentor'?8:0;
  const introduce=Math.floor(friend/2), local=(c.vacancy||0)>=3 && !tavern ? 20:0;
  const score=charm+approval+tavern+mentor+introduce+local+gift/12;
  return {score,threshold,charm,approval,tavern,mentor,introduce,local};
}
function appoint(s,p,city,role) {
  const old=s.cities[p.city];
  if(old[p.role]===p.id) old[p.role]='';
  p.city=city;
  p.role=role;
  p.idle=0;
  const c=s.cities[city];
  if(role==='governor'||role==='general') c[role]=p.id;
  localRecord(p,s.month,c.name+' · '+({governor:'太守',general:'驻将',idle:'待命'})[role],city+' · '+role);
}
export function openPeople(s) {
  for(const p of Object.values(s.people)) {
    p.busy=false;
    if(p.role==='captive' && s.month>=p.captureMonth+6) release(s,p);
  }
  for(const record of s.transfers) {
    const ok=record.steps.every(({id,from,original,city,role,over})=>{
      const p=s.people[id];
      return (p.owner===record.owner || (original==='free' && !p.owner)) && p.city===from && p.role===original && s.cities[city].owner===record.owner &&
        (role==='idle' || (s.cities[city][role]||'')===over);
    });
    if(!ok) {
      log(s,'原岗位或归属变化，调任撤回。','Personnel transfer cancelled after a change of office or ownership.',record.owner);
      continue;
    }
    for (const m of record.steps) {
      const p=s.people[m.id];
      if(p.role==='free') {
        p.loyalty=60+record.price/24;
        p.owner=record.owner;
      }
      appoint(s,p,m.city,m.role);
    }
  }
  s.transfers=[];
  for(const c of Object.values(s.cities)) {
    c.hired=false;
    c.openGovernor=c.governor;
    c.openGeneral=c.general;
    c.openOwner=c.owner;
  }
}

export function personOrder(s,o,fid) {
  const p=s.people[o.id], f=s.factions[fid];
  const bad=tr(s,'当前无法调动此人','Officer unavailable');
  if(!p) return bad;
  const c=s.cities[p.city];
  if(o.type==='politics.release' && p.role==='captive' && p.captor===fid) {
    const other=p.owner;
    release(s,p);
    const key=pair(fid,other);
    const season=Math.ceil(s.month/3);
    if(s.releases[key]!==season) {
      s.releases[key]=season;
      rep(s,fid,1);
      adjust(s,fid,other,5);
    }
    return;
  }
  const cost=tr(s,'国库不足','Insufficient funds');
  const step=(x,city,role)=>({id:x.id,from:x.city,original:x.role,city,role,over:s.cities[city][role]||''});
  if(o.type==='politics.hire') {
    if(c.owner!==fid || p.role!=='free' || c.hired || p.busy || p.left+3>s.month || ![120,240,360].includes(o.gift)) return bad;
    const {score,threshold}=recruitQuote(s,p,o.gift);
    if(score<threshold) return tr(s,'登庸还差 ','Short by ')+(threshold-score);
    if(f.cash<o.gift) return cost;
    f.cash-=o.gift;
    c.hired=true;
    p.busy=true;
    s.transfers.push({owner:fid,price:o.gift,steps:[step(p,c.id,'idle')]});
    log(s,p.zh+' 接受聘书，下月到任。',p.en+' has accepted. Available next month.',fid,c.id);
    return;
  }
  if (p.owner!==fid || c.owner!==fid || !holders(p)) return bad;
  if(o.type==='politics.reward') {
    if (p.loyalty>90 || p.award+3>s.month) return tr(s,'忠诚已满或三月内已受赏','Already loyal or recently rewarded');
    if(f.cash<120) return cost;
    f.cash-=120;
    p.award=s.month;
    p.loyalty+=10;
    localRecord(p,s.month,'赏赐 +10','Reward +10');
    return;
  }
  if(p.busy) return tr(s,'本月已派差','Already assigned this month');
  if(o.type==='politics.dismiss') {
    if(p.role!=='idle' || p.award===s.month) return bad;
    if(f.cash<30) return cost;
    f.cash-=30;
    for(const x of localTeam(s,c)) bond(s,x.id,p.id,-3);
    freePerson(s,p);
    return;
  }
  if(o.type!=='politics.assign' || !['idle','governor','general'].includes(o.role)) return bad;
  const dest=s.cities[o.to];
  if(dest?.owner!==fid || (dest!==c && !edge(c.id,dest.id))) return tr(s,'只能调至本城或相邻己城','Choose this city or an adjacent friendly city');
  const prior=o.role==='idle'?null:s.people[dest[o.role]];
  if (prior?.busy || prior===p || (o.role===p.role && dest===c)) return bad;
  const steps=[step(p,dest.id,o.role)];
  if(prior) steps.push(step(prior,o.swap?c.id:dest.id,o.swap?p.role:'idle'));
  if(s.transfers.some(r=>r.steps.some(x=>steps.some(y=>y.role!=='idle' && y.role===x.role && y.city===x.city))))
    return tr(s,'目标岗位已有调令','The destination post is reserved');
  const price=steps.filter(x=>x.city!==x.from).length*40;
  if(f.cash<price) return cost;
  f.cash-=price;
  for(const m of steps) s.people[m.id].busy=true;
  s.transfers.push({owner:fid,price,steps});
  log(s,personName(s,p.id)+' 下月调任。',p.en+' will transfer next month.',fid,c.id);
}

function retreat(s,p) {
  const dest=nearestHome(s,p);
  if(dest) appoint(s,p,dest.id,'idle');
}
export function evacuateOffice(s) {
  for(const c of Object.values(s.cities)) {
    for(const role of ['governor','general']) {
      const p=s.people[c[role]];
      if(p && (p.owner!==c.owner || p.city!==c.id || p.role!==role)) c[role]='';
    }
  }
  for(const p of Object.values(s.people)) {
    const c=s.cities[p.city];
    if(p.role==='captive') {
      if(p.captor!==c.owner || !cities(s,p.captor).length) release(s,p);
    } else if(holders(p) && c.owner!==p.owner) retreat(s,p);
  }
  for(const record of s.transfers) {
    const m=record.steps[0];
    if(m.original==='free' && s.cities[m.city].owner!==record.owner) {
      const p=s.people[m.id];
      p.owner=record.owner;
      p.role='idle';
      p.loyalty=60+record.price/24;
      retreat(s,p);
    }
  }
  for(const f of Object.values(s.factions)) if(s.cities[f.capital]?.owner!==f.id) {
    const capital=cities(s,f.id).sort((a,b)=>pop(b)-pop(a)||a.id.localeCompare(b.id))[0];
    if(capital) f.capital=capital.id;
  }
}

export function payPeople(s) {
  for(const f of Object.values(s.factions)) f.wageGap=0;
  for(const p of Object.values(s.people)) if(holders(p)) {
    const f=s.factions[p.owner], c=s.cities[p.city];
    if(!f || c.owner!==p.owner) continue;
    const due=f.cash>=30 ? 30:0;
    f.cash-=due;
    p.unpaid=!due;
    c.ledger.wages=(c.ledger.wages||0)+due;
    c.ledger.wageGap=(c.ledger.wageGap||0)+30-due;
    if(!due) {
      f.wageGap+=30;
      p.arrears=(p.arrears||0)+1;
      log(s,p.zh+' 未领到官俸，忠诚 −12。',p.en+' is unpaid. Loyalty −12.',p.owner,p.city);
    }
  }
}

export function updatePeople(s) {
  for(const c of Object.values(s.cities)) {
    c.vacancy=c.governor||c.general ? 0:(c.vacancy||0)+1;
    const crew=c.governor+'-'+c.general;
    if(s.month%3===1) c.quarterCrew=crew;
    if(crew!==c.quarterCrew || c.openGeneral!==c.general || c.openGovernor!==c.governor) c.quarterCrew=null;
    if(!(s.month%3) && c.quarterCrew) bond(s,c.governor,c.general,2);
  }
  const opponents=new Set();
  for(const x of s.clashes||[]) {
    const key=pair(x.wonBy,x.lostBy);
    if(x.wonBy && x.lostBy && !opponents.has(key)) {
      bond(s,x.wonBy,x.lostBy,-5);
      opponents.add(key);
    }
  }
  for(const p of Object.values(s.people)) {
    if(!holders(p) || p.released===s.month) continue;
    const c=s.cities[p.city], home=s.cities[p.home], working=p.role!=='idle';
    const won=(s.clashes||[]).filter(x=>x.wonBy===p.id);
    p.idle=working ? 0:p.idle+1;
    const old=p.loyalty;
    let delta=p.unpaid?-12:working && !(s.month%3)?1:0;
    if(p.idle>3 && !(p.talent==='guard'&&home.owner===p.owner)) delta-=2;
    if(home.openOwner===p.owner && home.owner!==p.owner) delta-=p.talent==='guard'?11:8;
    if(home.openOwner!==p.owner && home.owner===p.owner) delta+=6;
    if(!(s.month%3) && localTeam(s,c).some(x=>x!==p && friendship(s,x.id,p.id)>=20)) delta++;
    const goals={
      harvest:c.ledger.harvest>=5*pop(c)&&!c.ledger.shortage,
      craft:!!c.ledger.completed,
      glory:won.some(x=>x.conquest),
      home:home.owner===p.owner && (s.clashes||[]).some(x=>x.city===p.home && x.field==='siege' && x.winner===p.owner),
      peace:s.factions[p.owner].peaceMonth===s.month
    };
    if (goals[p.ideal] && s.month-p.idealMonth>=6) {
      p.idealMonth=s.month;
      delta+=5;
      localRecord(p,s.month,'志向达成 +5','Ambition fulfilled +5');
    }
    p.loyalty=clamp(old+delta);
    p.low=p.loyalty<20?p.low+1:0;
    if(working && !p.unpaid) {
      p.months++;
      p.merit+=1+(won.length?2+(p.talent==='marshal'?1:0):0);
      if(p.merit>=12) {
        p.merit-=12;
        p.rank++;
        const key=p.role==='governor'?(p.rank%3?'politics':'charm'):(p.rank%3?'command':'intellect');
        const base=D.officers.find(x=>x.id===p.id);
        if(p[key]-(p.gearBonus?.[key]||0)<Math.min(base[key]+8+(p.storyBonus?.[key]||0),100)) {
          permanentGain(p,key,1);
          localRecord(p,s.month,'晋阶 · '+p[key],'Promoted · '+key+' '+p[key]);
        }
      }
    }
    if(p.loyalty<30) log(s,p.zh+' 忠诚仅余 '+p.loyalty,p.en+' loyalty is only '+p.loyalty,p.owner,p.city);
    if(p.low>=2) {
      for(const x of localTeam(s,c)) bond(s,x.id,p.id,-3);
      log(s,p.zh+' 离职。',p.en+' has resigned.',p.owner,p.city);
      freePerson(s,p);
    }
  }
}

export function staffAI(s,fid) {
  const f=s.factions[fid];
  const budget=Math.floor(Math.max(0,f.cash-2*payroll(s,fid))/3);
  const limit=f.cash-budget;
  const posts=['governor','general'];
  for(const c of cities(s,fid)) {
    const team=localTeam(s,c);
    const idle=court(s,fid).filter(p=>p.role==='idle' && !p.busy && (p.city===c.id||edge(c.id,p.city)));
    for(const role of posts) {
      const current=s.people[c[role]];
      const score=p=>role==='governor' ? 2*p.politics+p.charm : 2*p.command+p.intellect+p.might;
      const best=idle.filter(x=>!x.busy).sort((a,b)=>Number(b.city===c.id)-Number(a.city===c.id)||score(b)-score(a))[0];
      if(!current && !best && !c.hired) {
        const outsider=Object.values(s.people).find(p=>p.role==='free' && p.city===c.id && !p.busy);
        if(outsider) for(const gift of [120,240,360]) {
          if(f.cash>=limit+gift+60 && !personOrder(s,{type:'politics.hire',id:outsider.id,gift},fid)) break;
        }
      } else if(best && (!current || (s.month%3===1 && score(best)>=score(current)+20)) && f.cash>=limit+40)
        personOrder(s,{type:'politics.assign',id:best.id,to:c.id,role},fid);
    }
    for(const p of team) if(p.loyalty<30 && f.cash>=limit+120) personOrder(s,{type:'politics.reward',id:p.id},fid);
  }
}
