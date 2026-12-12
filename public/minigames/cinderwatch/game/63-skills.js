// Player orders remain available while the quartermaster builds automatically.
const WatchSkills = (() => {
  let storm = null, company = null;
  const timers = { lightning: 0, reinforce: 0 };

  function config(kind, rank) {
    if (kind !== 'lightning' && kind !== 'reinforce') return null;
    if (rank === undefined) rank = WatchUpgrades.rank(kind);
    if (kind === 'lightning') {
      return { cooldown: 90, duration: 5, radius: (16 + rank) / 5, dps: 32 + 8 * rank };
    }
    return { cooldown: 60, duration: 30 + 2 * rank, radius: 2.5, count: 3, hp: 90 + 20 * rank, damage: 10 + 2 * rank };
  }
  function cooldown(kind) {
    return kind === 'lightning' || kind === 'reinforce' ? timers[kind] : 0;
  }
  function remaining(kind) {
    if (kind === 'lightning') return storm?.left ?? 0;
    if (kind === 'reinforce' && company?.men.some(f => f.alive)) return company.left;
    return 0;
  }

  // The ground height under a bridge is the stream bed. Use the road surface
  // there so the reticle and the actual strike stay above the planks.
  function surface(B, x, z, near = pathNear(B, x, z, 0, B.n)) {
    const y = B.heightAt(x, z), i = near.i;
    return dist2(x, z, B.px[i], B.pz[i]) < ROAD_HALF * ROAD_HALF ? Math.max(y, B.py[i]) : y;
  }
  function target(kind, x, z) {
    const B = G.B, stats = config(kind);
    if (!B || !stats || !Number.isFinite(x) || !Number.isFinite(z) || Math.abs(x) > BH || Math.abs(z) > BH) return null;
    const near = pathNear(B, x, z, 0, B.n);
    if (kind === 'lightning') return { x, y: surface(B, x, z, near), z, radius: stats.radius };
    // Leave room between the formation and the cave/gate geometry.
    const s = clamp(near.s, B.cave.s + 2.2, B.L - 1.8);
    return pathAt(B, s, { s, radius: stats.radius });
  }

  function summon(p, stats) {
    // A temporary rally point owns these footmen, never a buildable pad.
    // They use the same targeting, collisions, combat and death as post guards.
    company = {
      alive: true, pad: p, yaw: Math.atan2(-p.tx, -p.tz), men: [], lvl: 0,
      def: { n: [stats.count], hp: [stats.hp], dmg: [stats.damage] },
      dealt: 0, recent: 0, kills: 0, left: stats.duration,
    };
    for (let i = 0; i < stats.count; i++) {
      const f = spawnFootman(company, p), spot = slotPos(f, {});
      f.x = spot.x; f.z = spot.z; f.y = spot.y + .03;
      f.state = 'ready'; f.onRoad = true; f.vanguard = true;
      fxSparks(f.x, f.y + .1, f.z, 6, 3, .7, 2.5, 1.5, { grav: 2, lo: 1.1, size: .06 });
    }
    fxTimed(4, p.x, p.y + .13, p.z, 4, 4, .4, 2, 1.2, .85, .6, { ground: true });
    lightFlash(p.x, p.y + 1.4, p.z, 0x81ffd1, 180, .45, 8);
    sfx('buildDone', p.x, p.z, .85);
  }
  function dismiss(fade) {
    if (!company) return;
    company.alive = false;
    for (const f of company.men) {
      if (fade && f.alive) fxEmbers(f.x, f.y + .4, f.z, 6, .25, .3, 1, .8);
      releaseFootmanTarget(f);
      f.alive = false; f.gone = true;
      if (f.flame) { removeFlame(f.flame); f.flame = null; }
      const i = G.men.indexOf(f);
      if (i >= 0) G.men.splice(i, 1);
    }
    for (const m of G.mons) if (m.foe?.tower === company) m.foe = null;
    company = null;
  }

  function makeStorm(p, stats) {
    const rim = [];
    for (let i = 0; i <= 40; i++) {
      const a = TAU * i / 40, x = p.x + Math.cos(a) * p.radius, z = p.z + Math.sin(a) * p.radius;
      rim.push(Math.abs(x) <= BH && Math.abs(z) <= BH ? { x, y: surface(G.B, x, z) + .11, z } : null);
    }
    storm = { ...p, rim, left: stats.duration, dps: stats.dps, next: 0, pulse: 0 };
  }
  function discharge(s) {
    const center = [s.x, s.y + .25, s.z];
    const angle = s.pulse * 2.4;
    const high = [s.x + Math.cos(angle) * 1.4, s.y + 8, s.z + Math.sin(angle) * 1.4];
    fxBolt(high, center, .21, [.5, .94, 1.9], .12);
    fxTimed(4, s.x, s.y + .14, s.z, 2 * s.radius, 2 * s.radius, .35, 1.2, 2, .52, .48, { ground: true });
    lightFlash(s.x, s.y + 1.6, s.z, 0x9fd9ff, s.pulse ? 135 : 320, .24, 12);
    if (s.pulse % 3 === 0) sfx('zap', s.x, s.z, s.pulse ? .42 : .9, .7);
    // Apply a pulse only to monsters already present. A slime's offspring
    // participate on the next pulse. Visual arcs are capped, damage is not.
    let arcs = 0;
    for (let i = 0, n = G.mons.length; i < n; i++) {
      const m = G.mons[i];
      if (!m.vis || m.dead || m.hp <= 0 || dist2(s.x, s.z, m.x, m.z) > s.radius * s.radius) continue;
      if (arcs++ < 5) {
        fxBolt(center, [m.x, m.y + m.hitH, m.z], .17, [.38, .78, 1.5], .06);
        fxSparks(m.x, m.y + m.hitH, m.z, 3, 2.2, .8, 1.7, 3, { size: .05 });
      }
      hitMonster(m, s.dps * .5, 'bolt', 0, 0, null);
    }
    s.pulse++;
  }
  function updateStorm(dt) {
    const s = storm;
    // Half-second pulses start on the first simulation step. Count from the
    // original duration so fast-forward and boss slow motion cannot lose a hit.
    s.next -= Math.min(dt, s.left);
    while (s.next < -1e-8) { discharge(s); s.next += .5; }
    s.left -= dt;
    if (s.left < 1e-8) { storm = null; return; }
    for (let i = 1; i < s.rim.length; i++) {
      const a = s.rim[i - 1], b = s.rim[i];
      if (!a || !b) continue;
      const alpha = (.42 + .18 * Math.sin(i * TAU / 10 - G.t * 5)) * sat(s.left * 3);
      FX.segs.push(a.x, a.y, a.z, .043, b.x, b.y, b.z, .043, .32, .97, 1.9, alpha);
    }
  }

  function playing() {
    return G.phase === 'play' && G.lives > 0 && !G.paused && window.stationGame?.phase() === 'playing';
  }
  function cast(kind, x, z) {
    if (!playing() || cooldown(kind) > 0) return false;
    const p = target(kind, x, z);
    if (!p) return false;
    const stats = config(kind);
    if (kind === 'lightning') makeStorm(p, stats);
    else summon(p, stats);
    timers[kind] = stats.cooldown;
    return true;
  }
  function update(dt) {
    if (!playing() || !Number.isFinite(dt) || dt <= 0) return;
    for (const kind in timers) timers[kind] = timers[kind] > dt + 1e-8 ? timers[kind] - dt : 0;
    if (storm) updateStorm(dt);
    if (company) {
      company.left -= dt;
      if (company.left < 1e-8 || !company.men.some(f => f.alive)) dismiss(true);
      else for (const f of company.men) if (f.alive) {
        const glow = company.left < 3 ? .45 + .25 * Math.sin(company.left * 8) : .48;
        FX.add.push(f.x, f.y + .09, f.z, 1.55, 1.55, 0, 0, .22, 1.75, 1.15, glow, 0, 0, 0, 1);
      }
    }
  }
  function reset() {
    dismiss(false);
    storm = null;
    timers.lightning = timers.reinforce = 0;
  }
  return { reset, update, cast, target, cooldown, remaining, config, surface };
})();
