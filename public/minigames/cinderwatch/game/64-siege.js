// A curse belongs to the tower, never the pad. Rebuilding on a sold or
// destroyed tower's site must not transfer a pending spell to its replacement.
const Siege = (() => {
  const tr = (zh, en) => CinderText.zh() ? zh : en;
  const spells = {
    freeze:  { windup: 4, ward: 10, color: [.36, 1.25, 2.5], flash: 0x7cdcff },
    damage:  { windup: 4, ward: 18, color: [2.4, 1.1, .16], flash: 0xffa239 },
    destroy: { windup: 6, ward: 25, color: [3, .24, .17], flash: 0xff5238 },
  };
  let castWave = 0;

  function bossSpell(type) {
    if (G.level >= 6 && (type === 'ogre' || type === 'colossus')) return 'destroy';
    if (G.level >= 3 && (type === 'giant' || type === 'ogre' || type === 'colossus')) return 'damage';
    if (G.level >= 2 && (type === 'jotun' || type === 'king')) return 'freeze';
    return null;
  }

  function brief() {
    switch (bossSpell(bossType())) {
      case 'freeze': return tr('首领能冰封塔 5 秒，点塔可加固或解冻。', 'Boss freezes towers for 5s. Tap to ward or thaw.');
      case 'damage': return tr('首领能使塔攻速减半，点塔可加固或修理。', 'Boss halves attack speed. Tap to ward or repair.');
      case 'destroy': return tr('首领能摧毁塔，预警时点塔加固。', 'Boss can destroy towers. Tap a marked tower to ward it.');
      default: return '';
    }
  }

  // The Jotun's existing short area stun ticks in Tower.update. A longer
  // single-target freeze has its own clock, including during construction.
  function disabled(t) { return t.siege?.threat === 'freeze' && !t.siege.source; }
  function speed(t) { return t.siege?.threat === 'damage' && !t.siege.source ? .5 : 1; }
  function casting(m) { return m.vis && !m.dead && !m.dying && m.hp > 0; }

  function service(t) {
    if (!t?.alive || G.phase !== 'play') return null;
    const s = t.siege;
    if (s?.source && casting(s.source)) {
      return { kind: 'ward', label: tr('加固', 'Ward'), cost: spells[s.threat].ward, threat: s.threat, left: s.left };
    }
    if (speed(t) < 1) return { kind: 'repair', label: tr('修理', 'Repair'), cost: 28, threat: 'damage', left: 0 };
    if (disabled(t) || t.stun > 0) {
      return { kind: 'thaw', label: tr('解冻', 'Thaw'), cost: 14, threat: 'freeze', left: Math.max(s?.left || 0, t.stun || 0) };
    }
    return null;
  }

  function label(t) {
    const action = service(t);
    if (!action) return '';
    if (action.kind === 'repair') return tr('攻速 -50%', 'Rate -50%');
    const name = action.kind === 'thaw' ? tr('冰封', 'Frozen')
      : action.threat === 'destroy' ? tr('摧毁!', 'Raze!')
      : action.threat === 'damage' ? tr('破损!', 'Break!') : tr('冻结!', 'Frost!');
    return name + ' ' + Math.ceil(action.left) + 's';
  }

  function repair(t, byPlayer) {
    const action = service(t);
    if (!action || G.gold < action.cost || t.pad.tower !== t || !G.towers.includes(t)) return false;
    G.gold -= action.cost;
    UI.goldShown = Math.min(UI.goldShown, G.gold);
    t.siege = null;
    if (action.kind === 'thaw') t.stun = 0;
    lightFlash(t.x, t.y + 1.8, t.z, 0x95ffcd, 220, .4, 8);
    UI.ping(t.x, t.y, t.z, byPlayer);
    sfx('buildDone', t.x, t.z, .65);
    return true;
  }

  function mark() {
    // One attempt per wave, even if the caster is killed during windup.
    // Reserve the last wave for the boss and never attack the opening patrol.
    if (G.level < 2 || G.k < 3 || castWave === G.k) return;
    for (const m of G.mons) {
      if (!casting(m)) continue;
      const threat = G.k === 5 ? bossSpell(m.type)
        : G.level >= 4 && m.type === 'necro' ? 'freeze'
        : G.level >= 5 && m.type === 'golem' ? 'damage' : null;
      if (!threat) continue;
      let target = null, nearest = G.k === 5 ? 100 : 49;
      for (const t of G.towers) {
        if (!t.alive || t.state !== 'active' || t.siege || t.stun > 0) continue;
        const d = dist2(t.x, t.z, m.x, m.z);
        if (d < nearest) { nearest = d; target = t; }
      }
      if (!target) continue;
      castWave = G.k;
      target.siege = { threat, source: m, left: spells[threat].windup };
      sfx('charge', target.x, target.z, 1);
      if (UI.playerActive()) {
        UI.banner(tr(CinderText.label(m.def.name) + '施法 · 点塔加固', 'Tap marked tower to ward'), 1.9, false);
      }
      return;
    }
  }

  // Use the existing sprite and segment batches. The arc and travelling
  // pulse are deterministic, so even a cancelled cast cannot reroll a wave.
  function draw(t, s) {
    const { color, windup } = spells[s.threat];
    const y = t.y + t.mounts.top, m = s.source;
    if (m) {
      const u = 1 - s.left / windup;
      const pulse = .78 + .22 * Math.cos(G.t * 8);
      const size = 6.4 - 2.6 * u;
      FX.add.push(t.x, t.y + .13, t.z, size, size, 0, 0, ...color, pulse, 4, 0, .45, 1);
      let x0 = m.x, y0 = m.y + m.hitH, z0 = m.z;
      for (let i = 1; i <= 16; i++) {
        const a = i / 16, x = m.x + (t.x - m.x) * a, z = m.z + (t.z - m.z) * a;
        const h = (m.y + m.hitH) * (1 - a) + y * a + 7 * a * (1 - a);
        const bright = Math.abs(a - u) < .08;
        FX.segs.push(x0, y0, z0, .042, x, h, z, bright ? .14 : .042, ...color, bright ? 1 : .32);
        x0 = x; y0 = h; z0 = z;
      }
    } else if (s.threat === 'freeze') {
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3, x = t.x + Math.cos(a), z = t.z + Math.sin(a);
        FX.segs.push(x, t.y, z, .15, x, y - (i % 2) * .6, z, .01, ...color, .65);
      }
      FX.add.push(t.x, t.y + 1.5, t.z, 5, 5, 0, 0, ...color, .4, 2, 0, 0, 0);
    } else {
      // Smoulder until repaired, without creating persistent particle objects.
      for (let i = 0; i < 3; i++) {
        const a = (G.t * .58 + i / 3) % 1;
        FX.alpha.push(t.x + a * .5, y + a * 1.9, t.z, 1 + a, 1 + a, i, 0, .13, .1, .1, .8 * (1 - a), 0, i, a, 0);
      }
    }
  }

  function update(dt) {
    if (G.phase !== 'play' || G.paused || !(dt > 0)) return;
    let pending = false;
    for (let i = G.towers.length - 1; i >= 0; i--) {
      const t = G.towers[i], s = t.siege;
      if (!s || !t.alive) continue;
      if (s.source && !casting(s.source)) { t.siege = null; continue; }
      if (s.source || s.threat === 'freeze') {
        s.left -= dt;
        if (s.left <= 1e-8) {
          if (!s.source) { t.siege = null; continue; }
          lightFlash(t.x, t.y + 1.5, t.z, spells[s.threat].flash, 350, .36, 10);
          sfx('zap', t.x, t.z, 1);
          if (s.threat === 'destroy') {
            t.siege = null;
            t.sell(); // Release the pad, guards and lights without a sale refund.
            G.towers.splice(i, 1);
            UI.banner(tr('防御塔被摧毁 · 可重建', 'Tower lost · Rebuild'), 2, false);
            continue;
          }
          s.source = null;
          s.left = s.threat === 'freeze' ? 5 : 0;
        }
      }
      if (s.source) pending = true;
      draw(t, s);
    }
    if (!pending) mark();
  }

  function reset() {
    castWave = 0;
    for (const t of G.towers) t.siege = null;
  }
  return { update, brief, service, repair, disabled, speed, label, reset };
})();
