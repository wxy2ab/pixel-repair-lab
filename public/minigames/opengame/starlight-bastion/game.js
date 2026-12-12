/* Adapted from OpenGame (Apache-2.0). Local controls and bilingual text by Pixel Repair Lab. */
'use strict';
let lang = new URLSearchParams(location.search).get('lang') === 'zh' ? 'zh' : 'en';
function words(english, chinese) {
  return lang === 'zh' ? chinese : english;
}
function put(element, english, chinese) {
  element.dataset.en = english;
  element.dataset.zh = chinese;
  element.textContent = words(english, chinese);
}
function label(element, english, chinese) {
  element.dataset.enLabel = english;
  element.dataset.zhLabel = chinese;
  element.setAttribute('aria-label', words(english, chinese));
}
function setLocale(value) {
  lang = value === 'zh' ? 'zh' : 'en';
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  document
    .querySelectorAll('[data-zh]')
    .forEach((el) => put(el, el.dataset.en ?? el.textContent, el.dataset.zh));
  document
    .querySelectorAll('[data-zh-label]')
    .forEach((el) => label(el, el.dataset.enLabel ?? el.getAttribute('aria-label'), el.dataset.zhLabel));
}
setLocale(lang);

const ASSETS = [
  ['arena', 'arena.webp'],
  ['crystal', 'crystal.webp']
];
let player, enemies, bullets, wave, remaining, spawnClock, cool, crystal, score, damage, rate, shield, invuln;
let defendCore = false;
function switchPriority() {
  if (state !== 'playing') return;
  defendCore = !defendCore;
  $('priority').setAttribute('aria-pressed', String(defendCore));
  if (defendCore) put($('priority'), 'Aim · Crystal', '瞄准 · 护核');
  else put($('priority'), 'Aim · Nearest', '瞄准 · 最近');
  canvas.focus({ preventScroll: true });
}
function targetCost(enemy) {
  if (defendCore && enemy.target === 'crystal') return Math.hypot(enemy.x - W / 2, enemy.y - 365) - W - H;
  return Math.hypot(enemy.x - player.x, enemy.y - player.y);
}
function planSiege(level) {
  const random = campaignRandom(level, 0x73746172);
  const tier = Math.floor((level - 1) / 10);
  return Array.from({ length: 2 + tier }, (_, w) => {
    const count = 4 + tier + w * 2 + Math.floor(random() * 3);
    const pattern = Math.floor(random() * 4);
    const startAngle = random() * Math.PI * 2;
    return Array.from({ length: count }, (_, i) => {
      // A spearhead, two flanks, a sweeping front, or a surrounding ring.
      const turn = [0, i % 2 * Math.PI, i * .42, i * 2.4][pattern];
      return {
        angle: startAngle + turn + (random() - .5) * .65,
        elite: level > 10 && i > 0 && i % (7 - tier) === 0,
        hunter: random() < .18 + tier * .045,
      };
    });
  });
}
const siege = campaignLevel ? planSiege(campaignLevel) : null;
const wavesToHold = siege?.length ?? 5;
let intact, perfectWaves;
function reset() {
  intact = true;
  perfectWaves = 0;
  $('upgrade-0').disabled = false;
  player = {
    x: W / 2 - 50,
    y: 470,
    a: -1.57,
    hp: 100
  };
  enemies = [];
  bullets = [];
  wave = 1;
  remaining = siege ? siege[0].length : 8;
  spawnClock = 0.6;
  cool = 0;
  crystal = 100;
  score = 0;
  damage = 1;
  rate = 0.23;
  shield = 1;
  invuln = 0;
  $('upgrades').hidden = true;
  put(
    $('hint'),
    `Defend the crystal · Space auto-aims and fires · Survive ${wavesToHold} waves`,
    `守护晶核 · 空格自动瞄准射击 · 击退 ${wavesToHold} 波敌人`
  );
  notice(['Wave 01 · Hold the light', '第 1 波 · 守住晶核'], 2);
}
function action(k) {
  if (state === 'upgrade' && ['1', '2', '3'].includes(k)) upgrade(Number(k) - 1);
}
function spawn() {
  const entry = siege ? siege[wave - 1][siege[wave - 1].length - remaining] : null;
  const a = entry?.angle ?? rand(0, Math.PI * 2),
    elite = entry?.elite ?? (wave >= 3 && Math.random() < 0.3);
  enemies.push({
    x: W / 2 + Math.cos(a) * (W * 0.5 + 20),
    y: 380 + Math.sin(a) * 310,
    hp: elite ? 4 : 1 + Math.floor(wave / 3),
    max: elite ? 4 : 1 + Math.floor(wave / 3),
    elite,
    a,
    phase: rand(0, 6),
    target: (entry?.hunter ?? (Math.random() < 0.32)) ? 'player' : 'crystal',
    hit: 0
  });
}
function upgrade(i) {
  if (state !== 'upgrade' || (i === 0 && rate <= .08)) return;
  if (i === 0) rate = Math.max(0.08, rate * 0.72);
  if (i === 1) {
    player.hp = Math.min(100, player.hp + 40);
    crystal = Math.min(100, crystal + 30);
    shield *= 0.8;
  }
  if (i === 2) damage++;
  $('upgrades').hidden = true;
  wave++;
  intact = true;
  remaining = siege ? siege[wave - 1].length : 6 + wave * 2;
  spawnClock = 0.7;
  enemies = [];
  bullets = [];
  setState('playing');
  canvas.focus({ preventScroll: true });
  notice(
    [
      'Wave 0' + wave + ' · ' + ['Rapid fire', 'Reinforced shields', 'Charged rounds'][i],
      '第 ' + wave + ' 波 · ' + ['连发加速', '护盾强化', '棱镜弹升级'][i]
    ],
    2
  );
  tone(480, 0.22, 'sine', 0.05, 960);
}
function update(dt) {
  let dx = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft')),
    dy = Number(keys.has('s') || keys.has('arrowdown')) - Number(keys.has('w') || keys.has('arrowup'));
  if (pointer.touch && pointer.down) {
    dx = clamp((pointer.x - pointer.ox) / 85, -1, 1);
    dy = clamp((pointer.y - pointer.oy) / 85, -1, 1);
  }
  const n = Math.max(1, Math.hypot(dx, dy));
  player.x = clamp(player.x + (dx / n) * 250 * dt, 32, W - 32);
  player.y = clamp(player.y + (dy / n) * 250 * dt, 160, 630);
  const cd = Math.hypot(player.x - W / 2, player.y - 365);
  if (cd < 64) {
    const a = Math.atan2(player.y - 365, player.x - W / 2);
    player.x = W / 2 + Math.cos(a) * 64;
    player.y = 365 + Math.sin(a) * 64;
  }
  cool -= dt;
  invuln = Math.max(0, invuln - dt);
  spawnClock -= dt;
  if (remaining > 0 && spawnClock <= 0) {
    spawn();
    remaining--;
    spawnClock = Math.max(0.24, 0.95 - wave * 0.1);
  }
  let target = pointer;
  if (keys.has(' ') || keys.has('fire') || pointer.touch || !pointer.used)
    target = enemies.reduce(
      (best, e) =>
        !best || targetCost(e) < targetCost(best)
          ? e
          : best,
      null
    ) || {
      x: W / 2,
      y: 0
    };
  player.a = Math.atan2(target.y - player.y, target.x - player.x);
  if ((keys.has(' ') || keys.has('fire') || pointer.down) && cool <= 0) {
    cool = rate;
    bullets.push({
      x: player.x + Math.cos(player.a) * 24,
      y: player.y + Math.sin(player.a) * 24,
      vx: Math.cos(player.a) * 790,
      vy: Math.sin(player.a) * 790,
      life: 1.6
    });
    tone(520, 0.045, 'triangle', 0.018, 270);
    burst(player.x + Math.cos(player.a) * 27, player.y + Math.sin(player.a) * 27, '#d9fff2', 2, 30);
  }
  for (const b of bullets) {
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    for (const e of enemies) {
      if (e.hp <= 0 || b.life <= 0) continue;
      if (Math.hypot(b.x - e.x, b.y - e.y) < (e.elite ? 31 : 23)) {
        e.hp -= damage;
        e.hit = 0.15;
        b.life = 0;
        burst(e.x, e.y, e.elite ? '#ffcd8c' : '#cba2ff', 10, 130);
        if (e.hp <= 0) {
          score += e.elite ? 35 : 15;
          floatText(e.x, e.y - 20, e.elite ? '+35' : '+15');
          tone(340, 0.08, 'square', 0.015);
          shake = 2;
        }
      }
    }
  }
  bullets = bullets.filter((b) => b.life > 0 && b.x > -40 && b.x < W + 40 && b.y > -40 && b.y < H + 40);
  for (const e of enemies) {
    if (e.hp <= 0) continue;
    e.hit = Math.max(0, e.hit - dt);
    const tx = e.target === 'player' ? player.x : W / 2,
      ty = e.target === 'player' ? player.y : 365,
      a = Math.atan2(ty - e.y, tx - e.x);
    e.a = a;
    e.x += Math.cos(a) * (34 + wave * 9) * (e.elite ? 0.75 : 1) * dt;
    e.y += Math.sin(a) * (34 + wave * 9) * (e.elite ? 0.75 : 1) * dt;
    if (Math.hypot(e.x - W / 2, e.y - 365) < 58) {
      intact = false;
      crystal -= 12 * shield;
      e.hp = 0;
      shake = 10;
      flash = 0.6;
      burst(e.x, e.y, '#ffe4af', 24);
      tone(90, 0.22, 'sawtooth', 0.025);
    } else if (Math.hypot(e.x - player.x, e.y - player.y) < 32 && invuln <= 0) {
      player.hp -= 18 * shield;
      invuln = 0.8;
      shake = 8;
      flash = 0.7;
      e.x -= Math.cos(a) * 35;
      e.y -= Math.sin(a) * 35;
      tone(110, 0.14, 'sawtooth', 0.02);
    }
  }
  enemies = enemies.filter((e) => e.hp > 0);
  if (crystal <= 0 || player.hp <= 0) {
    finish(
      false,
      crystal <= 0 ? ['The crystal falls quiet.', '晶核熄灭了'] : ['Your watch is over.', '守卫倒下了'],
      [
        `Wave ${wave} / ${wavesToHold} · ${score} points. Intercept the invaders heading for the crystal.`,
        `坚持到第 ${wave} 波，得分 ${score}。优先拦截冲向晶核的敌人。`
      ]
    );
    return;
  }
  if (!remaining && !enemies.length) {
    if (intact) {
      perfectWaves++;
      score += 50;
    }
    if (wave >= wavesToHold) {
      finish(
        true,
        ['A new constellation.', '星辉堡垒守住了'],
        [
          `All ${siege ? wavesToHold : 'five'} waves repelled · ${score} points · ${Math.ceil(crystal)}% crystal integrity. ${perfectWaves} flawless waves (+${50 * perfectWaves}).`,
          `${siege ? wavesToHold : '五'}波敌人已全部击退。得分 ${score}，晶核剩余 ${Math.ceil(crystal)}%。其中 ${perfectWaves} 波晶核无伤，奖励 ${50 * perfectWaves} 分。`
        ]
      );
      return;
    }
    setState('upgrade');
    $('upgrades').hidden = false;
    put($('wave-label'), 'WAVE 0' + wave + ' CLEARED', '第 ' + wave + ' 波已守住');
    const nextCount = siege ? siege[wave].length : 6 + (wave + 1) * 2;
    put($('wave-report'),
      (intact ? 'Crystal untouched +50' : 'Crystal hit') + ' · ' + nextCount + ' incoming · Pick 1–3',
      (intact ? '晶核无伤 +50 分' : '晶核受损') + ' · 下一波 ' + nextCount + ' 名敌人 · 选择 1–3');
    const interval = Math.round(rate * 1000) + ' → ' + Math.round(Math.max(0.08, rate * 0.72) * 1000) + ' ms';
    $('upgrade-0').disabled = rate <= .08;
    if (rate <= .08) put($('rapid-detail'), 'Maximum speed', '已达最高射速');
    else put($('rapid-detail'), 'Fire interval ' + interval, '射击间隔 ' + interval);
    const heal = Math.min(40, 100 - Math.ceil(player.hp)), repair = Math.min(30, 100 - Math.ceil(crystal));
    put($('repair-detail'), `Health +${heal} · Crystal +${repair}`, `耐久 +${heal} · 晶核 +${repair}`);
    put(
      $('charge-detail'),
      'Damage ' + damage + ' → ' + (damage + 1),
      '伤害 ' + damage + ' → ' + (damage + 1)
    );
    $(rate <= .08 ? 'upgrade-1' : 'upgrade-0').focus({
      preventScroll: true
    });
    tone(600, 0.3, 'sine', 0.05, 1000);
  }
}
function cube(x, y, s, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s, y - s * 0.45);
  ctx.lineTo(x, y + s * 0.1);
  ctx.lineTo(x - s, y - s * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#304257';
  ctx.beginPath();
  ctx.moveTo(x - s, y - s * 0.45);
  ctx.lineTo(x, y + s * 0.1);
  ctx.lineTo(x, y + s);
  ctx.lineTo(x - s, y + s * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.7;
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.1);
  ctx.lineTo(x + s, y - s * 0.45);
  ctx.lineTo(x + s, y + s * 0.45);
  ctx.lineTo(x, y + s);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}
function draw() {
  bg('arena');
  ctx.fillStyle = '#0a132c44';
  ctx.fillRect(0, 0, W, H);
  glow(W / 2, 365, 190, '#56e3ff20');
  ctx.strokeStyle = '#81e9e96a';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 10]);
  ctx.beginPath();
  ctx.ellipse(W / 2, 382, 95, 59, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  sprite('crystal', W / 2, 345 + Math.sin(clock * 2) * 5, 110, 200);
  ctx.textAlign = 'center';
  ctx.font = 'bold 15px system-ui';
  ctx.fillStyle = intact ? '#ffdc89' : '#a7eeea';
  ctx.fillText(words('Left ', '剩余 ') + (remaining + enemies.length) + (intact ? '  ◆ +50' : ''), W / 2, 454);
  ctx.fillStyle = '#102b3a';
  ctx.fillRect(W / 2 - 50, 467, 100, 4);
  ctx.fillStyle = '#b0ffda';
  ctx.fillRect(W / 2 - 50, 467, Math.max(0, crystal), 4);
  for (const e of enemies) {
    glow(e.x, e.y, 50, e.elite ? '#ffb95626' : '#ca75ff18');
    ctx.fillStyle = '#0007';
    ctx.beginPath();
    ctx.ellipse(e.x, e.y + 19, 25, 9, 0, 0, 7);
    ctx.fill();
    cube(
      e.x,
      e.y + Math.sin(clock * 5 + e.phase) * 3,
      e.elite ? 27 : 21,
      e.hit > 0 ? '#fff9ee' : e.elite ? '#efb96e' : '#b77ce9'
    );
    const ex = e.x + Math.cos(e.a) * 10,
      ey = e.y + Math.sin(e.a) * 10;
    glow(ex, ey, 14, '#ff6cbd5c');
    ctx.fillStyle = '#fff1d8';
    ctx.fillRect(ex - 3, ey - 3, 6, 6);
    if (e.target === 'crystal') {
      const x = e.x, y = e.y + 34;
      line(x - 8, y - 4, x, y + 2, '#ffdf97', 4);
      line(x, y + 2, x + 8, y - 4, '#ffdf97', 4);
    }
    if (e.hp < e.max) {
      ctx.fillStyle = '#f9b6da';
      ctx.fillRect(e.x - 18, e.y - 35, (36 * e.hp) / e.max, 3);
    }
  }
  ctx.shadowColor = '#baffee';
  ctx.shadowBlur = 12;
  for (const b of bullets) line(b.x, b.y, b.x - b.vx * 0.018, b.y - b.vy * 0.018, '#d7fff1', 4);
  ctx.shadowBlur = 0;
  glow(player.x, player.y, 65, '#94e5ff28');
  if (invuln <= 0 || Math.sin(clock * 40) > 0) {
    ctx.fillStyle = '#0007';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + 24, 27, 9, 0, 0, 7);
    ctx.fill();
    {
      cube(player.x, player.y, 24, '#e3f0e1');
      cube(player.x, player.y - 26, 16, '#9ee4e1');
    }
    ctx.strokeStyle = '#fff0b2';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(player.x, player.y);
    ctx.lineTo(player.x + Math.cos(player.a) * 34, player.y + Math.sin(player.a) * 34);
    ctx.stroke();
    line(
      player.x,
      player.y,
      player.x + Math.cos(player.a) * 30,
      player.y + Math.sin(player.a) * 30,
      '#356779',
      4
    );
  }
  ctx.fillStyle = '#0c2035';
  ctx.fillRect(player.x - 25, player.y + 38, 50, 4);
  ctx.fillStyle = '#d0ffe2';
  ctx.fillRect(player.x - 25, player.y + 38, Math.max(0, player.hp) * 0.5, 4);
  if (pointer.used && !pointer.touch && state === 'playing') {
    ctx.strokeStyle = '#dcfff19a';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 12, 0, 7);
    ctx.stroke();
    line(pointer.x - 19, pointer.y, pointer.x + 19, pointer.y, '#dcfff16a', 1);
    line(pointer.x, pointer.y - 19, pointer.x, pointer.y + 19, '#dcfff16a', 1);
  }
  if (pointer.touch && pointer.down) {
    ctx.strokeStyle = '#d3ffec70';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pointer.ox, pointer.oy, 65, 0, 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(pointer.x, pointer.y, 19, 0, 7);
    ctx.stroke();
  }
}
function hud() {
  $('wave').textContent = wave + ' / ' + wavesToHold;
  $('core').textContent = Math.max(0, Math.ceil(crystal)) + '%';
  $('health').textContent = Math.max(0, Math.ceil(player.hp)) + '%';
  $('score').textContent = String(score).padStart(4, '0');
}
function setup() {
  $('priority').onclick = switchPriority;
  for (let i = 0; i < 3; i++) $('upgrade-' + i).onclick = () => upgrade(i);
  bindTouch('fire', 'fire');
}
const $ = (id) => document.getElementById(id),
  canvas = $('game'),
  ctx = canvas.getContext('2d', {
    alpha: false
  });
let W = 1280;
const H = 720,
  keys = new Set(),
  images = {},
  particles = [],
  floats = [];
let state = 'loading',
  ready = false,
  last = 0,
  clock = 0,
  shake = 0,
  flash = 0,
  muted = true,
  audio = null,
  noteUntil = 0,
  frameCount = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const pointer = {
  x: W / 2,
  y: 360,
  down: false,
  touch: false,
  used: false,
  ox: 0,
  oy: 0,
  id: null
};
const clamp = (n, a, b) => Math.max(a, Math.min(b, n)),
  rand = (a, b) => a + Math.random() * (b - a);
function fit() {
  if (!innerWidth || !innerHeight) return;
  const width = (H * innerWidth) / innerHeight;
  if (player && width !== W) {
    const shift = (width - W) / 2;
    player.x = Math.max(24, Math.min(width - 24, player.x + shift));
    for (const group of [enemies, bullets, particles, floats]) {
      for (const object of group) object.x += shift;
    }
    pointer.x += shift;
    pointer.ox += shift;
  }
  W = width;
  const d = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * d);
  canvas.height = Math.round(innerHeight * d);
}
fit();
addEventListener('resize', fit);
function image(name, file) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => {
      images[name] = im;
      resolve();
    };
    im.onerror = () => reject(new Error('Could not load ' + file));
    im.src = './assets/' + file;
  });
}
function bg(name) {
  const im = images[name];
  if (!im) return;
  const s = Math.max(W / im.width, H / im.height);
  ctx.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s);
}
function sprite(name, x, y, w, h, a = 0) {
  const im = images[name];
  if (!im) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.drawImage(im, -w / 2, -h / 2, w, h);
  ctx.restore();
}
function glow(x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function line(x, y, u, v, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(u, v);
  ctx.stroke();
}
function wake() {
  if (!audio) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (A) audio = new A();
  }
  if (audio?.state === 'suspended') audio.resume().catch(() => {});
}
function tone(f = 440, d = 0.1, type = 'sine', v = 0.04, end = f * 0.6) {
  if (muted || !audio || audio.state !== 'running') return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(30, end), t + d);
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g);
  g.connect(audio.destination);
  o.onended = () => {
    o.disconnect();
    g.disconnect();
  };
  o.start(t);
  o.stop(t + d + 0.01);
}
function burst(x, y, color, count = 20, speed = 150) {
  for (let i = 0; i < (reduced ? Math.ceil(count / 4) : count) && particles.length < 200; i++) {
    const a = rand(0, Math.PI * 2),
      v = rand(30, speed);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      color,
      life: rand(0.25, 0.75),
      size: rand(2, 6)
    });
  }
}
function floatText(x, y, text, color = '#ccffe5') {
  floats.push({
    x,
    y,
    text,
    color,
    life: 1.3
  });
}
function notice(text, seconds = 2) {
  put($('message'), ...text);
  $('message').classList.add('show');
  noteUntil = clock + seconds;
}
function clearInput() {
  keys.clear();
  pointer.down = false;
  pointer.id = null;
  document.querySelectorAll('.touch button').forEach((b) => b.removeAttribute('data-held'));
}
function setState(s) {
  state = s;
  document.body.dataset.state = s;
  clearInput();
}
function begin() {
  if (!ready) return;
  wake();
  clock = 0;
  shake = flash = 0;
  particles.length = floats.length = 0;
  setState('playing');
  window.stationGame.publish();
  $('menu').hidden = true;
  canvas.focus({ preventScroll: true });
  $('pause').textContent = 'Ⅱ';
  label($('pause'), 'Pause', '暂停');
  reset();
  hud();
  tone(310, 0.2, 'sine', 0.04, 620);
}
function menu(s, title, text) {
  setState(s);
  hud();
  $('menu').className = 'overlay ' + s;
  $('menu').hidden = false;
  put($('heading'), ...title);
  put($('description'), ...text);
  if (s === 'paused') put($('start'), 'Continue →', '继续 →');
  else put($('start'), 'Play again →', '再玩一局 →');
  $('restart').hidden = s !== 'paused';
  $('start').focus({
    preventScroll: true
  });
}
let outcome = 'lost';
function finish(won, title, text) {
  outcome = won ? 'won' : 'lost';
  shake = 12;
  tone(220, 0.5, 'triangle', 0.06, 90);
  menu('ended', title, text);
  window.stationGame.publish();
}
let beforePause = 'playing';
function pause() {
  if (state === 'playing' || state === 'upgrade') {
    beforePause = state;
    $('upgrades').hidden = true;
    menu(
      'paused',
      ['A moment of calm.', '守卫已暂停'],
      ['Continue when you are ready.', '继续后会回到暂停前的阶段。']
    );
    $('pause').textContent = '▶';
    label($('pause'), 'Resume', '继续');
  } else if (state === 'paused') resume();
}
function resume() {
  setState(beforePause);
  $('upgrades').hidden = beforePause !== 'upgrade';
  $('menu').hidden = true;
  if (state === 'playing') canvas.focus({ preventScroll: true });
  else if (state === 'upgrade') $(rate <= .08 ? 'upgrade-1' : 'upgrade-0').focus({ preventScroll: true });
  $('pause').textContent = 'Ⅱ';
  label($('pause'), 'Pause', '暂停');
  last = performance.now();
}
$('start').onclick = () => (state === 'paused' ? resume() : begin());
$('restart').onclick = begin;
$('pause').onclick = pause;
function setMuted(value) {
  muted = Boolean(value);
  put($('sound'), muted ? '♫ Off' : '♫ On', muted ? '♫ 关' : '♫ 开');
  label($('sound'), muted ? 'Enable sound' : 'Mute sound', muted ? '开启声音' : '关闭声音');
  $('sound').setAttribute('aria-pressed', String(!muted));
}
$('sound').onclick = () => {
  wake();
  setMuted(!muted);
  tone(660, 0.1);
};
setMuted(true);
function pos(e) {
  const r = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - r.left) / r.width) * W,
    y: ((e.clientY - r.top) / r.height) * H
  };
}
canvas.addEventListener('pointerdown', (e) => {
  if (pointer.id !== null) return;
  wake();
  const p = pos(e);
  Object.assign(pointer, p, {
    ox: p.x,
    oy: p.y,
    down: true,
    touch: e.pointerType === 'touch',
    used: true,
    id: e.pointerId
  });
  canvas.setPointerCapture(e.pointerId);
  if (state === 'playing') action('press');
});
canvas.addEventListener('pointermove', (e) => {
  if (pointer.id !== null && pointer.id !== e.pointerId) return;
  Object.assign(pointer, pos(e));
  pointer.used = true;
});
function release(e) {
  if (pointer.id !== null && e.pointerId !== pointer.id) return;
  pointer.down = false;
  pointer.id = null;
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k) && e.target.tagName !== 'BUTTON')
    e.preventDefault();
  if (e.repeat) return;
  wake();
  if (k === 'c' && !e.ctrlKey && !e.metaKey && !e.altKey) {
    switchPriority();
    return;
  }
  if (k === 'p' || k === 'escape') {
    pause();
    return;
  }
  if (e.target.tagName === 'BUTTON' && (k === ' ' || k === 'enter')) return;
  if (k === 'r') {
    if (ready) begin();
    return;
  }
  if (state === 'title' && (k === 'enter' || k === ' ')) {
    begin();
    return;
  }
  keys.add(k);
  if (state === 'playing' || state === 'upgrade') action(k);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
function bindTouch(id, key) {
  const b = $(id);
  if (!b) return;
  b.onpointerdown = (e) => {
    e.preventDefault();
    wake();
    b.setPointerCapture(e.pointerId);
    keys.add(key);
    if (state === 'playing') action(key);
  };
  const up = () => keys.delete(key);
  b.onpointerup = up;
  b.onpointercancel = up;
  b.onlostpointercapture = up;
}
addEventListener('blur', () => {
  clearInput();
  if (state === 'playing' || state === 'upgrade') pause();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearInput();
    if (state === 'playing' || state === 'upgrade') pause();
  }
});
function effects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    const p = floats[i];
    p.life -= dt;
    p.y -= 25 * dt;
    if (p.life <= 0) floats.splice(i, 1);
  }
  shake *= Math.exp(-dt * 15);
  flash = Math.max(0, flash - dt * 2);
  if (clock > noteUntil) $('message').classList.remove('show');
}
function paintEffects() {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px Arial';
  for (const p of floats) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  const v = ctx.createRadialGradient(W / 2, 320, Math.min(100, W * 0.2), W / 2, 360, Math.max(W, H) * 0.7);
  v.addColorStop(0, 'transparent');
  v.addColorStop(1, '#020c1e9c');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  if (flash) {
    ctx.fillStyle = `rgba(255,95,70,${flash * 0.25})`;
    ctx.fillRect(0, 0, W, H);
  }
}
function frame(t) {
  const dt = Math.min((t - last) / 1000 || 0, 0.035);
  last = t;
  if (ready) {
    if (state === 'playing') {
      clock += dt;
      update(dt);
      effects(dt);
    }
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.fillStyle = '#081622';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake && !reduced) ctx.translate(rand(-shake, shake), rand(-shake, shake));
    draw();
    paintEffects();
    ctx.restore();
    if (++frameCount % 6 === 0) hud();
  }
  requestAnimationFrame(frame);
}
setup();
Promise.all(ASSETS.map(([name, file]) => image(name, file)))
  .then(() => {
    ready = true;
    reset();
    setState('title');
    if (siege) put($('description'),
      `Level ${campaignLevel} · Repel ${wavesToHold} waves. Choose an upgrade between waves and keep the crystal standing.`,
      `第 ${campaignLevel} 关 · 击退 ${wavesToHold} 波敌人，守住晶核。每两波之间可选一项升级。`);
    $('start').disabled = false;
    put($('start'), 'Stand your ground →', '守护晶核 →');
    hud();
  })
  .catch((err) => {
    put($('heading'), 'The scene could not load.', '场景未能加载。');
    put($('description'), 'Reload to try again.', '重新加载后可再试一次。');
    put($('start'), 'Reload', '重新加载');
    $('start').disabled = false;
    $('start').onclick = () => location.reload();
  });
requestAnimationFrame(frame);
window.stationGame = {
  recordValue: () => score,
  phase: () => (state === 'title' ? 'ready' : state === 'ended' ? outcome : state),
  pause() {
    if (state === 'playing' || state === 'upgrade') pause();
  },
  start() {
    if (state === 'title') begin();
  },
  restart: begin,
  resume() {
    if (state === 'paused') resume();
  },
  setMuted,
  setLocale
};
