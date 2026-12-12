
const UI = (() => {
  const tr = CinderText.label;
  const U = {
    ctx: null, s: 3, insetTop: 0, goldShown: 0, hurt: 0, coins: [], msg: null, hover: null, menu: null, armed: null, idle: 99, mx: -1, my: -1, inside: false,
    btns: [], hotBtn: null, press: null, gp: { sel: -1, t: 0, prev: [] , active: false }, goldBump: 0, deny: 0, hintT: 0, titleT: 0, rangeMesh: null, padMesh: null, soundRect: null, cmdRect: null, manual: false, moved: 99, focus: 0, slainBump: 0, lastSlain: 0,
    touch: false, ptrs: new Map(), gest: null, lastTap: { t: -9, x: 0, y: 0 }, waveRect: null, followRect: null, menuRect: null, wake: null, panning: false,
    hud: [], tips: [], tip: null, keys: new Set(), sndArmed: false, vvT: 0, vvN: 0,
    skill: null, skillTarget: null, skillNotice: null, skillHint: null, skillTop: 0, flameTaps: 0,
  };
  const COLR = { bg: 'rgba(9,11,17,0.86)', bg2: 'rgba(24,27,38,0.94)', bd: '#5d4c35', bdHi: '#e8b04a', tx: '#efe4cd', dim: '#a79e8a', amber: '#e8b04a', ember: '#ff8a3c', cold: '#8fc7ff', red: '#e5553c', dark: '#0b0d14', ok: '#9fd08a' };
  const _pv = new THREE.Vector3(), _o = new THREE.Vector3(), _d = new THREE.Vector3();
  function proj(x, y, z) { _pv.set(x, y, z).project(R.cam); return { x: (_pv.x * .5 + .5) * R.dw, y: (1 - (_pv.y * .5 + .5)) * R.dh }; }
  U.proj = proj;
  U.playerActive = () => U.manual;
  U.setManual = on => { U.manual = !!on; if (!on) { U.menu = null; U.armed = null; } };
  U.banner = (text, dur, big) => { U.msg = { text, t: 0, dur, big }; };
  U.ping = (x, y, z, byPlayer) => { fxTimed(4, x, y + .12, z, 5, 5, byPlayer ? 1.0 : 1.5, byPlayer ? 1.4 : 1.1, byPlayer ? 1.8 : .5, .7, .55, { ground: true }); };
  U.cancelSkill = () => { U.skill = U.skillTarget = U.skillNotice = U.skillHint = null; };
  U.closeMenu = () => { U.menu = null; U.armed = null; U.cancelSkill(); };
  U.coinFrom = (x, y, z, value) => {
    if (U.coins.length > 70) { U.goldShown += value; return; }
    const p = proj(x, y, z); U.coins.push({ sx: p.x, sy: p.y, t: 0, T: rr(.55, .8), value, cx: p.x + rr(-60, 60) * U.s, cy: p.y - rr(30, 70) * U.s });
  };

  function plate(x, y, w, h, o = {}) {
    const c = U.ctx, s = U.s; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    c.fillStyle = o.bd || COLR.bd; c.fillRect(x + s, y, w - 2 * s, h); c.fillRect(x, y + s, w, h - 2 * s);
    c.fillStyle = o.bg || COLR.bg; c.fillRect(x + 2 * s, y + s, w - 4 * s, h - 2 * s); c.fillRect(x + s, y + 2 * s, w - 2 * s, h - 4 * s);
    if (o.hi) { c.fillStyle = o.hi; c.fillRect(x + 2 * s, y + s, w - 4 * s, s); }
  }
  function text(str, x, y, col, o) { return PX.text(U.ctx, str, x, y, U.s, col || COLR.tx, o); }
  const tw = str => PX.measure(str) * U.s;

  function initUI() {
    const cv = document.getElementById('hud'); U.ctx = cv.getContext('2d'); U.ctx.imageSmoothingEnabled = false;
    const mk = (seg, col) => {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((seg + 1) * 6), 3)); const idx = [];
      for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(idx);
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .5, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide }));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 6; m.seg = seg; R.scene.add(m); return m;
    };
    U.rangeMesh = mk(96, new THREE.Color(1.5, 1.15, .6)); U.padMesh = mk(40, new THREE.Color(2.2, 1.7, .9));
    U.touch = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
    const D = () => R.dpr || 1, pos = e => [e.clientX * D(), e.clientY * D()];
    window.addEventListener('pointerdown', e => {
      const [x, y] = pos(e); U.touch = e.pointerType !== 'mouse'; U.mx = x; U.my = y; U.inside = true; U.gp.active = false; U.moved = 0;
      if (e.button !== 0) { if (e.button === 2) U.closeMenu(); e.preventDefault(); return; }
      U.ptrs.set(e.pointerId, { x, y, x0: x, y0: y });
      audioGesture();
      CAM.za = null;
      if (U.ptrs.size === 1) { const b = btnAt(x, y); U.gest = { mode: 'tap', hud: !!b || hudAt(x, y), btn: b, aim: U.skill }; U.press = b ? b.id : null; }
      else if (U.ptrs.size === 2) { const [a, b] = [...U.ptrs.values()]; U.gest = { mode: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; U.press = null; }
      e.preventDefault();
    }, { passive: false });
    window.addEventListener('pointermove', e => {
      const [x, y] = pos(e), p = U.ptrs.get(e.pointerId);
      if (e.pointerType === 'mouse' || p) { U.mx = x; U.my = y; U.inside = true; U.moved = 0; U.gp.active = false; }
      if (!p) return;
      const g = U.gest;
      if (g && g.mode === 'pinch' && U.ptrs.size >= 2) {
        p.x = x; p.y = y; const [a, b] = [...U.ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
        camPan(cx - g.cx, cy - g.cy); camZoomAt(d / g.d, cx, cy); g.d = d; g.cx = cx; g.cy = cy; return;
      }
      if (g && g.mode === 'tap' && Math.hypot(x - p.x0, y - p.y0) > (U.touch ? 10 : 6) * D()) {
        // Only a drag starting on a skill aims it. Map drags still move the camera.
        if (g.btn?.skill && !inRect(g.btn, x, y)) {
          g.mode = armSkill(g.btn.id, true) ? 'cast' : 'cancel';
          U.press = null;
        } else if (g.btn?.id === 'flame') g.mode = 'cancel';
        else if (!g.hud) { g.mode = 'pan'; U.press = null; }
      }
      if (g && g.mode === 'pan') camPan(x - p.x, y - p.y);
      p.x = x; p.y = y;
    });
    const up = e => {
      const p = U.ptrs.get(e.pointerId); if (!p) return; U.ptrs.delete(e.pointerId); audioGesture(); U.keepAwake();
      const g = U.gest;
      if (U.ptrs.size === 0) {
        const [x, y] = pos(e);
        if (g?.mode === 'cast') {
          if (e.type === 'pointerup' && U.skill === g.btn.id && !skillBlocked(x, y)) castSkill(x, y);
          else U.cancelSkill();
        } else if (g?.mode === 'tap' && e.type === 'pointerup' && g.aim === U.skill) onTap(x, y, g.btn);
        U.gest = null; U.press = null; if (U.touch) U.inside = false;
      }
      else if (g && g.mode === 'pinch') U.gest = { mode: 'pan' };
    };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    window.addEventListener('pointerleave', () => { if (!U.ptrs.size) U.inside = false; });
    document.addEventListener('mouseleave', () => { if (!U.ptrs.size) U.inside = false; });
    window.addEventListener('wheel', e => { const [x, y] = pos(e), d = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY; camZoomTo(camZoomNow() * Math.exp(-clamp(d, -160, 160) * (e.ctrlKey ? .012 : .0024)), x, y, 16); e.preventDefault(); }, { passive: false });
    const stop = e => { if (e.cancelable) e.preventDefault(); };
    for (const ev of ['touchmove', 'touchcancel', 'dblclick', 'gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, stop, { passive: false });
    document.addEventListener('touchstart', e => {
      stop(e); const n = e.touches.length;
      if (n < U.ptrs.size) { const keys = [...U.ptrs.keys()]; for (let i = 0; i < keys.length - n; i++) U.ptrs.delete(keys[i]); if (U.ptrs.size <= 1) { const p = [...U.ptrs.values()][0], btn = p && btnAt(p.x, p.y); U.gest = p ? { mode: 'tap', btn, aim: U.skill, hud: !!btn || hudAt(p.x, p.y) } : null; } }
    }, { passive: false });
    document.addEventListener('touchend', e => { audioGesture(); stop(e); if (!e.touches.length && U.ptrs.size) setTimeout(() => { if (U.ptrs.size) U.dropTouches(); }, 80); }, { passive: false });
    if (window.visualViewport) for (const ev of ['resize', 'scroll']) window.visualViewport.addEventListener(ev, fixPageZoom);
    try { if (localStorage.getItem('cinderwatch.muted') === '1') AU.muted = true; if (!watchLevel) G.best = +localStorage.getItem('cinderwatch.best') || 0; } catch (e) {}
    window.addEventListener('keyup', e => { U.keys.delete(e.code); });
    window.addEventListener('blur', () => { U.keys.clear(); U.cancelSkill(); });
    window.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (PAN[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey) { U.keys.add(e.code); e.preventDefault(); }
      if (e.repeat) return; audioGesture(); U.keepAwake(); U.touch = false;
      const k = e.key;
      if ((e.code === 'KeyQ' || e.code === 'KeyE') && !e.ctrlKey && !e.altKey && !e.metaKey) {
        armSkill(e.code === 'KeyQ' ? 'lightning' : 'reinforce'); e.preventDefault();
      }
      else if ((k === '1' || k === '2') && U.menu?.tower?.lvl === TowerPath.FORK) {
        touchInput(); doUpgrade(U.menu.tower, k === '1' ? 'power' : 'range'); e.preventDefault();
      }
      else if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const rocket = G.towers.find(t => t.kind === 'rocket' && t.lvl === TowerPath.MAX && TowerPath.ready(t));
        if (rocket) fireSalvo(rocket);
      }
      else if (k >= '1' && k <= '4') { U.cancelSkill(); pickKind(TOWER_KINDS[+k - 1]); e.preventDefault(); }
      else if (k === ' ' || k === 'Enter') { callWave(); e.preventDefault(); }
      else if (k === 'Escape') { U.closeMenu(); }
      else if (k === 'u' || k === 'U') { const t = (U.menu && U.menu.tower) || (U.hover && U.hover.tower); if (t) { touchInput(); doUpgrade(t); } }
      else if (k === 'x' || k === 'X' || k === 'Delete' || k === 'Backspace') { const t = U.menu && U.menu.tower; if (t) { touchInput(); if (U.menu.sellArm) doSell(t); else { U.menu.sellArm = true; sfx('uiHover', t.x, t.z, .8); } } }
      else if (k === 'p' || k === 'P') { togglePause(); }
      else if (k === 'Tab') { cycleSpeed(); e.preventDefault(); }
      else if (k === '0') { camReset(); }
      else if (k === 'm' || k === 'M') { setMute(!AU.muted); }
      else if (k === '+' || k === '=') { camZoomBy(1.4); }
      else if (k === '-' || k === '_') { camZoomBy(1 / 1.4); }
      else if (k === 'c' || k === 'C') { toggleCommand(); }
      else if (k === 'f' || k === 'F' || k === 'Home') { camReset(); }
    });
  }
  const PAN = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1], KeyA: [1, 0], KeyD: [-1, 0], KeyW: [0, 1], KeyS: [0, -1] };
  function togglePause() { G.paused = !G.paused; U.cancelSkill(); sfx('uiClick', CAM.x, CAM.z, .6); }
  function cycleSpeed() { G.speed = G.speed % 3 + 1; if (G.paused) G.paused = false; sfx('uiClick', CAM.x, CAM.z, .6); }
  function soundTap() { if (AU.ready && U.sndArmed) setMute(!AU.muted); }
  U.sawMonster = type => { if (G.seen[type]) return; G.seen[type] = 1; if (MON[type].tip && U.tips.length < 4) U.tips.push(type); };
  U.keepAwake = () => { try { if (navigator.wakeLock && !document.hidden && (!U.wake || U.wake.released)) navigator.wakeLock.request('screen').then(w => { U.wake = w; }, () => {}); } catch (e) {} };
  U.dropTouches = () => { U.ptrs.clear(); U.gest = null; U.press = null; if (U.touch) U.inside = false; };
  function fixPageZoom() {
    const vv = window.visualViewport, m = document.getElementById('vp'); if (!vv || !m || Math.abs(vv.scale - 1) < .02) { U.vvN = 0; return; }
    const now = performance.now(); if (now - U.vvT < 250 || U.vvN > 12) return; U.vvT = now; U.vvN++;
    const c = 'width=device-width,initial-scale=1,minimum-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
    m.setAttribute('content', c + ',shrink-to-fit=no'); setTimeout(() => { m.setAttribute('content', c); try { window.scrollTo(0, 0); } catch (e) {} resizeRenderer(); }, 40);
  }
  function setMute(b) { AU.setMuted(b); try { localStorage.setItem('cinderwatch.muted', b ? '1' : '0'); } catch (e) {} }
  function buzz(p) { if (U.touch && navigator.vibrate) { try { navigator.vibrate(p); } catch (e) {} } }
  function inRect(r, x, y, min = 0) {
    if (!r) return false; const m = min * (R.dpr || 1), mw = Math.max(0, m - r.w) / 2, mh = Math.max(0, m - r.h) / 2;
    return x >= r.x - mw && x <= r.x + r.w + mw && y >= r.y - mh && y <= r.y + r.h + mh;
  }
  function btnAt(x, y) {
    // On short screens the expanded 44px touch zones can overlap the next
    // row. Prefer the actual painted button and keep the HUD below a card inert.
    const hit = buttons => buttons.find(b => inRect(b, x, y)) ||
      (U.touch && buttons.find(b => b.id !== 'flame' && inRect(b, x, y, 44)));
    return hit(U.btns) || (!hudAt(x, y) && hit(U.hud)) || null;
  }
  function hudAt(x, y) { return inRect(U.menuRect, x, y, 0); }
  const skillKinds = ['lightning', 'reinforce'];
  const skillColor = kind => kind === 'lightning' ? COLR.cold : COLR.amber;
  function skillBlocked(x, y) {
    return x < 0 || y < 0 || x >= R.dw || y >= R.dh || btnAt(x, y) || hudAt(x, y)
      || inRect(U.statsRect, x, y) || inRect(U.waveBox, x, y);
  }
  function skillReady(kind) {
    return G.phase === 'play' && !G.paused && WatchSkills.cooldown(kind) <= 0;
  }
  function skillError(kind, outside = false) {
    U.skillNotice = { kind, outside, until: performance.now() + 1350 };
    sfx('uiDeny', CAM.x, CAM.z, .5); buzz(20);
    return false;
  }
  function armSkill(kind, drag = false) {
    if (G.phase !== 'play') return false;
    if (!skillReady(kind)) return skillError(kind);
    const cancel = U.skill === kind && !drag;
    U.closeMenu(); U.btns.length = 0; U.hotBtn = U.menuRect = U.hover = null;
    U.gp.active = false; U.lastTap.t = -9;
    if (!cancel) U.skill = kind;
    sfx('uiClick', CAM.x, CAM.z, .7); buzz(6);
    return !cancel;
  }
  function skillPoint(mx, my) {
    if (!U.skill || !G.B || skillBlocked(mx, my)) return null;
    // Intersect the orthographic camera ray with the heightfield, not a flat y=0 plane.
    _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(R.cam);
    R.cam.getWorldDirection(_d);
    let lo = -12, hi = 16, x, z;
    for (let i = 0; i < 13; i++) {
      const h = (lo + hi) * .5, t = (h - _o.y) / _d.y;
      x = _o.x + _d.x * t; z = _o.z + _d.z * t;
      if (h < WatchSkills.surface(G.B, x, z)) lo = h; else hi = h;
    }
    return WatchSkills.target(U.skill, x, z);
  }
  function castSkill(mx, my) {
    const kind = U.skill;
    if (!kind || !skillReady(kind) || skillBlocked(mx, my)) return;
    const point = skillPoint(mx, my);
    if (!point || !WatchSkills.cast(kind, point.x, point.z)) { skillError(kind, !point); return; }
    U.cancelSkill(); U.lastTap.t = -9; buzz(18);
  }
  function drawAim() {
    U.skillTarget = null;
    if (!U.skill || !U.inside || U.panning || U.gest?.mode === 'pinch' || skillBlocked(U.mx, U.my)) return;
    const c = U.ctx, s = U.s, color = skillColor(U.skill), p = U.skillTarget = skillPoint(U.mx, U.my);
    if (!p) {
      text('X', U.mx, U.my - 4 * s, COLR.red, { align: 'c', outline: COLR.dark });
      return;
    }
    const q = proj(p.x, p.y + .1, p.z);
    c.save();
    if (U.skill === 'reinforce' && Math.hypot(q.x - U.mx, q.y - U.my) > 6 * s) {
      c.beginPath(); c.moveTo(U.mx, U.my); c.lineTo(q.x, q.y);
      c.setLineDash([3 * s, 2 * s]); c.lineWidth = s; c.strokeStyle = color; c.stroke(); c.setLineDash([]);
    }
    // Match the storm's footprint on the road surface, including bridges.
    c.beginPath();
    for (let i = 0; i < 40; i++) {
      const a = TAU * i / 40, x = p.x + Math.cos(a) * p.radius, z = p.z + Math.sin(a) * p.radius;
      const v = proj(x, WatchSkills.surface(G.B, x, z) + .11, z);
      c.lineTo(Math.round(v.x), Math.round(v.y));
    }
    c.closePath(); c.fillStyle = color; c.globalAlpha = .18; c.fill();
    c.globalAlpha = .7; c.lineWidth = 2 * s; c.strokeStyle = COLR.dark; c.stroke();
    c.globalAlpha = 1; c.lineWidth = s; c.strokeStyle = color; c.stroke();
    c.translate(Math.round(q.x), Math.round(q.y));
    for (let i = 0; i < 4; i++) {
      c.fillStyle = COLR.dark; c.fillRect(-s, 2 * s, 3 * s, 5 * s);
      c.fillStyle = color; c.fillRect(0, 3 * s, s, 3 * s); c.rotate(PI / 2);
    }
    c.restore();
  }
  function drawSkill(kind, x, y, w, h, hot, zh) {
    const c = U.ctx, s = U.s, bolt = kind === 'lightning', color = skillColor(kind);
    const cd = WatchSkills.cooldown(kind), left = Math.ceil(WatchSkills.remaining(kind));
    const active = U.skill === kind, down = U.press === kind;
    const key = bolt ? 'Q' : 'E', name = zh ? (bolt ? '闪电' : '援军') : (bolt ? 'Bolt' : 'Squad');
    U.hud.push({ id: kind, x, y, w, h, hud: true, skill: true, fn: () => armSkill(kind) });
    if (hot) U.hudHot = true;
    if (down) y += s;
    plate(x, y, w, h, {
      bg: active ? (bolt ? '#143252' : '#47341b') : COLR.bg2,
      bd: active || hot || down || left ? color : cd > 0 || G.paused ? '#494249' : COLR.bd,
      hi: active ? color : null,
    });
    const top = left ? (zh ? '生效 ' : 'Live ') + left + 's' : (!U.touch && !cd && !active ? key + ' ' : '') + name;
    const bottom = active ? (zh ? '取消' : 'Cancel') : cd > 0 ? (zh ? '冷却 ' : 'CD ') + Math.ceil(cd) + 's' : '';
    const dim = G.paused || (cd > 0 && !left);
    const image = w > 43 * s;
    const k = Math.max(1, Math.min(s, Math.floor((w - (image ? 19 : 4) * s) / Math.max(PX.measure(top), PX.measure(bottom)))));
    const tx = x + w / 2 + (image ? 7 * s : 0), ty = y + h / 2 - (bottom ? 8.5 : 3.5) * k;
    if (image) PX.icon(c, kind, x + 3 * s, y + (h - 12 * s) / 2, s, dim ? .45 : 1);
    PX.text(c, top, tx, ty, k, dim ? COLR.dim : active || left ? color : COLR.tx, { align: 'c' });
    if (bottom) PX.text(c, bottom, tx, ty + 10 * k, k, COLR.tx, { align: 'c' });
    if (cd > 0) {
      c.fillStyle = '#463e36'; c.fillRect(x + 3 * s, y + h - 3 * s, w - 6 * s, s);
      c.fillStyle = color; c.fillRect(x + 3 * s, y + h - 3 * s, Math.round((w - 6 * s) * sat(1 - cd / WatchSkills.config(kind).cooldown)), s);
    }
  }
  function drawSkillHint(hover, bottom, maxW, zh) {
    if (U.skillNotice && performance.now() > U.skillNotice.until) U.skillNotice = null;
    U.skillHint = null;
    const kind = U.skillNotice?.kind || U.skill || hover;
    if (!kind || U.menu || G.phase !== 'play') return;
    const stats = WatchSkills.config(kind), bolt = kind === 'lightning', s = U.s;
    const title = zh ? (bolt ? '闪电' : stats.count + ' 人援军') : bolt ? 'Lightning' : stats.count + ' guards';
    const info = title + ' · ' + stats.duration + 's · ' + (zh ? '冷却 ' : 'CD ') + stats.cooldown + 's';
    const cd = Math.ceil(WatchSkills.cooldown(kind));
    let hint = zh ? (bolt ? '点地图释放，攻击空中和地面敌人' : '点地图，援军自动驻守最近道路')
      : (U.touch ? 'Tap ' : 'Click ') + (bolt ? 'map · air + ground' : 'near road to rally');
    if (G.paused) hint = zh ? '继续游戏后可使用' : 'Resume to cast';
    else if (U.skillNotice?.outside) hint = zh ? '请瞄准地图内的位置' : 'Choose a spot on the map';
    else if (cd) hint = zh ? cd + ' 秒后可再次使用' : 'Ready in ' + cd + 's';
    const lines = R.cssH < 440 ? [U.skill || U.skillNotice ? hint : info] : [info, hint];
    const width = Math.max(...lines.map(PX.measure));
    const k = Math.max(1, Math.min(s, Math.floor((maxW - 8 * s) / width)));
    const w = width * k + 8 * s, h = (lines.length * 10 + 5) * k;
    const x = Math.round((R.dw + R.safe[0] - R.safe[2] - w) / 2), y = bottom - h;
    U.skillHint = { x, y, w, h };
    // Aiming near the lower edge must reveal the road underneath this caption.
    if (U.skillTarget && (U.my >= y - 10 * s || proj(U.skillTarget.x, U.skillTarget.y, U.skillTarget.z).y >= y - 10 * s)) return;
    plate(x, y, w, h, { bd: skillColor(kind) });
    lines.forEach((line, i) => PX.text(U.ctx, line, x + w / 2, y + (4 + 10 * i) * k, k, i ? COLR.tx : skillColor(kind), { align: 'c' }));
  }
  function callWave() { touchInput(); if (callWaveEarly()) { sfx('uiClick', CAM.x, CAM.z, .8); buzz(10); } else sfx('uiDeny', CAM.x, CAM.z, .5); }
  function audioGesture() { if (!AU.ready) AU.unlock(); }
  function touchInput() { U.idle = 0; U.manual = true; }
  function toggleCommand() { U.setManual(!U.manual); U.idle = 0; sfx('uiClick', CAM.x, CAM.z, .8); }
  function deny() { U.deny = 1; sfx('uiDeny', CAM.x, CAM.z, .6); buzz([18, 40, 18]); }
  function doBuild(pad, kind) { touchInput(); if (buildTower(pad, kind, true)) { sfx('uiClick', pad.x, pad.z, .8); buzz(12); U.menu = null; U.armed = null; return true; } deny(); return false; }
  function fireSalvo(t) {
    if (!TowerPath.salvo(t)) {
      if (TowerPath.ready(t) && !G.paused) U.banner(CinderText.zh() ? '等待敌人进入战场' : 'Wait for enemies', 1.2, false);
      deny(); return;
    }
    U.closeMenu(); buzz(18);
  }
  function doUpgrade(t, branch) {
    if (!branch && t.lvl === TowerPath.FORK) {
      U.menu = { pad: t.pad, tower: t, t: .2, focus: 0, sellArm: false };
      return;
    }
    if (upgradeTower(t, true, branch)) { sfx('uiClick', t.x, t.z, .8); buzz(12); U.menu = null; return true; } deny(); return false; }
  function doSell(t) { if (sellTower(t)) { U.menu = null; return true; } return false; }
  function pickKind(kind) {
    touchInput();
    if (U.menu && U.menu.pad && !U.menu.pad.tower) { doBuild(U.menu.pad, kind); return; }
    if (U.hover && !U.hover.tower) { doBuild(U.hover.pad, kind); return; }
    if (U.gp.active && U.gp.sel >= 0 && !G.B.pads[U.gp.sel].tower) { doBuild(G.B.pads[U.gp.sel], kind); return; }
    U.armed = U.armed === kind ? null : kind; U.menu = null; sfx('uiHover', CAM.x, CAM.z, .7);
  }
  function pickPad(mx, my) {
    if (!G.B || G.phase !== 'play') return null;
    const cam = R.cam; _o.set(mx / R.dw * 2 - 1, 1 - my / R.dh * 2, -1).unproject(cam); cam.getWorldDirection(_d);
    let best = null, bd = 1e9; const slop = U.touch ? clamp(24 * (R.viewW || 40) / (R.cssW || 800), 1.55, 2.3) : 1.55;
    for (const pad of G.B.pads) {
      const top = pad.tower ? Math.min(3.4, pad.tower.mounts ? pad.tower.mounts.top : 2) : .1;
      for (let h = 0; h <= top; h += .6) {
        const t = (pad.y + h - _o.y) / _d.y, x = _o.x + _d.x * t, z = _o.z + _d.z * t, d = Math.hypot(x - pad.x, z - pad.z), r = h === 0 ? slop : slop - .55;
        if (d < r && d + h * .01 < bd) { bd = d; best = pad; }
      }
    }
    return best ? { pad: best, tower: best.tower } : null;
  }
  function tapFlame() {
    if (G.phase !== 'play' || ++U.flameTaps < 11) return;
    U.flameTaps = 0;
    G.gold += 99999;
    U.goldShown = G.gold;
    U.goldBump = 1;
    U.banner(CinderText.zh() ? '金币 +99999' : '+99999 gold', 1.4, false);
    sfx('coin', CAM.x, CAM.z, .65);
  }
  function onTap(x, y, held) {
    const now = performance.now();
    if (held?.skill && !inRect(held, x, y, U.touch ? 44 : 8)) return;
    if (U.skill && !held) { castSkill(x, y); return; }
    if (U.skill && held && !inRect(held, x, y, U.touch ? 44 : 8)) return;
    const b = held && inRect(held, x, y, U.touch ? 44 : 8) ? held : btnAt(x, y);
    if (b?.id === 'flame' && (held !== b || !inRect(b, x, y))) return;
    if (b) { if (!b.hud) touchInput(); b.fn(); return; }
    if (inRect(U.menuRect, x, y, 0)) return;
    const h = pickPad(x, y);
    if (h) {
      touchInput(); U.lastTap.t = -9;
      if (!h.tower && U.armed) { doBuild(h.pad, U.armed); return; }
      if (U.menu && U.menu.pad === h.pad) { U.menu = null; return; }
      U.menu = { pad: h.pad, tower: h.tower, t: 0, focus: 0, sel: null, sellArm: false }; U.armed = null; sfx('uiHover', h.pad.x, h.pad.z, .9); buzz(6); return;
    }
    if (U.menu || U.armed) { U.menu = null; U.armed = null; U.lastTap.t = -9; return; }
    if (now - U.lastTap.t < 330 && Math.hypot(x - U.lastTap.x, y - U.lastTap.y) < 40 * (R.dpr || 1)) { U.lastTap.t = -9; if (CAM.man && CAM.mzoom > 1.3) camReset(); else camZoomTo(Math.max(1.9, (CAM.man ? CAM.mzoom : CAM.zoom) * 1.6), x, y); }
    else { U.lastTap.t = now; U.lastTap.x = x; U.lastTap.y = y; }
  }
  function setRing(mesh, cx, cz, radius, width) {
    const P = mesh.geometry.attributes.position, a = P.array, H = G.B.heightAt, n = mesh.seg;
    for (let i = 0; i <= n; i++) { const t = i / n * TAU, c = Math.cos(t), s = Math.sin(t); for (let k = 0; k < 2; k++) { const r = radius + (k ? width : 0), x = cx + c * r, z = cz + s * r, o = (i * 2 + k) * 3; a[o] = x; a[o + 1] = H(x, z) + .1; a[o + 2] = z; } }
    P.needsUpdate = true; mesh.visible = true;
  }
  function pollGamepad(dt) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : []; let gp = null; for (const p of pads) if (p && p.connected) { gp = p; break; }
    if (!gp || !G.B || G.phase !== 'play') return;
    const st = U.gp, b = i => !!(gp.buttons[i] && gp.buttons[i].pressed), was = i => !!st.prev[i], hit = i => b(i) && !was(i);
    if (U.skill) {
      if (hit(1)) U.cancelSkill();
      for (let i = 0; i < 16; i++) st.prev[i] = b(i);
      return;
    }
    let ax = (Math.abs(gp.axes[0]) > .5 ? Math.sign(gp.axes[0]) : 0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), ay = (Math.abs(gp.axes[1]) > .5 ? Math.sign(gp.axes[1]) : 0) + (b(13) ? 1 : 0) - (b(12) ? 1 : 0);
    st.t -= dt;
    if ((ax || ay) && st.t <= 0) {
      st.t = .22; st.active = true; touchInput(); audioGesture();
      if (U.menu) { const n = U.btns.length || 1; U.menu.focus = ((U.menu.focus + (ax || ay)) % n + n) % n; sfx('uiHover', CAM.x, CAM.z, .6); }
      else {
        const P = G.B.pads; if (st.sel < 0) st.sel = 0; const cur = proj(P[st.sel].x, P[st.sel].y, P[st.sel].z); let best = -1, bs = 1e9;
        P.forEach((p, i) => { if (i === st.sel) return; const q = proj(p.x, p.y, p.z), dx = q.x - cur.x, dy = q.y - cur.y, along = dx * ax + dy * ay; if (along <= 4) return; const off = Math.abs(-dx * ay + dy * ax), sc = along + off * 2.2; if (sc < bs) { bs = sc; best = i; } });
        if (best >= 0) { st.sel = best; sfx('uiHover', CAM.x, CAM.z, .6); }
      }
    }
    if (!ax && !ay) st.t = 0;
    if (hit(0)) { touchInput(); audioGesture(); st.active = true; if (st.sel < 0) st.sel = 0; if (U.menu) { const bt = U.btns[U.menu.focus]; if (bt) bt.fn(); } else { const pad = G.B.pads[st.sel]; U.menu = { pad, tower: pad.tower, t: 0, focus: 0, sel: null, sellArm: false }; sfx('uiHover', pad.x, pad.z, .9); } }
    if (hit(1)) { U.closeMenu(); touchInput(); }
    if (hit(2)) { const pad = st.sel >= 0 ? G.B.pads[st.sel] : null; if (pad && pad.tower) { touchInput(); doUpgrade(pad.tower); } }
    if (hit(3) || hit(9)) callWave();
    for (let i = 0; i < 16; i++) st.prev[i] = b(i);
  }

  function update(dt) {
    U.idle += dt; U.moved += dt; U.hurt = Math.max(0, U.hurt - dt * 1.6); U.goldBump = Math.max(0, U.goldBump - dt * 5); U.deny = Math.max(0, U.deny - dt * 3); U.titleT += dt; U.slainBump = Math.max(0, U.slainBump - dt * 4);
    if (G.slain !== U.lastSlain) { U.lastSlain = G.slain; U.slainBump = 1; }
    { const dpr = R.dpr || 1, iw = n => PX.iconSize(n)[0], m3 = PX.measure('000'); let sc = Math.max(2, Math.round(clamp(Math.min(R.cssH / 430, R.cssW / 225), 1.6, 4) * dpr));
      let st = 4; for (const [ic, v] of [['flame', G.lives], ['coin', Math.floor(U.goldShown)], ['skull', G.slain]]) st += iw(ic) + 8 + Math.max(PX.measure('' + v), m3);
      const cm = Math.max(iw('helm') + 3 + PX.measure(tr('AI commander')), PX.measure(tr(U.touch ? 'Tap a pad to play' : 'Click a pad to take over'))) + 12, minS = Math.max(2, Math.ceil(1.3 * dpr));
      while (sc > minS && (st + cm + 13) * sc + R.safe[0] + R.safe[2] > R.dw) sc--;
      U.s = sc; }
    U.panning = !!(U.gest && U.gest.mode === 'pan');
    if (AU.ready && !U.ptrs.size) U.sndArmed = true;
    if (U.keys.size) { let kx = 0, ky = 0; for (const k of U.keys) { kx += PAN[k][0]; ky += PAN[k][1]; } if (kx || ky) { CAM.za = null; camPan(kx * R.dh * .9 * dt, ky * R.dh * .9 * dt); } }
    if (U.tip) { U.tip.t += dt; if (U.tip.t > 5.2) U.tip = null; } else if (U.tips.length && U.titleT > 7.5) U.tip = { type: U.tips.shift(), t: 0 };
    if (window.visualViewport && Math.abs(window.visualViewport.scale - 1) > .02) fixPageZoom();
    pollGamepad(dt);
    if (U.menu) { U.menu.t += dt; if ((U.menu.tower && !U.menu.tower.alive) || G.phase !== 'play') U.menu = null; else if (U.menu.pad.tower !== U.menu.tower) U.menu.tower = U.menu.pad.tower; }
    if (G.phase !== 'play' || (G.paused && U.skill)) U.cancelSkill();
    if (G.phase !== 'play' || U.skill) { U.armed = null; U.hover = null; }
    else U.hover = (U.inside && !U.touch && !U.hotBtn && !U.panning) ? pickPad(U.mx, U.my) : null;
    if (U.goldShown > G.gold) U.goldShown = G.gold;
    if (!U.coins.length && U.goldShown < G.gold) U.goldShown = Math.min(G.gold, U.goldShown + Math.max(1, (G.gold - U.goldShown) * 6 * dt));
    const tgt = U.menu ? U.menu : (U.gp.active && U.gp.sel >= 0 && G.phase === 'play' ? { pad: G.B.pads[U.gp.sel], tower: G.B.pads[U.gp.sel].tower } : U.hover);
    if (tgt && G.B && G.phase === 'play') {
      const pad = tgt.pad, pulse = .5 + .5 * Math.sin(G.t * 5);
      setRing(U.padMesh, pad.x, pad.z, 1.5, .1); U.padMesh.material.opacity = .45 + .25 * pulse;
      let range = 0; if (tgt.tower) range = tgt.tower.range; else { const kind = (U.menu && (U.menu.sel || (U.hotBtn && U.hotBtn.kind))) || U.armed || (U.menu && U.btns[U.menu.focus] && U.gp.active && U.btns[U.menu.focus].kind) || TOWER_KINDS[0]; range = TOWER[kind].range[0]; }
      if (tgt.tower?.lvl === TowerPath.FORK && U.hotBtn?.id === 'range') range = TowerPath.stats(tgt.tower.kind, 'range').range[4];
      setRing(U.rangeMesh, pad.x, pad.z, range, .07); U.rangeMesh.material.opacity = .34;
    } else { U.padMesh.visible = false; U.rangeMesh.visible = false; }
    R.canvas.style.cursor = U.panning ? 'grabbing' : (U.hotBtn || U.hover || U.hudHot) ? 'pointer' : U.skill ? 'crosshair' : 'default';
  }

  // The whole card is measured before placing it, including both branch
  // choices and maintenance. The shared button helper maps it back to taps.
  function towerCard(menu, place, button, zh, s, lh, pad) {
    const t = menu.tower, d = t.def, level = t.lvl, guide = TowerPath.guide(t.kind);
    const branch = t.branch && guide[t.branch === 'power' ? 0 : 1];
    const fork = level === TowerPath.FORK, capped = level === TowerPath.MAX;
    const job = Siege.service(t), frozen = t.stun > 0 || Siege.disabled(t);
    const active = t.state === 'active', cost = d.cost[level + 1];
    const refund = Math.round(t.spent * .6);
    const stats = i => {
      const dmg = +d.dmg[i].toFixed(1);
      if (t.kind === 'guard') return d.n[i] + (zh ? ' 人 · 生命 ' : ' men · HP ') + Math.round(d.hp[i]) + (zh ? ' · 伤害 ' : ' · DMG ') + dmg;
      return (zh ? '伤害 ' : 'DMG ') + dmg + (t.kind === 'archer' ? '×' + d.n[i] : '') +
        (zh ? ' · 射程 ' : ' · ') + d.range[i].toFixed(1) + (zh ? ' · ' : ' range · ') + d.rate[i] + 's';
    };
    const head = TowerPath.title(t) + (branch ? ' · ' + branch.name : '');
    const tier = 'Lv ' + (level + 1) + '/8';
    let tip = TowerPath.next(t);
    if (level < 3) tip += ' → ' + (zh ? '伤害 ' : 'DMG ') + (+d.dmg[level + 1].toFixed(1));
    if (level === 4) tip = (zh ? '间隔 ' : 'Interval ') + d.rate[4] + 's → ' + d.rate[5] + 's' + (t.kind === 'guard' ? (zh ? ' · 补员' : ' · relief') : '');
    if (level >= 5 && !capped) tip = guide[level - 3].detail;
    if (capped) tip = guide[3].detail;
    if (!active) tip = zh ? '正在施工…' : 'Building…';
    const status = job ? Siege.label(t) : t.kind === 'spire' && branch
      ? branch.name + (t.skillCD > 0 ? ' · ' + Math.ceil(t.skillCD) + 's' : zh ? ' · 自动就绪' : ' · auto ready')
      : (zh ? '击败 ' : 'Kills ') + t.kills;
    const rows = [];
    const advance = (id, title, path, note) => ({
      id, label: title + ' ' + cost, note, color: path === 'range' ? COLR.cold : COLR.amber,
      enabled: active && !frozen && G.gold >= cost, fn: () => doUpgrade(t, path),
    });
    if (fork) {
      const choices = t.kind === 'spire'
        ? [zh ? '秒杀 · 12s' : 'Slay · 12s', zh ? '传送 · 9s' : 'Warp · 9s']
        : [guide[0].detail, guide[1].detail];
      rows.push(['power', 'range'].map((path, i) => advance(path, guide[i].name, path, choices[i])));
    }
    const actions = [];
    if (!fork && !capped) {
      const label = level < 3 ? (zh ? '升级' : 'Upgrade') : level === 4 ? (zh ? '提速' : 'Speed') : TowerPath.next(t);
      actions.push(advance('up', label));
    }
    if (capped && t.kind === 'rocket') {
      const cd = Math.ceil(t.skillCD), ok = TowerPath.ready(t) && !G.paused;
      actions.push({ id: 'salvo', label: (zh ? '全屏齐射' : 'Starfall') + (cd ? ' ' + cd + 's' : ''),
        enabled: ok, color: COLR.amber, fn: () => fireSalvo(t) });
    }
    if (job) {
      const service = { id: 'service', label: job.label + ' ' + job.cost, enabled: G.gold >= job.cost, color: COLR.ok, fn: () => {
        if (Siege.service(t)?.kind !== job.kind || !Siege.repair(t, true)) return deny();
        U.menu = null; buzz(12);
      }};
      if (actions.length) rows.push([service]); else actions.push(service);
    }
    actions.push({ id: 'sell', label: (menu.sellArm ? (zh ? '确认 +' : 'Confirm +') : (zh ? '出售 +' : 'Sell +')) + refund,
      enabled: true, color: menu.sellArm ? COLR.ember : COLR.dim, fn: () => {
        if (!menu.sellArm) { menu.sellArm = true; sfx('uiHover', t.x, t.z, .8); }
        else { buzz(16); doSell(t); }
      } });
    rows.push(actions);
    const gap = 3 * s, line = lh + 2 * s, bh = (U.touch ? 23 : 17) * s;
    const widths = rows.map(row => row.length * (10 * s + Math.max(...row.flatMap(b => [tw(b.label), tw(b.note || '')]))) + (row.length - 1) * gap);
    const inner = Math.max(134 * s, tw(head) + tw(tier) + gap, tw(stats(level)), tw(tip), tw(status) + tw(tier) + gap, ...widths);
    const heights = rows.map(row => row[0].note ? Math.max(bh, 2 * lh + 9 * s) : bh);
    const w = inner + 2 * pad, h = pad * 2 + line * 4 + heights.reduce((a, b) => a + b) + gap * (rows.length - 1);
    const [x, y] = place(w, h);
    plate(x, y, w, h, { bg: 'rgba(9,11,17,.96)', bd: job ? COLR.ember : COLR.bdHi });
    const left = x + pad, right = left + inner, top = y + pad;
    text(head, left, top, COLR.amber);
    text(tier, right, top, COLR.dim, { align: 'r' });
    text(stats(level), left, top + line, COLR.tx);
    text(tip, left, top + 2 * line, COLR.ok);
    text(status, left, top + 3 * line, job ? COLR.ember : COLR.dim);
    const block = 4 * s;
    for (let i = 0; i <= TowerPath.MAX; i++) {
      U.ctx.fillStyle = i > level ? '#3c3840' : i === 4 ? (t.branch === 'power' ? COLR.ember : COLR.cold) : COLR.amber;
      U.ctx.fillRect(right - (8 - i) * (block + s), top + 3 * line + 2 * s, block, block);
    }
    let by = top + line * 4;
    for (const [index, row] of rows.entries()) {
      const bw = (inner - gap * (row.length - 1)) / row.length, height = heights[index];
      row.forEach((action, col) => {
        const bx = left + col * (bw + gap);
        const { dy } = button(bx, by, bw, height, action.id, action.enabled, action.fn, null, action.id === 'sell' && menu.sellArm);
        const ay = by + dy + (height - lh - (action.note ? lh + s : 0)) / 2 + s;
        text(action.label, bx + bw / 2, ay, action.enabled ? action.color : COLR.red, { align: 'c' });
        if (action.note) text(action.note, bx + bw / 2, ay + lh + s, COLR.tx, { align: 'c' });
      });
      by += height + gap;
    }
  }

  function draw() {
    const zh = CinderText.zh();
    const c = U.ctx, s = U.s, W = R.dw, H = R.dh, pad = 5 * s, LH = PX.LINE * s;
    c.clearRect(0, 0, W, H); U.btns.length = 0; let hot = null;
    drawAim();
    const pix = Math.max(1, Math.round(R.dh / R.ih));
    for (const b of G.hbars) {
      const p = proj(b.x, b.y, b.z), w = (b.boss ? 34 : b.man ? 8 : 9) * pix, h = (b.boss ? 2 : 1) * pix, x = Math.round(p.x - w / 2), y = Math.round(p.y);
      if (x < -w || x > W || y < 0 || y > H) continue;
      c.globalAlpha = b.f >= .999 ? .4 : .95;
      c.fillStyle = COLR.dark; c.fillRect(x - pix, y - pix, w + 2 * pix, h + 2 * pix);
      c.fillStyle = b.man ? '#7fb6ea' : (b.f > .5 ? '#d9a13c' : b.f > .25 ? '#e0762c' : '#e04a32'); c.fillRect(x, y, Math.max(pix, Math.round(w * b.f)), h);
      c.globalAlpha = 1;
      if (b.boss) text(tr(b.name), p.x, y - LH - 2 * pix, COLR.tx, { align: 'c', outline: COLR.dark });
    }
    for (const t of G.towers) {
      const status = Siege.label(t);
      if (!status) continue;
      const p = proj(t.x, t.y + t.mounts.top + .55, t.z);
      const width = tw(status) + 6 * s;
      const color = t.siege?.threat === 'destroy' ? '#ff8473' : t.siege?.threat === 'damage' ? COLR.amber : COLR.cold;
      plate(p.x - width / 2, p.y - LH - 4 * s, width, LH + 5 * s, { bd: color });
      text(status, p.x, p.y - LH - s, color, { align: 'c' });
    }
    const [iL, iT, iR, iB] = R.safe, Wr = W - iR, Hb = H - iB, tch = U.touch, mouse = U.inside && !tch && !U.panning;
    const over = (x, y, w, h) => mouse && U.mx >= x && U.mx <= x + w && U.my >= y && U.my <= y + h;
    const stats = [['flame', '' + G.lives, U.hurt > 0 ? COLR.red : COLR.tx], ['coin', '' + Math.floor(U.goldShown), U.deny > 0 ? COLR.red : (U.goldBump > 0 ? '#ffe2a0' : COLR.tx)], ['skull', '' + G.slain, U.slainBump > .5 ? '#ffffff' : COLR.tx]];
    const compact = H < 180 * s || Wr - iL < 180 * s;
    const statWidth = value => Math.max(tw(value), tw(compact ? '00' : '000')) + (compact ? 4 : 6) * s;
    let wS = pad; for (const st of stats) wS += PX.iconSize(st[0])[0] * s + 2 * s + statWidth(st[1]); wS += pad - (compact ? 4 : 6) * s;
    const hS = 10 * s + pad * 2 - 2 * s, x0 = 5 * s + iL, y0 = 5 * s + iT + U.insetTop;
    U.hud.length = 0; U.hudHot = false;
    U.statsRect = { x: x0, y: y0, w: wS, h: hS };
    plate(x0, y0, wS, hS, U.hurt > 0 ? { bd: COLR.red } : {});
    let x = x0 + pad; const goldPos = { x: 0, y: 0 };
    for (const st of stats) {
      const [iw, ih] = PX.iconSize(st[0]); const iy = y0 + Math.round((hS - ih * s) / 2);
      // Include the left padding, stopping before the life counter.
      if (st[0] === 'flame' && G.phase === 'play') {
        U.hud.push({ id: 'flame', x: x0, y: y0, w: pad + (iw + 2) * s, h: hS, hud: true, fn: tapFlame });
      }
      PX.icon(c, st[0], x, iy, s, st[0] === 'flame' ? .55 + .45 * (G.lives / G.maxLives) : 1); if (st[0] === 'coin') { goldPos.x = x + iw * s / 2; goldPos.y = iy + ih * s / 2; }
      x += iw * s + 2 * s; text(st[1], x, y0 + Math.round((hS - LH) / 2) + s, st[2]); x += statWidth(st[1]);
    }
    const preparing = G.phase === 'play' && !G.spawning && !G.bossWave && G.nextIn > 0;
    const callable = preparing && G.nextIn > .4;
    const next = waveNumber() + (preparing && G.k > 0 ? 1 : 0);
    let wn = CinderText.wave(next);
    let sub, frac = -1;
    if (G.phase === 'play') {
      if (preparing) {
        const early = callable && (tch || (U.waveRect && over(U.waveRect.x, U.waveRect.y, U.waveRect.w, U.waveRect.h)));
        const bonus = Math.round(G.nextIn * 3), seconds = Math.ceil(G.nextIn);
        if (early) wn += ' · ' + seconds + (zh ? '秒' : 's');
        sub = early ? (zh ? '提前迎敌 +' + bonus + ' 金币' : (tch ? 'Tap to call · +' : 'Call now · +') + bonus)
          : (zh ? seconds + ' 秒后下一波' : 'Next wave in ' + seconds);
        frac = 1 - G.nextIn / (G.k ? 6.5 : G.openingTime);
      } else {
        const n = G.mons.length + G.queue.length;
        sub = zh ? '剩余 ' + n + ' 个敌人' : n + ' on the road';
      }
    } else if (G.phase === 'defeat') sub = G.lives > 0 ? (zh ? '首领突破防线' : 'Boss escaped') : tr('The fire has died');
    else if (G.phase === 'clear') sub = tr(G.bossDown ? 'Boss defeated' : 'The pass holds');
    else sub = tr('A new pass awaits');
    const bw = PX.iconSize('banner')[0] * s, wW = Math.max(bw + 3 * s + tw(wn), tw(sub), zh ? tw('提前迎敌 +00 金币') : Math.max(tw('Next wave in 0'), tw('Tap to call · +00'))) + pad * 2 + 4 * s, hW = LH * 2 + pad * 2 + s;
    const you = U.playerActive(), ic = you ? 'hand' : 'helm', icw = PX.iconSize(ic)[0] * s, g3 = 3 * s;
    let ct = tr(you ? 'You command' : 'AI commander'), cs = tr(tch ? (you ? 'Tap for the AI' : 'Tap a pad to play') : (you ? 'Click here for the AI' : 'Click a pad to take over'));
    let cW = Math.max(icw + g3 + tw(ct), tw(cs)) + pad * 2 + 2 * s, cH = hW;
    if (x0 + wS + g3 + cW + pad > Wr || (H < 185 * s && x0 + wS + 2 * g3 + cW + wW + pad > Wr)) {
      ct = you ? (zh ? '手动' : 'You') : 'AI'; cs = '';
      cW = icw + g3 + tw(ct) + pad * 2; cH = hS;
    }
    const xc = Wr - cW - 5 * s;
    const left = x0 + wS + g3, right = xc - g3 - wW;
    const xw = (zh || compact) && left <= right ? clamp(Math.round(W / 2 - wW / 2), left, right) : Math.round(W / 2 - wW / 2);
    const waveCenter = xw + wW / 2;
    let yc = y0, yw = y0;
    if (xc < x0 + wS + g3) yc = y0 + hS + g3;
    if (xw < x0 + wS + g3 || (yc === y0 && xw + wW > xc - g3) || yc !== y0) yw = Math.max(y0 + hS, yc + (yc === y0 || xw + wW > xc - g3 ? cH : 0)) + g3;
    const topH = Math.max(y0 + hS, yc + cH, yw + hW) - y0;
    U.waveBox = { x: xw, y: yw, w: wW, h: hW };
    const hotW = callable && over(xw, yw, wW, hW); U.waveRect = callable ? { id: 'wave', x: xw, y: yw, w: wW, h: hW, hot: hotW, fn: callWave, hud: true } : null; if (callable) U.hud.push(U.waveRect); if (hotW) U.hudHot = true;
    plate(xw, yw, wW, hW, hotW ? { bd: COLR.bdHi, bg: COLR.bg2 } : callable && tch ? { bd: '#8a6a3a' } : {});
    const tx0 = Math.round(waveCenter - (bw + 3 * s + tw(wn)) / 2);
    PX.icon(c, 'banner', tx0, yw + pad - s, s); text(wn, tx0 + bw + 3 * s, yw + pad, COLR.amber);
    text(sub, waveCenter, yw + pad + LH + s, callable && (tch || hotW) ? COLR.tx : COLR.dim, { align: 'c' });
    if (frac >= 0) { c.fillStyle = '#2a2620'; c.fillRect(xw + 3 * s, yw + hW - 3 * s, wW - 6 * s, s); c.fillStyle = COLR.amber; c.fillRect(xw + 3 * s, yw + hW - 3 * s, Math.round((wW - 6 * s) * sat(frac)), s); }
    const hotC = over(xc, yc, cW, cH); U.cmdRect = { id: 'cmd', x: xc, y: yc, w: cW, h: cH, hot: hotC, fn: toggleCommand, hud: true }; U.hud.push(U.cmdRect); if (hotC) U.hudHot = true;
    plate(xc, yc, cW, cH, hotC ? { bd: COLR.bdHi, bg: COLR.bg2 } : you ? { bd: COLR.bdHi } : {});
    PX.icon(c, ic, xc + pad, yc + pad - s, s); text(ct, xc + pad + icw + 3 * s, yc + pad, you ? COLR.amber : COLR.tx);
    if (cs) text(cs, xc + pad, yc + pad + LH + s, COLR.dim);
    const dpr = R.dpr || 1, hB = LH + pad * 2 - s, zb = tch ? Math.max(22 * s, Math.round(40 * dpr)) : hB, yB = Hb - zb - 5 * s; let tipB = null;
    const sq = (id, x, w, fn, tip, icon, on) => {
      const r = { id, x, y: yB, w, h: zb, fn, hud: true }, hot = over(x, yB, w, zb), down = U.press === id, dy = down ? s : 0; U.hud.push(r); if (hot) { U.hudHot = true; tipB = { x: x + w / 2, tip: tr(tip) }; }
      plate(x, yB + dy, w, zb, hot || down ? { bd: COLR.bdHi, bg: COLR.bg2 } : on ? { bd: '#8a6a3a' } : {}); icon(x, yB + dy, hot || down); return r;
    };
    const glyph = (g, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 10)); PX.text(c, g, x + zb / 2, y + Math.round(zb / 2 - 3.5 * k), k, col, { align: 'c' }); };
    const label = (t, col) => (x, y) => { const k = Math.max(s, Math.floor(zb / 15)); PX.text(c, t, x + zb / 2, y + Math.round((zb - PX.LINE * k) / 2) + k, k, col, { align: 'c' }); };
    const bars = (x, y) => { const u = zb / 18; c.fillStyle = COLR.tx; if (G.paused) { for (let i = 0; i < 4; i++) c.fillRect(Math.round(x + (6.5 + i * 1.5) * u), Math.round(y + (5 + i) * u), Math.ceil(1.5 * u), Math.round((8 - 2 * i) * u)); } else { c.fillRect(Math.round(x + 6 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); c.fillRect(Math.round(x + 9.8 * u), Math.round(y + 5 * u), Math.round(2.2 * u), Math.round(8 * u)); } };
    // The host owns fullscreen, including on touch screens.
    const play = G.phase === 'play' || G.phase === 'defeat', rightW = 2 * zb + g3;
    let xl = 5 * s + iL;
    sq('pause', xl, zb, togglePause, G.paused ? 'Resume (P)' : 'Pause (P)', bars, G.paused); xl += zb + g3;
    sq('speed', xl, zb, cycleSpeed, 'Speed (Tab)', label(G.speed + 'x', G.speed > 1 ? COLR.amber : COLR.tx), G.speed > 1); xl += zb + g3;
    { const on = AU.ready && !AU.muted, icn = on ? 'sound' : 'mute', k = Math.max(s, Math.floor(zb / 14)), [iw2, ih2] = PX.iconSize(icn), lbl = tr(tch ? 'Tap for sound' : 'Click for sound'), wl = iw2 * s + 3 * s + tw(lbl) + pad * 2;
      const wide = !AU.ready && G.phase !== 'play' && xl + wl + g3 + rightW + 5 * s + iR <= W;
      U.soundRect = sq('sound', xl, wide ? wl : zb, soundTap, AU.ready ? (AU.muted ? 'Sound is off (M)' : 'Sound is on (M)') : 'Sound', (x, y) => { if (wide) { PX.icon(c, icn, x + pad, y + Math.round((zb - ih2 * s) / 2), s, .85); text(lbl, x + pad + iw2 * s + 3 * s, y + Math.round((zb - LH) / 2) + s, COLR.tx); } else PX.icon(c, icn, x + Math.round((zb - iw2 * k) / 2), y + Math.round((zb - ih2 * k) / 2), k, AU.ready ? 1 : .8); }, !AU.ready);
      xl += (wide ? wl : zb) + g3; }
    let xr = Wr - 5 * s - zb; const cur = camZoomNow();
    sq('zin', xr, zb, () => camZoomBy(1.5), 'Zoom in (+)', glyph('+', cur < 2.99 ? COLR.tx : '#5a5448'), false); xr -= zb + g3;
    sq('zout', xr, zb, () => camZoomBy(1 / 1.5), 'Zoom out (-)', glyph('-', cur > camZoomMin() + .01 ? COLR.tx : '#5a5448'), false);
    let yUp = yB - g3, hoverSkill = null, secondRowEnd = x0;
    U.skillTop = yB;
    if (G.phase === 'play') {
      const rockets = G.towers.filter(t => t.kind === 'rocket' && t.lvl === TowerPath.MAX && t.state === 'active');
      const rocket = rockets.find(TowerPath.ready) || rockets.sort((a, b) => a.skillCD - b.skillCD)[0];
      const slots = rocket ? 3 : 2;
      const avail = Math.floor((xr - g3 - xl - (slots - 1) * g3) / slots);
      const w = Math.min((zh ? 52 : 62) * s, H < 185 * s && avail >= 40 * s ? avail : Math.floor((Wr - x0 - 5 * s - slots * g3 - zb) / slots));
      const h = Math.max(25 * s, zb), row = slots * (w + g3) - g3, fits = xr - g3 - row >= xl;
      const x = fits ? clamp(Math.round((Wr + iL - row) / 2), xl, xr - g3 - row) : x0;
      const y = fits ? yB + zb - h : yB - g3 - h;
      skillKinds.forEach((kind, i) => {
        const left = x + i * (w + g3), hot = over(left, y, w, h);
        if (hot) hoverSkill = kind;
        drawSkill(kind, left, y, w, h, hot, zh);
      });
      if (rocket) {
        const left = x + 2 * (w + g3), hot = over(left, y, w, h);
        const ready = TowerPath.ready(rocket) && !G.paused;
        const top = (tch ? '' : 'R ') + (zh ? '齐射' : 'Salvo');
        const bottom = rocket.skillCD ? Math.ceil(rocket.skillCD) + 's'
          : !ready ? zh ? '暂停' : 'Hold' : (zh ? '全屏' : 'All') + (rockets.length > 1 ? ' ×' + rockets.filter(TowerPath.ready).length : '');
        U.hud.push({ id: 'starfall', x: left, y, w, h, hud: true, fn: () => fireSalvo(rocket) });
        if (hot) U.hudHot = true;
        plate(left, y, w, h, { bd: ready || hot ? COLR.ember : COLR.bd, bg: COLR.bg2 });
        const image = w > 43 * s, offset = image ? 7 * s : 0;
        if (image) PX.icon(c, 'rocket', left + 3 * s, y + (h - 13 * s) / 2, s, ready ? 1 : .5);
        const k = Math.max(1, Math.min(s, Math.floor((w - 4 * s - 2 * offset) / Math.max(PX.measure(top), PX.measure(bottom)))));
        for (const [i, caption] of [top, bottom].entries()) PX.text(c, caption, left + w / 2 + offset, y + h / 2 + (i * 10 - 8.5) * k, k, ready ? COLR.amber : COLR.dim, { align: 'c' });
      }
      if (fits) xl = x + row + g3; else secondRowEnd = x + row + g3;
      U.skillTop = y;
      yUp = y - g3;
    }
    // The camera centers the road between the top status row and bottom controls.
    R.hudTop = y0 + topH - (H - U.skillTop);
    if (CAM.man && play) {
      let lbl = tr('Follow the fight');
      const room = xr - g3 - xl, side = Wr - 5 * s - secondRowEnd;
      if (tw(lbl) + pad * 2 > Math.max(room, side)) lbl = zh ? '跟随' : 'Follow';
      if (tw(lbl) + pad * 2 > Math.max(room, side)) lbl = '';
      const w = Math.max(zb, tw(lbl) + pad * 2), fits = w <= room;
      const xf2 = fits ? xr - g3 - w : Wr - w - 5 * s;
      const yf = fits ? yB : w <= side ? yB - g3 - zb : yUp - zb, hotF = over(xf2, yf, w, zb);
      plate(xf2, yf, w, zb, hotF ? { bd: COLR.bdHi, bg: COLR.bg2 } : { bd: '#8a6a3a' });
      if (lbl) text(lbl, xf2 + w / 2, yf + (zb - LH) / 2 + s, COLR.tx, { align: 'c' });
      else PX.icon(c, 'follow', xf2 + (w - 11 * s) / 2, yf + (zb - 11 * s) / 2, s);
      U.followRect = { id: 'follow', x: xf2, y: yf, w, h: zb, hot: hotF, fn: () => { camReset(); sfx('uiClick', CAM.x, CAM.z, .6); }, hud: true }; U.hud.push(U.followRect); if (hotF) U.hudHot = true; if (!fits) yUp = Math.min(yUp, yf - g3);
    } else U.followRect = null;
    if (tipB && !tch && !U.skill) { const w = tw(tipB.tip) + pad * 2, x = clamp(Math.round(tipB.x - w / 2), 4 * s + iL, Wr - w - 4 * s); plate(x, yUp - hB, w, hB, { bd: COLR.bdHi }); text(tipB.tip, x + pad, yUp - hB + pad - s, COLR.tx); yUp -= hB + g3; }
    const wrap = (str, maxW) => {
      const out = [], words = zh ? str.match(/.[，。、！？]?/gu) : str.split(' ');
      let line = '';
      for (const word of words) {
        const next = line + (line && !zh ? ' ' : '') + word;
        if (line && tw(next) > maxW) { out.push(line); line = word; } else line = next;
      }
      if (line) out.push(line);
      return out;
    };
    const boxW = Wr - iL - 10 * s;
    drawSkillHint(hoverSkill, yUp, boxW, zh);
    if (U.skillHint) yUp = U.skillHint.y - g3;
    if (G.paused) { const k = s + 1, t1 = tr('Paused'), w = PX.measure(t1) * k + pad * 4, h = PX.LINE * k + pad * 2; plate(Math.round(W / 2 - w / 2), yUp - h, w, h, { bd: COLR.bdHi }); PX.text(c, t1, W / 2, yUp - h + pad, k, COLR.amber, { align: 'c' }); yUp -= h + g3; }
    if (U.tip && !U.menu && !U.skillHint) {
      const d = MON[U.tip.type], a = sat(Math.min(U.tip.t * 4, (5.2 - U.tip.t) * 2));
      const head = zh ? (d.boss ? '首领 · ' : '新敌人 · ') + tr(d.name) : (d.boss ? 'Boss: ' : 'New: ') + d.name;
      const lines = wrap(tr(d.tip), Math.min(boxW - pad * 2, 46 * 6 * s));
      let w = tw(head); for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * (lines.length + 1) + pad * 2 - s, x = Math.round((iL + Wr - w) / 2), y = yUp - h;
      c.globalAlpha = a; plate(x, y, w, h, { bd: d.boss ? COLR.ember : '#8a6a3a' }); text(head, x + w / 2, y + pad - s, COLR.amber, { align: 'c' }); lines.forEach((l, k) => text(l, x + w / 2, y + pad - s + (k + 1) * LH, COLR.tx, { align: 'c' })); c.globalAlpha = 1; yUp = y - g3;
    } else {
      const first = U.titleT < 16, a = tch ? sat(Math.min(U.titleT - 7.2, first ? 1 : 3 - U.moved, U.manual && !first ? 0 : 1, 62 - U.titleT)) : sat(Math.min(U.titleT - 7.2, 3 - Math.min(U.moved, U.idle > 20 ? U.moved : 0) + (U.titleT < 18 ? 8 : 0)));
      if (a > .02 && !U.menu && !G.paused && !U.skillHint) {
        const parts = (tch ? ['Tap a pad to build', 'Drag to look around', 'Pinch or double-tap to zoom'] : ['Click a pad to build', '1-4 pick a tower', 'Space calls the next wave', 'Wheel zooms, drag moves the view']).map(tr);
        let lines = [parts.join(' · ')]; if (tw(lines[0]) + pad * 2 > boxW) { lines = parts.length > 3 ? [parts.slice(0, 2).join(' · '), parts.slice(2).join(' · ')] : parts; if (lines.some(l => tw(l) + pad * 2 > boxW)) lines = parts; }
        let w = 0; for (const l of lines) w = Math.max(w, tw(l)); w += pad * 2; const h = LH * lines.length + pad * 2 - s, hx = Math.round((iL + Wr - w) / 2), hy = yUp - h;
        if (w <= boxW) { c.globalAlpha = a; plate(hx, hy, w, h); lines.forEach((l, k) => text(l, hx + w / 2, hy + pad - s + k * LH, COLR.dim, { align: 'c' })); c.globalAlpha = 1; }
      }
    }
    for (let i = U.coins.length - 1; i >= 0; i--) {
      const q = U.coins[i]; q.t += R.frameDt; const u = sat(q.t / q.T), e = u * u * (3 - 2 * u), a = 1 - e;
      const px = a * a * q.sx + 2 * a * e * q.cx + e * e * goldPos.x, py = a * a * q.sy + 2 * a * e * q.cy + e * e * goldPos.y;
      PX.icon(c, 'coin', Math.round(px - 4 * s * .75), Math.round(py - 4 * s * .75), Math.max(2, s - 1), 1);
      if (u >= 1) { U.goldShown = Math.min(G.gold, U.goldShown + q.value); U.goldBump = 1; sfx('coin', CAM.x, CAM.z, .35, rnd()); U.coins.splice(i, 1); }
    }
    if (U.msg) {
      const m = U.msg; m.t += R.frameDt; const a = sat(Math.min(m.t * 3, (m.dur - m.t) * 2));
      if (m.t >= m.dur) U.msg = null; else if (!U.skill) {
        const message = CinderText.banner(m.text), unit = PX.measure(message);
        let sc = s + (m.big ? 2 : 1);
        while (sc > 2 && unit * sc + pad * 4 > Wr - iL - 6 * s) sc--;
        const w = unit * sc + pad * 4, h = PX.LINE * sc + pad * 2;
        c.globalAlpha = a; const yb = Math.max(Math.round(H * .2), y0 + topH + 4 * s);
        plate(Math.round(W / 2 - w / 2), yb, w, h, { bd: m.big ? COLR.ember : COLR.bdHi });
        PX.text(c, message, W / 2, yb + pad, sc, m.big ? '#ffd9a8' : COLR.tx, { align: 'c' }); c.globalAlpha = 1;
      }
    }
    U.menuRect = null;
    if (U.menu && G.phase === 'play') {
      const m = U.menu, p = proj(m.pad.x, m.pad.y + (m.tower ? Math.min(3.6, m.tower.mounts.top) : 1.2), m.pad.z), a = sat(m.t * 8), mp = 6 * s;
      // A phone in an embedded view may have less room than the fixed-size
      // panel. Keep its visible buttons and their pointer targets in sync.
      let scale = 1;
      const place = (wP, hP) => {
        const top = y0 + topH + g3, bottom = Math.min(U.skillTop, U.followRect?.y ?? yB) - g3;
        scale = Math.min(1, (Wr - iL - 8 * s) / wP, Math.max(Math.min(.7, (bottom - iT) / hP), (bottom - top) / hP));
        const w = wP * scale, h = hP * scale;
        const above = Math.round(p.y - h - 7 * s), below = Math.round(p.y + 26 * s);
        const x = clamp(Math.round(p.x - w / 2), 4 * s + iL, Wr - w - 4 * s);
        const y = clamp(above < top && below + h <= bottom ? below : above, Math.max(iT, Math.min(top, bottom - h)), Math.max(iT, bottom - h));
        U.menuRect = { x, y, w, h };
        c.translate(x, y); c.scale(scale, scale);
        return [0, 0];
      };
      const button = (bx, by, bw2, bh2, id, enabled, fn, kind, on) => {
        const b = { id, fn, kind, x: U.menuRect.x + bx * scale, y: U.menuRect.y + by * scale, w: bw2 * scale, h: bh2 * scale };
        const ov = over(b.x, b.y, b.w, b.h) && !U.gp.active, focused = U.gp.active && U.btns.length === m.focus;
        U.btns.push(b); if (ov) hot = b; const down = U.press === id, lit = ov || focused || on || down;
        plate(bx, by + (down ? s : 0), bw2, bh2, { bg: lit ? COLR.bg2 : 'rgba(16,18,27,0.96)', bd: lit ? COLR.bdHi : (enabled ? COLR.bd : '#3a342c'), hi: lit ? 'rgba(232,176,74,0.18)' : null });
        return { lit, dy: down ? s : 0 };
      };
      c.save(); c.globalAlpha = a;
      if (!m.tower) {
        const bwid = 31 * s, bh = 35 * s, gapb = 3 * s, rowW = 4 * bwid + 3 * gapb;
        let lit = null; const fk = U.gp.active ? TOWER_KINDS[m.focus % 4] : null;
        const lines = k => k ? [
          tr(TOWER[k].name) + (zh ? ' · 伤害 ' : ' · Damage ') + buildingStats(k).dmg[0], ...TOWER[k].desc.map(tr),
        ] : (tch ? ['Choose a tower', 'Tap one to see what it does,', 'then tap it again to build.'] : ['Choose a tower', 'Hover or press 1 to 4', 'to see what each does.']).map(tr);
        let textW = tw(tr('Tap again to build')); for (const k of [null].concat(TOWER_KINDS)) for (const l of lines(k)) textW = Math.max(textW, tw(l));
        const wP = Math.max(rowW, textW) + mp * 2, hP = mp * 2 + LH + 3 * s + bh + 4 * s + LH * 3 + 2 * s + (tch ? LH + s : 0), [px, py] = place(wP, hP);
        plate(px, py, wP, hP); text(tr('Build here'), px + mp, py + mp - s, COLR.amber);
        const bx0 = px + Math.round((wP - rowW) / 2), by = py + mp + LH + 3 * s;
        TOWER_KINDS.forEach((kind, i) => {
          const d = TOWER[kind], can = G.gold >= d.cost[0], bx = bx0 + i * (bwid + gapb);
          const r = button(bx, by, bwid, bh, 'b' + kind, can, () => { if (U.touch && m.sel !== kind) { m.sel = kind; sfx('uiHover', m.pad.x, m.pad.z, .8); } else doBuild(m.pad, kind); }, kind, m.sel === kind);
          const [iw, ih] = PX.iconSize(d.icon); PX.icon(c, d.icon, bx + Math.round((bwid - iw * s) / 2), by + 6 * s + r.dy, s, can ? 1 : .45);
          if (!tch) text('' + (i + 1), bx + 3 * s, by + 2 * s + r.dy, COLR.dim);
          const cw2 = 8 * s + 2 * s + tw('' + d.cost[0]), cx0 = bx + Math.round((bwid - cw2) / 2);
          PX.icon(c, 'coin', cx0, by + bh - LH - 3 * s + r.dy, s, can ? 1 : .5); text('' + d.cost[0], cx0 + 10 * s, by + bh - LH - 3 * s + r.dy, can ? COLR.amber : COLR.red);
          if (r.lit) lit = kind;
        });
        const ls = lines(lit || fk), ty = by + bh + 4 * s;
        text(ls[0], px + mp, ty, lit || fk ? COLR.tx : COLR.dim); text(ls[1], px + mp, ty + LH + s, COLR.dim); if (ls[2]) text(ls[2], px + mp, ty + LH * 2 + s, COLR.dim);
        if (tch && m.sel) { const can = G.gold >= TOWER[m.sel].cost[0]; text(tr(can ? 'Tap again to build' : 'Not enough gold yet'), px + mp, ty + LH * 3 + 2 * s, can ? COLR.amber : COLR.red); }
      } else {
        towerCard(m, place, button, zh, s, LH, mp);
      }
      c.restore();
    }
    if (hot !== U.hotBtn && hot) sfx('uiHover', CAM.x, CAM.z, .5);
    U.hotBtn = hot;
    if (U.armed && mouse && G.phase === 'play') { const l = tr(TOWER[U.armed].name) + (zh ? ' · 点击旗帜建造' : ': click a pad'), w = tw(l) + pad * 2; const xx = clamp(U.mx + 10 * s, 2 * s, W - w - 2 * s), yy = clamp(U.my + 10 * s, 2 * s, H - LH - pad * 2); plate(xx, yy, w, LH + pad * 2 - s, { bd: COLR.bdHi }); text(l, xx + pad, yy + pad - s, COLR.tx); }
    if (U.titleT < 7 && !U.menu && !U.skillHint) {
      const a = sat(Math.min((U.titleT - .4) * 1.5, (6.6 - U.titleT) * 1.2));
      if (a > 0) {
        const sc = s * 2, t1 = tr('Cinderwatch'), region = tr(G.B.bio.name);
        const intro = zh ? [you ? '由你指挥，点击旗帜建塔' : 'AI 指挥中，点旗帜接管']
          : you ? ['You command.', 'Choose a pad to build.'] : ['The commander plays', 'until you take over.'];
        const full = region + ' · ' + intro.join(' '), t2 = tw(full) + pad * 4 > Wr - iL - 6 * s ? [region, ...intro] : [full];
        if (G.best > 5) t2.push(zh ? '最佳纪录 · 第 ' + G.best + ' 波' : 'Best run: wave ' + G.best);
        let w = PX.measure(t1) * sc; for (const l of t2) w = Math.max(w, tw(l)); w += pad * 4; const h = PX.LINE * sc + LH * t2.length + pad * 2 + 2 * s, yy = Hb - h - 12 * s - zb;
        c.globalAlpha = a; plate(Math.round(W / 2 - w / 2), yy, w, h); PX.text(c, t1, W / 2, yy + pad, sc, '#ffd9a8', { align: 'c' }); t2.forEach((l, k) => text(l, W / 2, yy + pad + PX.LINE * sc + s + k * LH, k === 0 && t2.length > 1 ? COLR.tx : COLR.dim, { align: 'c' })); c.globalAlpha = 1;
      }
    }
    if (HASH.fps) { text(R.fpsText || '', 6 * s + iL, Hb - 30 * s, COLR.ok, { outline: COLR.dark }); }
  }
  U.init = initUI; U.update = update; U.draw = draw;
  return U;
})();
