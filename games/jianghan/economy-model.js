// Jianghan — local production, public works and household accounting.
// The month is advanced only by the engine. Amounts in the city are always integers.
import { D, civ, pop, regular, level, cities, around, edge, hostile, tr, log } from './core.js';
import { willing, payroll } from './politics-shared.js';
import {weatherCounty} from './seed.js'
import { locality, localProduction, capacityBonus, merchantCap, artisanDiscount, studyCost } from './locality.js';

const { floor, ceil, min, max } = Math;
const clamp = (value, lo = 0, hi = 100) => max(lo, min(value, hi));
const efficiency = value => clamp(value, 25, 250);
const monthOf = turn => (turn - 1) % 12 + 1;
const maturing = month => month === 5 || month === 9;
const rates = month => month < 6 ? 2 : month < 10 ? 4 : 0;

export const workshops = {
  mixed: { wood: 20, stone: 10, goods: 5 },
  timber: { wood: 40, stone: 0, goods: 0 },
  quarry: { wood: 0, stone: 40, goods: 0 },
  goods: { wood: 0, stone: 0, goods: 23 },
};

const strategies = {
  relief: {
    jobs: [65, 8, 4], workshop: 'mixed',
    projects: ['canal1', 'farm2', 'granary2', 'hall2', 'fish2', 'canal2', 'housing2', 'hall3', 'farm3'],
  },
  front: {
    jobs: [55, 9, 6], workshop: 'quarry',
    projects: ['fort80', 'armory1', 'hall2', 'armory2', 'barracks2', 'wall2', 'drill1', 'recruit1', 'navy2', 'stable1', 'hall3', 'wall3'],
  },
  trade: {
    jobs: [53, 10, 16], workshop: 'goods',
    projects: ['hall2', 'market2', 'commercial2', 'works2', 'academy1', 'housing2', 'hall3', 'market3', 'commercial3', 'granary2'],
  },
  normal: {
    jobs: [56, 10, 8], workshop: 'mixed',
    projects: ['canal1', 'academy1', 'hall2', 'farm2', 'market2', 'barracks2', 'housing2', 'clinic1', 'watch1', 'armory1', 'hall3', 'granary2', 'works2', 'academy2'],
  },
};

// Policy ration is rounded up to a whole unit. Food coverage is rounded down.
const famine = [
  // coverage, approval, order, health, death divisor, migration divisor
  [100, 0, 0, 0, 0, 0],
  [90, 2, 1, 1, 0, 0],
  [75, 5, 3, 4, 0, 12],
  [50, 8, 5, 7, 30, 8],
  [0, 12, 8, 10, 15, 6],
];

const fixed = new Set(D.buildings.filter(b => b.extra === 'start').map(b => b.id));
const technologies = new Map(D.tech.map(t => [t.id, t]));
const taxTable = new Map(D.policy.filter(p => p.group === 'tax').map(p => [p.id, p]));
const rationTable = new Map(D.policy.filter(p => p.group === 'food').map(p => [p.id, p]));
const goods = ['wood', 'stone', 'iron'];
const jobIds = ['farm', 'work', 'merchant', 'labor'];
const buildKeys = [...new Set(D.buildings.map(b => b.id))];
const portKinds = ['commercial', 'transport', 'fish', 'navy'];

function spend(c, name, n) {
  c[name] -= n;
  if (c.imported) c.imported[name] = max(0, (c.imported[name] || 0) - n);
}

export function limits(s, c) {
  return {
    farm: [450, 600, 750, 900][level(c, 'farm')]+capacityBonus(c,'farm'),
    work: [100, 150, 200, 250][level(c, 'works')]+capacityBonus(c,'craft'),
    merchant: merchantCap(c),
    housing: [900, 1200, 1600, 2000][level(c, 'housing')],
    grain: [12000, 18000, 26000, 36000][level(c, 'granary')] + (s.factions[c.owner].tech.includes('reserve') ? 4000 : 0),
    lots: 1 + 2 * level(c, 'hall'),
    used: buildKeys.filter(id => !fixed.has(id) && c.buildings[id]).length + Number(!!c.project?.slot),
  };
}

function fitJobs(s, c) {
  const caps = limits(s, c);
  for (const id of jobIds.slice(0, 3)) {
    const excess = max(0, c[id] - caps[id]);
    c[id] -= excess;
    c.labor += excess;
  }
}

function defaults(c) {
  c.tax = 'standard';
  c.ration = 'full';
  c.craft = 'mixed';
  c.welcome = true;
  c.auto = false;
  c.manage = { jobs: true, policy: true, projects: true };
  c.materialNeed = '';
}

export function init(s) {
  for (const c of Object.values(s.cities)) {
    defaults(c);
    c.taxHistory = [];
    c.hunger = 0;
    c.foodCoverage = 100;
    c.foodGap = 0;
    c.registered = 0;
    c.lots = {};
    for (const id of buildKeys) {
      if (!fixed.has(id) && c.buildings[id]) c.lots[id] = Object.keys(c.lots).length + 1;
    }
  }
  for (const f of Object.values(s.factions)) f.autoTech = false;
  s.relocations = [];
}

function finish(c) {
  const p = c.project;
  if (p.mode === 'repair') c.damaged = c.damaged.filter(id => id !== p.id);
  else if (p.mode === 'fort') c.wall = min(100, c.wall + 20);
  else if (p.mode === 'remove') {
    delete c.buildings[p.id];
    delete c.lots[p.id];
    c.damaged = c.damaged.filter(id => id !== p.id);
    if (p.id === 'dock') c.port = '';
  } else {
    c.buildings[p.id] = p.level;
    if (p.id === 'dock' && p.level > 1) c.port = p.branch;
    if (p.slot) c.lots[p.id] = p.slot;
  }
  c.project = null;
}

// P0. Prices, officeholders and living conditions used by this month's production
// are captured before any P1 decisions. New capacity takes effect here.
export function open(s) {
  for (const f of Object.values(s.factions)) {
    if (f.studying) {
      if (!f.tech.includes(f.studying)) f.tech.push(f.studying);
      f.studying = '';
    }
  }
  for (const c of Object.values(s.cities)) {
    if (c.peacefulMonth === s.month) defaults(c);
    if (c.pendingDamage && !c.damaged.includes(c.pendingDamage)) {
      c.damaged.push(c.pendingDamage);
      if (c.project?.id === c.pendingDamage && c.project.mode === 'build') c.project = null;
    }
    c.pendingDamage = '';
    if (c.project?.left === 0) finish(c);
    fitJobs(s, c);
    if (c.project && (c.project.labor > c.labor || c.project.slot > limits(s,c).lots)) c.project.paused = true;
    const p = s.people[c.governor];
    c.baseline = {
      health:c.health, approval:c.approval, order:c.order,
      politics:p?.politics ?? 40, charm:p?.charm ?? 40, grain:c.grain, merchant:c.merchant,
      jobs:Object.fromEntries(jobIds.map(id=>[id,c[id]])),
    };
    c.manualOrders = {};
  }
}

function damage(c) {
  c.project = null;
  defaults(c);
  const priorities = ['barracks','armory','wall','granary',...[...buildKeys].sort()];
  c.pendingDamage = priorities.find(id => id !== 'hall' && c.buildings[id] && !c.damaged.includes(id)) || '';
}

function availableLabor(c) {
  return c.labor - (c.project && !c.project.paused ? c.project.labor : 0);
}

function removeHomes(c, n) {
  // Displacement can reach locked workers; voluntary moves cannot.
  const idle = min(n, max(0, availableLabor(c)));
  c.labor -= idle;
  let remaining = n - idle;
  for (const role of ['work','merchant','farm','labor']) {
    const take = min(c[role], remaining);
    c[role] -= take;
    remaining -= take;
  }
  const counted = min(c.registered || 0, n - remaining);
  c.registered -= counted;
  return counted;
}

function moveHomes(s, c, o) {
  const target = s.cities[o.to];
  const road = target && edge(c.id, target.id);
  if (!road || target.owner !== c.owner || s.blocked.includes(road.edge) || civ(target) >= 200) {
    return tr(s,'只能向民户不足 200 的相邻己城移户。','Only an open road to a friendly city below 200 civilian homes qualifies.');
  }
  if (s.relocations.some(r => [r.from,r.to].some(id => id === target.id || id === c.id))) {
    return tr(s,'每城每月只能参加一次移户。','Each city can relocate households once per month.');
  }
  const allowed = max(0, min(50, civ(c)-max(200,c.labor-availableLabor(c)), floor(c.grain/3), limits(s,target).housing-pop(target)));
  if (!Number.isInteger(o.n) || o.n < 1 || o.n > allowed) {
    return tr(s, '本月可迁出 ' + allowed + ' 户。','Maximum this month: ' + allowed + ' households.');
  }
  const imported = min(c.imported?.grain || 0, o.n*3);
  const counted = removeHomes(c,o.n);
  spend(c,'grain',o.n*3);
  s.relocations.push({from:c.id, to:target.id, owner:c.owner, road:road.edge, n:o.n, imported, counted});
}

// P3. Recheck late road closures and wars before committing household transfers.
export function settle(s) {
  for (const r of s.relocations.splice(0)) {
    const ok = !s.blocked.includes(r.road) && [r.from, r.to].every(id => s.cities[id].owner === r.owner && !s.cities[id].changed);
    const c = s.cities[ok ? r.to : r.from];
    c.labor += r.n;
    c.registered += r.counted;
    c.grain += r.n*3;
    if (c.imported) c.imported.grain = (c.imported.grain || 0) + r.imported;
    c.ledger.arrivals = (c.ledger.arrivals || 0) + r.n;
    log(s, (ok?'移入':'迁回') + r.n + ' 户，随行粮 ' + r.n*3,
      (ok?'Settled ':'Returned ') + r.n + ' homes with ' + r.n*3 + ' grain',r.owner,c.id);
  }
}

export function buildingRow(c, id) {
  return D.buildings.find(b => b.id === id && b.level === c.buildings[id] && (b.branch === '-' || b.branch === c.port));
}

export function quote(s, c, id, mode = 'build', branch = '-') {
  const f = s.factions[c.owner];
  const physical = c.buildings[id] || 0;
  const next = physical + 1;
  const previous = buildingRow(c,id);
  const costs = { id, mode, months:1, cash:0, wood:0, stone:0, iron:0, labor:0 };
  const problems = [];
  const warn = (zh,en) => problems.push(tr(s,zh,en));
  if (mode === 'fort') {
    if (id !== 'wall' || c.wall >= 100) warn('城防已满','Fortifications are intact');
    Object.assign(costs,{labor:50,cash:100,wood:10,stone:20});
  } else if (mode === 'repair') {
    if (!previous || !c.damaged.includes(id)) warn('无需修复','No damage to repair');
    else if (previous.extra === 'start') Object.assign(costs, {cash:80, wood:10, stone:10});
    else for (const key of ['cash', ...goods]) costs[key] = ceil(previous[key]/4);
    costs.labor = 40;
  } else if (mode === 'remove') {
    if (!previous || fixed.has(id)) warn('只能拆除已建的附加设施','Only auxiliary buildings can be removed');
    if (c.training.some(t => (id === 'recruit' && t.slot > 1) || D.units.some(u => u.id === t.kind && (u.facility === id || (u.facility === 'navy' && id === 'dock'))))) {
      warn('须等相关编训结束','Wait for training to finish');
    }
    costs.labor = 20;
  } else if (mode === 'build') {
    const row = D.buildings.find(b => b.id === id && b.level === next && b.branch === branch && b.extra !== 'start');
    if (!row) warn('无此等级或专精','No matching upgrade');
    else {
      Object.assign(costs, row, {mode});
      if(locality(c).upgrade===id)costs.cash=ceil(costs.cash*(100-artisanDiscount(c))/100);
      if (id === 'dock' && !D.edges.some(e => e.mode === 'water' && [e.a,e.b].includes(c.id))) warn('不临水','No water access');
      if (next >= 3 && id === 'dock' && c.port !== branch) warn('不可跨专精','Port specialty is fixed');
      if (c.damaged.includes(id)) warn('须先修复','Repair damage first');
      if (id !== 'hall' && level(c,'hall') < next) warn('县衙须达 ' + next + ' 级','Office level ' + next + ' required');
      if (!['-', 'water'].includes(row.extra) && !f.tech.includes(row.extra)) {
        const tech = technologies.get(row.extra);
        warn('待研究' + tech.zh, 'Requires ' + tech.en);
      }
      if (!physical) {
        const cap = limits(s,c);
        if (cap.used >= cap.lots) warn('无空地，升级县衙','Upgrade the office for more land');
        costs.slot = Array.from({length:cap.lots},(_,i)=>i+1).find(i=>!Object.values(c.lots).includes(i));
      }
    }
  } else warn('无此工程','Unknown project');
  if (c.project) warn('施工队占用中','Construction crew busy');
  if (c.labor < costs.labor) warn('缺役 ' + (costs.labor-c.labor),'Workers short by ' + (costs.labor-c.labor));
  for (const [key,zh] of [['cash','文'],['wood','木'],['stone','石'],['iron','铁']]) {
    const need = costs[key] - (key === 'cash' ? f.cash : c[key]);
    if (need > 0) warn('缺' + zh + ' ' + need, key + ' −' + need);
  }
  return { ...costs, problems };
}

export function techProblems(s,f,row) {
  const failures = [];
  if (!row || f.tech.includes(row.id)) return [tr(s,'已掌握','Already studied')];
  if (f.studying) failures.push(tr(s,'本月已立项','Research started'));
  for (const key of row.requires.split('|')) if (key !== '-' && !f.tech.includes(key)) {
    const tech = technologies.get(key);
    failures.push(tr(s,'待研究' + tech.zh,'Requires ' + tech.en));
  }
  if (f.science < row.points) failures.push(tr(s,'差 ' + (row.points - f.science) + ' 点','Need ' + (row.points - f.science) + ' more points'));
  if (f.cash < row.cash) failures.push(tr(s,'差 ' + (row.cash-f.cash) + ' 文','Need ' + (row.cash-f.cash) + ' more cash'));
  return failures;
}

function apply(s, c, o, manual) {
  const f = s.factions[c.owner], flags = c.manualOrders;
  switch (o.type) {
    case 'economy.manage':
      if (o.field === 'tech') f.autoTech = !f.autoTech;
      else if (Object.hasOwn(c.manage,o.field)) {
        if (!c.auto) {
          c.auto = true;
          c.manage = { jobs:false, policy:false, projects:false };
        }
        c.manage[o.field] = !c.manage[o.field];
        if (!Object.values(c.manage).some(Boolean)) c.auto = false;
      } else if (o.field === 'all') {
        c.auto = !c.auto;
        c.manage = {jobs:true,policy:true,projects:true};
      } else return tr(s,'无此委任事项','Unknown duty');
      return;
    case 'economy.jobs': {
      const jobs = jobIds.map(k => o[k]);
      if (!jobs.every(x=>Number.isInteger(x) && x >= 0) || jobs.reduce((x,y)=>x+y,0) !== civ(c)) {
        return tr(s,'岗位总数须等于现有民户。','Assign exactly the available civilians.');
      }
      const caps = limits(s,c);
      if (jobIds.some(k => o[k] > caps[k])) return tr(s,'岗位超过设施容量。','Job capacity exceeded.');
      if (o.labor < c.labor - availableLabor(c)) return tr(s,'请先暂停工程以释放役户。','Pause construction to release workers.');
      for (const id of jobIds) c[id] = o[id];
      if (manual) flags.jobs = true;
      return;
    }
    case 'economy.policy': {
      const legal = { tax:taxTable.has(o.value), ration:rationTable.has(o.value), craft:Object.hasOwn(workshops,o.value), welcome:typeof o.value === 'boolean' };
      if (!Object.hasOwn(legal,o.field) || !legal[o.field]) return tr(s,'政令无效','Invalid decree');
      c[o.field] = o.value;
      if (manual) flags[o.field] = true;
      return;
    }
    case 'economy.move': return moveHomes(s, c, o);
    case 'economy.build': {
      const p = quote(s,c,o.id,o.mode,o.branch);
      if (p.problems.length) return p.problems.join(' · ');
      if (o.slot !== undefined) {
        if (!p.slot || !Number.isInteger(o.slot) || o.slot<1 || o.slot>limits(s,c).lots || Object.values(c.lots).includes(o.slot)) {
          return tr(s,'这块地不可用','The selected lot is unavailable');
        }
        p.slot = o.slot;
      }
      f.cash -= p.cash;
      for (const key of goods) spend(c,key,p[key]);
      c.project = {...p, left:p.months, started:s.month, paused:false, owner:c.owner};
      if (manual) flags.projects = true;
      return;
    }
    case 'economy.project': {
      const p = c.project;
      if (!p || p.left <= 0) return tr(s,'没有未完工程','No active project');
      if (o.mode === 'pause') p.paused = true;
      else if (o.mode === 'resume') {
        if (c.labor < p.labor) return tr(s,'役户不足，先调岗','Assign workers first');
        if (p.slot > limits(s,c).lots) return tr(s,'无可用地块','Lot unavailable');
        p.paused = false;
      } else if (o.mode === 'cancel') c.project = null;
      else return tr(s,'无效工程操作','Unknown project action');
      if (manual) flags.projects = true;
      return;
    }
    case 'economy.tech': {
      const row = studyCost(c,technologies.get(o.id));
      const errors = techProblems(s,f,row);
      if (errors.length) return errors.join(' · ');
      f.cash -= row.cash;
      f.science -= row.points;
      f.studying = row.id;
      return;
    }
    default: return tr(s,'无此政令','Unknown order');
  }
}

export function order(s,o) {
  const c = s.cities[o.city];
  if (!c || c.owner !== s.player) return tr(s,'只能治理己城。','Select a city you govern.');
  return apply(s,c,o,true);
}

function gains(s, c) {
  const f = s.factions[c.owner];
  const mods = localProduction(c);
  for (const id of f.tech) {
    const item = technologies.get(id);
    mods[item.effect] = (mods[item.effect] || 0) + item.add;
  }
  return mods;
}

function cropYield(c, month, farm, mods, weather = {}) {
  const works = level(c,'canal') * 10;
  const loss = max(0, (weather.drought || 0) + (weather.flood || 0) - works) + (weather.locust || 0);
  const efficiencyPct = efficiency(100 + (mods.cropPct || 0) - loss - (c.baseline.health < 40 ? 15 : 0));
  return floor(farm * rates(month) * efficiencyPct / 100);
}

export function production(s, c) {
  const mods = gains(s,c);
  const p = c.baseline, workshop = workshops[c.craft];
  const tax = taxTable.get(c.tax);
  const taxable = max(0,civ(c) - (c.ledger.arrivals || 0));
  const base = tax.levy ? floor(taxable*tax.levy/100) + c.merchant : 0;
  const bonus = floor(max(0,p.politics-40)/5) + (mods.taxPct || 0) - (p.approval<40?15:0) - (p.order<40?20:0);
  const labor = 100 + (mods.craftPct || 0) - (p.health<40?15:0);
  const craft = key => floor(c.work * workshop[key] * efficiency(labor + ((key === 'goods' ? mods.goodsPct : mods.woodStonePct) || 0)) / 10000);
  const harvest = cropYield(c,monthOf(s.month),c.farm,mods,s.weather[c.id]);
  const catches = c.port === 'fish' && D.edges.some(e => e.mode === 'water' && [e.a,e.b].includes(c.id) && !s.blocked.includes(e.edge));
  return {
    tax:floor(base * efficiency(100 + bonus)/100), taxBase:base, taxBonus:bonus,
    wood:craft('wood'), stone:craft('stone'), goods:craft('goods'), fish:catches ? [0,0,90,150][level(c,'dock')] : 0,
    research:2 + level(c,'academy')*2 + (mods.researchPerCity || 0),
    contribution:harvest, harvest:maturing(monthOf(s.month)) ? c.crop+harvest : 0,
  };
}

// P4. Only current field work scales with this month's farmers, weather and research.
export function produce(s) {
  settle(s);
  for (const c of Object.values(s.cities)) {
    const f = s.factions[c.owner], ledger = c.ledger;
    if (c.changed) {
      if (maturing(monthOf(s.month))) {
        ledger.cropLoss = c.crop;
        c.crop = 0;
      }
      ledger.harvest = ledger.tax = ledger.research = 0;
      damage(c);
      continue;
    }
    fitJobs(s,c);
    const income = production(s,c);
    for (const id of ['wood','stone','goods']) c[id] += income[id];
    c.crop += income.contribution - income.harvest;
    c.grain += income.harvest + income.fish;
    f.cash += income.tax;
    ledger.lostScience = max(0,f.science + income.research - 999);
    f.science = min(999, f.science + income.research);
    Object.assign(ledger, income);
    if (income.harvest) log(s,'收粮 ' + income.harvest + '，现存 ' + c.grain + ' 粮（发粮前）。',
      'Harvest +' + income.harvest + ', grain before rations ' + c.grain,c.owner,c.id);
    const p = c.project;
    if (!p || p.paused) continue;
    if (c.labor - (ledger.arrivals || 0) < p.labor) {
      p.paused = true;
      log(s,'施工役户不足，工程暂停。','Construction paused for lack of labor.',c.owner,c.id);
    } else if (--p.left === 0) {
      const row = p.mode === 'build' ? p : buildingRow(c,p.id);
      if (p.mode === 'build') ledger.completed = p.id;
      log(s,(p.mode==='fort'?'城防整修':row.zh) + '工程完结，下月生效。',
        (p.mode==='fort'?'Fort repair':row.en) + ' work complete. Active next month.',c.owner,c.id);
    }
  }
}

export function pay(s) {
  for (const c of Object.values(s.cities)) {
    const homes = civ(c);
    const demand = ceil(homes * rationTable.get(c.ration).ration / 100);
    const served = min(demand,c.grain);
    spend(c,'grain',served);
    c.foodGap = homes-served;
    c.hunger = c.foodGap ? c.hunger+1 : 0;
    c.foodCoverage = homes ? floor(100*served/homes) : 100;
    c.forcedShort = demand-served;
    c.armyShort = c.ledger.armyShortage || 0;
    Object.assign(c.ledger, { foodUsed:served, shortage:c.foodGap, rationCut:homes-demand, forcedShort:c.forcedShort });
    if (c.foodGap) log(s,'民粮只够 ' + c.foodCoverage + '%，缺 ' + c.foodGap + ' 粮。',
      'Ration coverage ' + c.foodCoverage + '%, shortfall ' + c.foodGap,c.owner,c.id);
  }
}

export function targets(s,c) {
  const mods = gains(s,c);
  const taxes = [...c.taxHistory, c.changed ? 'standard' : c.tax];
  const mean = key => floor(taxes.reduce((sum,id)=>sum + taxTable.get(id)[key],0) / taxes.length);
  return {
    approval:clamp(mean('approvalTarget') + (c.baseline.charm>=70?5:0) + (mods.approvalTarget||0),0,95),
    order:clamp(mean('orderTarget') + 5*level(c,'watch') + (mods.orderTarget||0) - (regular(c)<50?10:0),0,95),
    health:clamp(75 + 5*level(c,'clinic') + (mods.healthTarget||0),0,95)
  };
}

function livelihoods(s,c) {
  const t = targets(s,c), H = pop(c), homes = civ(c), capacity = limits(s,c).housing;
  const [_, a, o, h, deathRate, escapeRate] = famine.find(row => row[0] <= c.foodCoverage);
  c.taxHistory.push(c.changed ? 'standard' : c.tax);
  if (s.month % 3 === 0) c.taxHistory = [];
  if (!c.foodGap && !c.changed && H <= capacity) {
    c.health += clamp(t.health - c.health,-2,2);
    if (s.month % 3 === 0) {
      c.approval += Math.sign(t.approval - c.approval);
      c.order += Math.sign(t.order - c.order);
    }
  }
  const crowded = H > capacity;
  c.approval = clamp(c.approval - a - (c.hunger>=3?2:0) - (crowded?2:0));
  c.order = clamp(c.order - o - (crowded?2:0));
  c.health = clamp(c.health - h - (c.hunger>=3?2:0) - (crowded?3:0));
  const famineDeaths = deathRate ? floor(c.foodGap/deathRate) : 0;
  const deaths = min(homes, famineDeaths + (c.health<20?floor(homes/100):0));
  removeHomes(c,deaths);
  const hunger = escapeRate ? floor(c.foodGap/escapeRate) : 0;
  const unrest = c.approval < 25 || c.order < 20 ? floor(civ(c)*2/100) : 0;
  const fleeing = min(civ(c), hunger + ceil(max(0,pop(c)-capacity)/10) + unrest);
  const registered = removeHomes(c,fleeing);
  const healthy = min(c.approval,c.order,c.health) >= 60;
  const canGrow = monthOf(s.month) === 12 && !fleeing && !c.foodGap && !c.changed && healthy && c.grain >= 3*pop(c);
  const births = canGrow ? max(0,min(floor(civ(c)/100), capacity-pop(c))) : 0;
  c.labor += births;
  Object.assign(c.ledger, { deaths, departed:fleeing, births, immigrated:0, immigrants:0 });
  if (deaths || fleeing) log(s,'人口变动：死亡 ' + deaths + ' 户，外迁 ' + fleeing + ' 户。',
    deaths + ' homes lost, ' + fleeing + ' homes displaced',c.owner,c.id);
  if (births) log(s,'岁末添户 ' + births + '，已编入役。','Year-end growth +' + births + ' workers',c.owner,c.id);
  return { c, n:fleeing, registered };
}

function resettle(s, {c,n,registered}) {
  const candidates = around(s,c.id).filter(to => to.welcome && !to.changed && !to.foodGap && to.order >= 40 &&
    !s.blocked.includes(edge(c.id,to.id).edge) &&
    (to.owner === c.owner || (s.deals && willing(s,c.owner,to.owner,'commerce'))));
  candidates.sort((x,y)=>y.approval-x.approval || y.grain-x.grain || x.id.localeCompare(y.id));
  for (const to of candidates) {
    const accepted = min(n,limits(s,to).housing-pop(to), 50-to.ledger.immigrated, floor(to.grain/3)-pop(to));
    if (accepted <= 0) continue;
    const counted = min(accepted,registered);
    const newForeigners = c.owner === to.owner ? 0 : accepted-counted;
    to.labor += accepted;
    to.registered += counted+newForeigners;
    to.ledger.immigrants += newForeigners;
    to.ledger.immigrated += accepted;
    registered -= counted;
    n -= accepted;
    log(s,'接纳 ' + accepted + ' 户，明月起发粮。',accepted + ' new homes. Rations begin next month.',to.owner,to.id);
    if (!n) break;
  }
  c.ledger.emigrated = n;
}

// All housing and flight calculations precede any arrivals. Two cities cannot
// bounce one group back and forth within a single month.
export function end(s) {
  const displaced = Object.values(s.cities).map(c => livelihoods(s,c));
  for (const group of displaced) if (group.n) resettle(s,group);
}

export function capStores(s) {
  for (const c of Object.values(s.cities)) {
    const caps = limits(s,c);
    for (const {item,cap0} of D.market) {
      const loss = c[item] - (item === 'grain' ? caps.grain : cap0);
      if (loss > 0) {
        spend(c,item,loss);
        (c.ledger.lostStock ??= {})[item] = loss;
      }
    }
  }
}

// Only the current year's warnings are public. Later years are normal until
// their own forecast arrives. Reuse P0 for the current month, including events.
function forecastWeather(s,c,turn) {
  if (turn === s.month) return s.weather[c.id];
  const year = floor((s.month-1)/12), month = monthOf(turn);
  if (floor((turn-1)/12) !== year) return;
  const risk = {};
  for (const e of D.calendar) {
    if (e.forecast_month > monthOf(s.month) || month < e.start_month || month >= e.start_month + e.duration) continue;
    if ('J' + weatherCounty(s.seed,year,e.region_offset) !== c.county) continue;
    const field = { W1:'drought', W2:'flood', W4:'locust' }[e.id];
    if (field) risk[field] = Number(e.effect.slice(5));
  }
  return risk;
}

const aim = f => f.goal || f.aim;

export function priority(s,c) {
  const f = s.factions[c.owner];
  const near = around(s,c.id);
  if (c.forcedShort || c.armyShort || c.grain < 3*pop(c)) return 'relief';
  if (near.some(a=>hostile(s,c.owner,a.owner)) ||
    (aim(f) === 'military' && f.frontCity === c.id)) return 'front';
  if (aim(f) === 'economy' && c.grain >= 5*pop(c)) return 'trade';
  return 'normal';
}

function assign(c, caps, group, month, locked) {
  const winter = month >= 10;
  const wanted = strategies[group].jobs.map(p=>ceil(pop(c)*p/100));
  let free = max(0,civ(c)-locked);
  const jobs = {};
  for (const [i,key] of ['farm','work','merchant'].entries()) {
    const goal = key === 'farm' && winter ? 0 : key === 'merchant' && c.tradeProducer ? max(80,wanted[i]) : wanted[i];
    jobs[key] = min(free, caps[key], goal);
    free -= jobs[key];
  }
  if (winter) for (const key of ['work','merchant']) {
    const extra = min(free,caps[key]-jobs[key]);
    jobs[key] += extra;
    free -= extra;
  }
  jobs.labor = free+locked;
  return jobs;
}

export function foodForecast(s,c,{draft=0,march=0,auto=c.auto && c.manage.jobs}={}) {
  const model = {...c}, caps = limits(s,c), group = priority(s,c);
  const H = pop(c), mods = gains(s,c), rows = [];
  removeHomes(model,draft);
  model.recruits += draft;
  let grain = c.grain - march, crop = c.crop;
  for (let i=0;i<12;i++) {
    const turn = s.month+i, month = monthOf(turn);
    const locked = c.project && !c.project.paused && i<c.project.left ? c.project.labor : 0;
    const farm = auto && (i || !c.manualOrders.jobs) ? assign(model,caps,group,month,locked).farm : model.farm;
    crop += cropYield(c,month,farm,mods,forecastWeather(s,c,turn));
    const harvest = maturing(month) ? crop : 0;
    crop -= harvest;
    grain = min(caps.grain,grain+harvest-H);
    rows.push({turn,month,harvest,farm,grain,crop});
  }
  const minimum = min(...rows.map(r=>r.grain));
  const target = min(c.baseline.grain,9*H);
  const shortBy = max(0,2*H-minimum,target-grain);
  return {safe:shortBy===0,min:minimum,end:grain,shortBy,target,rows};
}

function crew(c,need,reassign) {
  const jobs = {work:c.work,merchant:c.merchant,labor:c.labor,farm:c.farm};
  if (reassign) for (const id of ['work','merchant']) {
    const count = min(jobs[id],max(0,need-jobs.labor));
    jobs[id] -= count;
    jobs.labor += count;
  }
  return jobs.labor >= need ? jobs : null;
}

function projectAI(s,c,group,budget,canAssign,welfare) {
  const p = c.project, caps = limits(s,c);
  if (p) {
    if (p.paused) {
      const jobs = crew(c,p.labor,canAssign);
      if (jobs) {
        Object.assign(c,jobs);
        apply(s,c,{type:'economy.project',mode:'resume'},false);
      }
    }
    return;
  }
  const goals = [...strategies[group].projects];
  const military = aim(s.factions[c.owner]) === 'military';
  // The merchant programme never builds a military harbour. A field
  // camp also unlocks the local fleet, without giving up a trading port.
  // First-tier specialist workshops are cheaper than a prefecture.
  if ((s.auto || c.owner!==s.player) && group!=='relief') {
    const kind=locality(c).unit;
    if (kind==='horse' && level(c,'barracks')<2) goals.unshift('stable1');
    if (kind==='crossbow' && level(c,'barracks')<2) goals.unshift('armory1');
    if ((kind==='navy' && c.port!=='navy') || (kind==='engine' && level(c,'armory')<2))
      goals.unshift('hall2','barracks2');
  }
  if (welfare) {
    goals.unshift('clinic1','watch1');
    if (caps.housing-pop(c)<40) goals.unshift('housing3');
  }
  if (military && c.order < 50) goals.unshift('watch1');
  if (military && c.seat && c.wall<30) goals.unshift('fort40');
  if (c.owner === 'F6' && around(s,c.id).some(a=>a.owner!==c.owner)) goals.unshift('fort80');
  const plan = [];
  for (const id of new Set(['barracks','armory','wall','granary',...[...c.damaged].sort()])) {
    if (c.damaged.includes(id)) plan.push({id,mode:'repair'});
  }
  for (const goal of goals) {
    const [,name,n] = goal.match(/^([a-z]+)(\d+)$/);
    if (name === 'fort') {
      if (c.wall<Number(n)) plan.push({id:'wall',mode:'fort'});
      continue;
    }
    const id = portKinds.includes(name) ? 'dock' : name;
    const now = c.buildings[id] || 0;
    if (now >= Number(n)) continue;
    if (!now && group==='front' && id!=='armory' && level(c,'armory')<2 && caps.used+1>=caps.lots) continue;
    plan.push({id,mode:'build',branch:id==='dock' && now ? name : '-'});
  }
  c.materialNeed = '';
  for (const req of plan) {
    // Check structural requirements separately from wood / stone and labor.
    const test = {...c, wood:10000, stone:10000, labor:10000};
    const q = quote(s,test,req.id,req.mode,req.branch);
    if (q.problems.length || q.cash>budget) continue;
    const jobs = crew(c,q.labor,canAssign);
    if (!jobs) continue;
    if (c.wood < q.wood || c.stone < q.stone) {
      c.materialNeed ||= c.wood < q.wood ? 'timber' : 'quarry';
      continue;
    }
    Object.assign(c,jobs);
    apply(s,c,{type:'economy.build',...req},false);
    break;
  }
}

export function auto(s, fid) {
  const f = s.factions[fid], realm = cities(s,fid);
  if (!realm.length) return;
  const all = s.auto || fid !== s.player;
  const reserve = max(2*payroll(s,fid), f.guardBudget || 0);
  for (const c of realm) {
    if (!all && !c.auto) continue;
    const flags = c.manualOrders, group = priority(s,c), H = pop(c);
    const welfare = aim(f) === 'welfare' || (aim(f) === 'politics' && (c.approval<55 || c.order<50));
    const manageJobs = (all || c.manage.jobs) && !flags.jobs;
    if (manageJobs) {
      if (c.project?.labor > civ(c)) c.project.paused = true;
      const jobs = assign(c,limits(s,c),group,monthOf(s.month),c.labor-availableLabor(c));
      apply(s,c,{type:'economy.jobs',...jobs},false);
    }
    const material = c.materialNeed;
    if ((all || c.manage.projects) && !flags.projects) projectAI(s,c,group,f.cash-reserve,manageJobs,welfare);
    if (all || c.manage.policy) {
      const decree = (field,value) => {
        if (!flags[field]) apply(s,c,{type:'economy.policy',field,value},false);
      };
      const relief = group === 'relief';
      const threshold = welfare ? (c.tax === 'light' ? 80 : 75) : 60;
      decree('tax', relief || min(c.approval,c.order)<threshold ? 'light' : 'standard');
      const full = !relief || c.grain>=3*H || (c.hunger>=2 && c.grain+production(s,c).harvest>=H);
      decree('ration',full ? 'full' : c.grain<H ? 'crisis' : 'short');
      const craft = aim(f)==='economy' ? (c.tradeProducer?'goods':'mixed') : strategies[group].workshop;
      decree('craft',material && c.materialNeed ? c.materialNeed : craft);
      if (welfare) decree('welcome',true);
    }
  }
  if (all || f.autoTech) {
    if(f.studying||f.tech.length===D.tech.length)return;
    for(const tech of D.tech){
      const city=realm.find(c=>locality(c).study===tech.id&&level(c,'academy'))||realm[0];
      const item=studyCost(city,tech);
      if(item.cash>f.cash-reserve||techProblems(s,f,item).length)continue;
      apply(s,city,{type:'economy.tech',id:item.id},false);
      break;
    }
  }
}

export { availableLabor, monthOf, jobIds, taxTable, rationTable, fixed, buildKeys, technologies };
