// The deck, tower menu and commander all use the same progression.
const TowerPath = (() => {
  const FORK = 3, MAX = 7, SALVO_CD = 38;
  const text = (zh, en) => CinderText.zh() ? zh : en;
  const power = ['强攻', 'Power', '伤害 +35%', '+35% damage'];
  const range = ['远射', 'Reach', '射程 +28%', '+28% range'];
  const blast = ['扩散', 'Spread', '爆炸半径 +32%', '+32% blast radius'];
  const paths = {
    archer: [power, range,
      ['火箭弓塔', 'Firebow', '四人齐射，火焰溅射破甲', 'Four archers with piercing fire splash'],
      ['枪兵塔', 'Lancer keep', '额外穿透重甲，重创首领', 'Extra damage vs armor and bosses']],
    bombard: [power, blast,
      ['寒铁重炮', 'Frost battery', '爆炸使地面敌人减速 35%', 'Blasts slow ground units by 35%'],
      ['冰川重炮', 'Glacier battery', '大范围减速 60%', 'Wider blasts slow by 60%']],
    spire: [
      ['裁决', 'Execute', '每 12 秒秒杀高血量非首领', 'Slay the toughest non-boss every 12s'],
      ['回溯', 'Recall', '每 9 秒传回前排地面非首领', 'Warp a ground non-boss back every 9s'],
      ['秘法尖塔', 'Arcane spire', '法术冷却缩短，连锁 7 次', 'Faster spells and 7 chain hits'],
      ['时空尖塔', 'Astral spire', '裁决 7 秒或回溯 5 秒', 'Execute every 7s or recall every 5s']],
    guard: [power, ['坚守', 'Fortify', '卫兵生命 +55%', '+55% guard health'],
      ['铁卫营', 'Iron barracks', '四名卫兵，补员更快', 'Four guards with faster relief'],
      ['王家禁卫', 'Royal guard', '每 2.5 秒补员，快速近战', 'Replacements every 2.5s, faster strikes']],
    quake: [power, ['震域', 'Radius', '地震半径 +28%', '+28% shock radius'],
      ['裂谷塔', 'Fault tower', '震波减速 48%', 'Shock waves slow by 48%'],
      ['地心塔', 'Caldera', '震波减速 56%，持续 2 秒', '56% slow lasting 2s']],
    rocket: [power, blast,
      ['焰火台', 'Sky lantern', '扩大空地爆炸范围', 'Larger air and ground blasts'],
      ['星火台', 'Starfall', '主动全屏齐射，冷却 38 秒', 'Activate a global salvo every 38s']],
    eagle: [power, range,
      ['双翼塔', 'Twin wings', '同时扑击两名空中敌人', 'Hunts two flyers at once'],
      ['鹰王塔', 'Sky sovereign', '同时扑击三名空中敌人', 'Hunts three flyers at once']],
  };
  function guide(kind) {
    return paths[kind].map(([zh, en, detail, info]) => ({ name: text(zh, en), detail: text(detail, info) }));
  }
  function valid(t, branch) {
    if (t.lvl >= MAX) return false;
    return t.lvl === FORK ? branch === 'power' || branch === 'range' : branch == null;
  }
  function stats(kind, branch) {
    const base = buildingStats(kind);
    if (!branch || kind === 'spire') return base;
    const [key, factor] = branch === 'power' ? ['dmg', 1.35]
      : kind === 'guard' ? ['hp', 1.55]
      : base.splash ? ['splash', 1.32] : ['range', 1.28];
    return { ...base, [key]: base[key].map((v, i) => i <= FORK ? v : Math.round(v * factor * 100) / 100) };
  }
  function title(t) {
    return t.lvl >= 6 ? guide(t.kind)[t.lvl - 4].name : CinderText.label(t.def.name);
  }
  function next(t) {
    if (t.lvl === FORK) return text('选择专精 · 两路均可提速', 'Choose a path · both gain speed');
    if (t.lvl === 4) return text('下级 · 攻速提高', 'Next · faster attacks');
    if (t.lvl === MAX) return text('已满级', 'Max level');
    if (t.lvl >= 5) return guide(t.kind)[t.lvl - 3].name;
    return text('基础升级 ', 'Basic ') + (t.lvl + 1) + '/3';
  }
  const live = m => m.vis && !m.dead && m.hp > 0;
  const inRange = (t, m) => dist2(t.x, t.z, m.x, m.z) <= t.range * t.range;
  const ready = t => t.alive && t.state === 'active' && !t.skillCD && !(t.stun > 0) && !Siege.disabled(t);
  function spell(t) {
    const execute = t.branch === 'power';
    let target = null;
    for (const m of G.mons) {
      if (!live(m) || m.def.boss || !inRange(t, m)) continue;
      if (!execute && (m.fly || m.s < G.B.cave.s + 5 || m.recalledUntil > G.t)) continue;
      if (!target || (execute ? m.hp > target.hp : m.s > target.s)) target = m;
    }
    if (!target) return;
    const m = target, p = t.w(t.mounts.crystal, {}), to = [m.x, m.y + m.hitH, m.z];
    fxBolt([p.x, p.y, p.z], to, .38, execute ? [2, .45, 1] : [.4, 1.7, 2.3], .17);
    sfx('zap', t.x, t.z, 1, .8);
    const rank = Math.max(0, t.lvl - 5);
    if (execute) {
      t.skillCD = [12, 9, 7][rank];
      fxTimed(5, ...to, 3, 3, 2, .35, .8, 1, .35);
      hitMonster(m, m.hp * (m.eth ? 2 : 1), 'bolt', 0, 0, t);
    } else {
      t.skillCD = [9, 7, 5][rank];
      // Release both sides of any melee lock before moving the victim.
      for (const f of G.men) if (f.target === m) releaseFootmanTarget(f);
      m.foe = null; m.atk = -1; m.ks = m.kl = 0;
      m.s = Math.max(G.B.cave.s + 2, m.s - 8 - 2 * rank);
      m.prog = m.s / G.B.L; m.recalledUntil = G.t + 14;
      const q = pathAt(G.B, m.s, {});
      m.x = q.x - q.tz * m.lat; m.y = q.y; m.z = q.z + q.tx * m.lat;
      for (const pos of [to, [m.x, m.y + m.hitH, m.z]]) fxTimed(4, ...pos, 3, 3, .3, 1.6, 2, 1, .42);
    }
  }
  function flare(a, m) {
    // Snapshot the tier at launch. Later upgrades cannot change an arrow in flight.
    const bonus = a.tier === MAX && (m.def.boss || m.def.armor) ? 1.45 : 1;
    hitMonster(m, a.dmg * bonus, 'fire', a.dx, a.dz, a.tower);
    fxTimed(4, a.x, a.y, a.z, 2.5, 2.5, 2, .6, .14, .8, .23);
    for (let i = 0, n = G.mons.length; i < n; i++) {
      const o = G.mons[i];
      if (o !== m && live(o) && dist2(o.x, o.z, a.x, a.z) < 1.56) hitMonster(o, a.dmg * .28, 'fire', 0, 0, a.tower);
    }
  }
  function special(t) {
    if (G.phase !== 'play' || t.cool > 0) return;
    const d = t.def, i = t.lvl, damage = d.dmg[i];
    const m = findTarget(t.x, t.z, t.range, d.air, true);
    if (!m) return;
    t.cool = d.rate[i];
    const p = t.w(t.mounts.lightAt, {}), from = [p.x, p.y, p.z];
    if (t.kind === 'quake') {
      FX.shake = Math.min(1, FX.shake + .16);
      sfx('bossStep', t.x, t.z, .65, .2);
      const diameter = t.range * 2;
      fxTimed(4, t.x, t.y + .18, t.z, diameter, diameter, 1.9, .93, .26, .8, .6, { ground: true });
      for (let j = 0, n = G.mons.length; j < n; j++) {
        const o = G.mons[j];
        if (o.fly || !live(o) || !inRange(t, o)) continue;
        slowMonster(o, d.slow[i], i === MAX ? 2 : 1.35);
        fxDust(o.x, o.y + .08, o.z, 3, .7);
        hitMonster(o, damage, 'blast', 0, 0, t);
      }
    } else if (t.kind === 'eagle') {
      const dive = o => {
        fxBolt(from, [o.x, o.y + o.hitH, o.z], .18, [.68, 1.45, 2], .085);
        hitMonster(o, damage * (o.fly ? 1 : .2), 'wind', 0, 0, t);
      };
      dive(m);
      if (m.fly && i >= 6) {
        let extra = i - 5;
        for (const o of G.mons) if (o !== m && o.fly && live(o) && inRange(t, o)) {
          dive(o); if (--extra === 0) break;
        }
      }
      sfx('bow', t.x, t.z, .7, 1);
    } else {
      const to = [m.x, m.y + m.hitH, m.z], radius = d.splash[i];
      fxBolt(from, to, .18, [2.2, 1.1, .25], .09);
      fxTimed(5, ...to, 2 * radius, 2 * radius, 2, .9, .2, .85, .35);
      fxSparks(...to, 9, 4, 3, 2, .6);
      sfx('explode', m.x, m.z, .5, .3);
      for (let j = 0, n = G.mons.length; j < n; j++) {
        const o = G.mons[j];
        if (live(o) && dist2(m.x, m.z, o.x, o.z) <= radius * radius) {
          hitMonster(o, damage * (m === o ? 1 : .6), 'blast', 0, 0, t);
        }
      }
    }
  }
  function salvo(t) {
    if (G.phase !== 'play' || G.paused || t.kind !== 'rocket' || t.lvl !== MAX || !ready(t)) return false;
    const targets = G.mons.filter(live);
    if (!targets.length) return false;
    t.skillCD = SALVO_CD;
    sfx('horn', t.x, t.z, 1.1);
    FX.shake = Math.min(1, FX.shake + .35);
    for (const m of targets) {
      if (!live(m)) continue;
      const y = m.y + m.hitH;
      fxBolt([m.x + .4, y + 5, m.z], [m.x, y, m.z], .32, [2.1, .84, .25], .13);
      fxTimed(5, m.x, y, m.z, 2.8, 2.8, 2.2, .72, .21, .95, .5);
      hitMonster(m, t.def.dmg[MAX] * 2, 'blast', 0, 0, t);
    }
    UI.banner(text('星火齐射', 'Starfall'), 1.25, false);
    return true;
  }
  return { FORK, MAX, SALVO_CD, guide, title, next, valid, stats, ready, spell, special, flare, salvo };
})();
