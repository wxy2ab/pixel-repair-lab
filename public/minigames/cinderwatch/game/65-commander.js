// One shared economy and action API. The commander gets no extra income,
// cooldown reset or knowledge of future random waves.
const AI = (() => {
  let think = 0, wait = 0;
  function reset() { think = .12; wait = 0; }

  function branch(t, pressure) {
    if (t.kind === 'spire') {
      const other = G.towers.some(o => o.kind === 'spire' && o.branch === 'power');
      return other || (!pressure.heavy && pressure.late) ? 'range' : 'power';
    }
    if (t.kind === 'guard') return pressure.heavy || G.k >= 3 ? 'range' : 'power';
    if (t.def.splash) return pressure.swarm >= 4 && !pressure.boss ? 'range' : 'power';
    const air = t.kind === 'eagle';
    const covered = padCoverage(t.pad, t.range, air);
    const wider = padCoverage(t.pad, t.range * 1.28, air);
    return wider > covered * 1.48 && !pressure.boss ? 'range' : 'power';
  }

  function threats() {
    const wave = G.mons.filter(m => m.vis && !m.dead && m.hp > 0);
    const air = wave.filter(m => m.fly).length;
    const boss = wave.find(m => m.def.boss);
    const heavy = wave.filter(m => m.def.armor || m.def.boss || m.hp > 220).length;
    const late = wave.some(m => m.prog > .72);
    return { wave, air, boss, heavy, late, swarm: wave.length - air - heavy };
  }

  function support(towers, p) {
    if (UI.skill || !p.wave.length) return; // The player's aiming reticle takes priority.
    const salvo = towers.find(t => t.kind === 'rocket' && t.lvl === TowerPath.MAX && TowerPath.ready(t));
    if (salvo && (p.boss || p.late || p.wave.length >= 9)) {
      if (TowerPath.salvo(salvo)) return;
    }
    const ground = p.wave.filter(m => !m.fly && !m.def.ghost);
    if (!WatchSkills.cooldown('reinforce') && ground.length &&
        (p.boss || ground.length >= 7 || ground.some(m => m.prog > .72))) {
      const front = p.boss || ground.reduce((a, b) => a.s > b.s ? a : b);
      const rally = pathAt(G.B, Math.min(G.B.L - 2, front.s + 2), {});
      WatchSkills.cast('reinforce', rally.x, rally.z);
    }
    if (WatchSkills.cooldown('lightning') || (!p.boss && !p.late && p.wave.length < 7)) return;
    // Avoid spending the long cooldown just before the boss.
    if (G.k === 4 && !p.late) return;
    const radius = WatchSkills.config('lightning').radius;
    let best, score = 0;
    for (const m of p.wave) {
      const point = m.fly ? m : pathAt(G.B, Math.min(G.B.L - .5, m.s + 1.25), {});
      let value = 0;
      for (const o of p.wave) {
        if (dist2(point.x, point.z, o.x, o.z) <= radius * radius) {
          value += o.def.boss ? 9 : o.prog > .72 ? 4 : o.fly ? 2 : 1;
        }
      }
      if (value > score) { score = value; best = point; }
    }
    if (best && score >= 4) WatchSkills.cast('lightning', best.x, best.z);
  }

  function maintain(towers) {
    const work = [];
    for (const t of towers) {
      const job = Siege.service(t);
      if (!job || job.cost > G.gold || (job.kind === 'thaw' && job.left <= 1.8)) continue;
      const priority = job.threat === 'destroy' ? 4 : job.kind === 'repair' ? 3 : job.kind === 'thaw' ? 2 : 1;
      work.push({ t, priority });
    }
    work.sort((a, b) => b.priority - a.priority || b.t.spent - a.t.spent);
    return work.length && Siege.repair(work[0].t, false);
  }

  function orders(towers, p) {
    const B = G.B, count = towers.length, empty = B.pads.filter(pad => !pad.tower);
    const n = Object.fromEntries(TOWER_KINDS.map(k => [k, towers.filter(t => t.kind === k).length]));
    const airTowers = towers.filter(t => t.def.air).length;
    // One fast flyer shouldn't divert a whole wave's budget from ground DPS.
    const airRaid = p.air >= 3 || p.wave.some(m => m.fly && m.prog > .65);
    const airRisk = p.air + Object.keys(G.leakTypes).reduce((sum, type) => sum + (MON[type].fly ? G.leakTypes[type] : 0), 0);
    const options = [];
    // Build an overlapping core. Then prefer productive sites to filling
    // remote pads while our most important towers are still low-level.
    for (const kind of TOWER_KINDS) {
      const def = TOWER[kind];
      const weights = {
        archer: 1.6, rocket: 1.45, spire: 1.2, bombard: .91, guard: .84, quake: 1.08, eagle: .56,
      };
      let need = weights[kind] / (1 + n[kind] * (kind === 'archer' ? .62 : .95));
      if (def.air && !airTowers) need *= 1.55;
      if (kind === 'eagle') need *= airRaid ? 3.4 : airRisk && !n.eagle ? 1.9 : count === 0 ? .55 : 1;
      if (kind === 'spire' && (p.heavy || !n.spire && count)) need *= 1.23;
      if (!def.air && (p.swarm >= 5 || count === 2)) need *= 1.25;
      if (kind === 'guard' && !n.guard && count >= 2) need *= 1.2;
      for (const pad of empty) {
        const rel = pad.s / B.L;
        const cover = padCoverage(pad, def.range[0], kind === 'eagle') / (2 * def.range[0]);
        let score = need * (.5 + .6 * cover) * (1 - Math.abs(rel - (p.late ? .73 : .43)) * .65);
        if (kind === 'guard') {
          const nearby = towers.filter(t => t.kind !== 'guard' && Math.abs(t.pad.s - pad.s) < t.range).length;
          score *= .68 + Math.min(.65, nearby * .32);
        }
        if (count < 3) score *= 1.55;
        if (count >= 4) score *= .68;
        options.push({ score, cost: def.cost[0], pad, kind });
      }
    }
    for (const t of towers) {
      if (t.state !== 'active' || t.lvl >= TowerPath.MAX || Siege.disabled(t) || t.stun > 0) continue;
      const cost = t.def.cost[t.lvl + 1];
      const coverage = padCoverage(t.pad, t.range, t.kind === 'eagle') / (2 * t.range);
      const use = sat(t.recent / (80 + G.level * 30));
      let score = (.65 + .45 * use + .34 * coverage) * (count < 3 ? .44 : 1);
      if (t.kind === 'archer' || t.kind === 'rocket') score *= 1.22;
      if (t.kind === 'eagle') score *= airRaid ? 1.6 : airRisk && t.lvl === 0 ? 1 : .48;
      if (t.kind === 'rocket' && !TOWER_KINDS.includes('archer') && t.lvl < 5) score *= 1.55;
      if (t.kind === 'guard') score *= .84;
      if (t.kind === 'spire' && t.lvl < 4 && p.heavy) score *= 1.28;
      if (t.lvl >= 3 && t.lvl <= 5) score *= 1.22;
      if (t.lvl === 6 && (t.kind === 'rocket' || t.kind === 'archer')) score *= 1.5;
      // Avoid taking the strongest tower offline with a boss on top of it.
      if (p.boss && dist2(t.x, t.z, p.boss.x, p.boss.z) < t.range * t.range) score *= .2;
      const path = t.lvl === TowerPath.FORK ? branch(t, p) : undefined;
      options.push({ score: score * Math.sqrt(130 / cost), cost, t, path });
    }
    return options.sort((a, b) => b.score - a.score);
  }

  function tick(dt) {
    if (G.phase !== 'play' || G.paused || UI.playerActive()) return;
    think -= dt;
    if (think > 0) return;
    think = .45;
    const towers = G.towers.filter(t => t.alive), p = threats();
    support(towers, p);
    if (maintain(towers)) return;
    const choices = orders(towers, p);
    if (!choices.length) return;
    const min = choices[0].score * (p.late || wait > 6 ? .4 : .84);
    const choice = choices.find(o => o.cost <= G.gold && o.score >= min);
    if (!choice) { wait += think; return; }
    if (choice.t) upgradeTower(choice.t, false, choice.path);
    else buildTower(choice.pad, choice.kind, false);
    wait = 0;
    if (towers.length < 3) think = .14;
  }
  return { reset, tick };
})();
function aiThink(dt) { AI.tick(dt); }
