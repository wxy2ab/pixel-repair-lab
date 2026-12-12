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

const CFG = {
  accent: '#ffd48a',
  assets: [
    ['village', 'village.webp'],
    ['fox', 'fox.webp'],
    ['lantern', 'lantern.webp'],
    ['roof', 'rooftop.webp']
  ],
  cta: ['Chase the lanterns →', '追逐灯火 →'],
  end: ['Even foxes miss a step.', '小狐踏空了'],
  pause: ['The lanterns will wait. Your run resumes right here.', '灯火会等你，从当前屋檐继续奔跑。']
};
let fox, roofs, lanterns, scroll, speed, collected, jumps, hold, dist, landGlow;
let queuedJump = 0;
let light, rescues;
const lightCost = 8;
function addRoof(end) {
  const prev = roofs[roofs.length - 1],
    gap = rand(92, 145);
  const y = prev ? clamp(prev.y + rand(-30, 30), H * 0.64, H * 0.77) : H * 0.73;
  const r = {
    x: end + gap,
    w: rand(320, 530),
    y
  };
  roofs.push(r);
  for (let i = 0; i < 3; i++)
    lanterns.push({
      x: r.x + 70 + i * 70,
      y: y - 70 - (i === 1 ? 30 : 0),
      got: false
    });
  return r.x + r.w;
}
function reset() {
  scroll = 0;
  speed = 250;
  collected = 0;
  light = rescues = 0;
  dist = 0;
  jumps = 0;
  queuedJump = 0;
  hold = false;
  landGlow = 0;
  roofs = [
    {
      x: -100,
      w: Math.max(W * 0.8, 740),
      y: H * 0.73
    }
  ];
  lanterns = [
    {
      x: W * 0.22 + 200,
      y: H * 0.73 - 70,
      got: false
    },
    {
      x: W * 0.22 + 280,
      y: H * 0.73 - 94,
      got: false
    }
  ];
  fox = {
    y: roofs[0].y,
    vy: 0,
    ground: true
  };
  let e = roofs[0].x + roofs[0].w;
  while (e < W + 1600) e = addRoof(e);
}
function jump(held = true) {
  if (jumps >= 2) {
    // Keep a press just before touchdown. A released tap still makes a short hop.
    if (fox.vy > 0) {
      queuedJump = .14;
      hold = held;
    }
    return;
  }
  fox.vy = -455;
  fox.ground = false;
  jumps++;
  hold = held;
  burst(W * 0.22, fox.y - 7, jumps === 2 ? '#b6e5dc' : '#ffdca3', 14, 120);
  tone(jumps === 2 ? 660 : 460, 0.13, 'triangle', 0.05, 900);
}
function action(k, e) {
  if (k === ' ' || k === 'arrowup' || k === 'w' || k === 'press') jump();
  if (k === 'release' || (k === 'keyup' && [' ', 'arrowup', 'w'].includes(e.key.toLowerCase()))) hold = false;
}
function update(dt) {
  const old = fox.y;
  speed = Math.min(365, speed + dt * 1.8);
  scroll += speed * dt;
  dist = scroll / 12;
  fox.vy += (hold && fox.vy < 0 ? 1000 : 1500) * dt;
  fox.y += fox.vy * dt;
  fox.ground = false;
  const fx = scroll + W * 0.22;
  for (const r of roofs) {
    if (fx + 20 > r.x && fx - 20 < r.x + r.w && old <= r.y + 1 && fox.y >= r.y && fox.vy >= 0) {
      if (fox.vy > 250) {
        burst(W * 0.22, r.y, '#ffd9a1', 10, 90);
        landGlow = 0.3;
        tone(170, 0.04, 'sine', 0.025, 100);
      }
      fox.y = r.y;
      fox.vy = 0;
      fox.ground = true;
      jumps = 0;
      if (queuedJump > 0) {
        queuedJump = 0;
        jump(hold);
      }
      break;
    }
  }
  queuedJump = Math.max(0, queuedJump - dt);
  for (const l of lanterns) {
    if (!l.got && Math.abs(l.x - fx) < 40 && Math.abs(l.y - (fox.y - 38)) < 52) {
      l.got = true;
      collected++;
      const charged = light === lightCost - 1;
      light = Math.min(lightCost, light + 1);
      burst(l.x - scroll, l.y, '#ffd178', 22, 160);
      floatText(l.x - scroll, l.y - 25, charged ? words('RESCUE READY', '灯火护身') : words('+1 LANTERN', '+1 灯笼'), '#ffdb91');
      tone(650 + (collected % 4) * 110, 0.13, 'sine', 0.055, 1300);
    }
  }
  while (roofs[roofs.length - 1].x + roofs[roofs.length - 1].w < scroll + W + 600)
    addRoof(roofs[roofs.length - 1].x + roofs[roofs.length - 1].w);
  roofs = roofs.filter((r) => r.x + r.w > scroll - 150);
  lanterns = lanterns.filter((l) => l.x > scroll - 100);
  landGlow = Math.max(0, landGlow - dt);
  if (fox.y > H && light === lightCost) {
    // Fly back up above a roof with enough room left to land at full speed.
    const roof = roofs.find(r => r.x + r.w > fx + 170);
    if (roof) {
      light = 0;
      rescues++;
      queuedJump = 0;
      fox.y = roof.y - 95;
      fox.vy = 0;
      jumps = 0;
      hold = false;
      burst(W * .22, fox.y, '#9bfde2', 28, 155);
      floatText(W * .22, fox.y - 60, words('SAVED!', '灯火救援！'), '#9bfde2');
      tone(420, .35, 'sine', .07, 1050);
    }
  }
  if (fox.y > H + 100)
    end([
      `${collected} lanterns · ${Math.floor(dist)} m · ${rescues} ${rescues === 1 ? 'rescue' : 'rescues'}`,
      `带回 ${collected} 盏灯笼，跑过 ${Math.floor(dist)} 米。灯火救援 ${rescues} 次。`
    ]);
}
function draw() {
  const iw = (H * 16) / 9,
    offset = (scroll * 0.12) % iw;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(images.village, -offset, 0, iw, H);
  ctx.drawImage(images.village, iw - offset, 0, iw, H);
  ctx.fillStyle = '#19152b22';
  ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 30; i++) {
    const x = (((i * 117 - scroll * 0.24) % W) + W) % W,
      y = ((i * 77) % H) + Math.sin(clock + i) * 12;
    glow(x, y, 9, '#ffd18517');
    ctx.fillStyle = '#ffe8a499';
    ctx.fillRect(x, y, 2, 2);
  }
  for (const r of roofs) {
    const sx = r.x - scroll;
    if (sx > W || sx + r.w < 0) continue;
    ctx.fillStyle = '#15162d';
    ctx.fillRect(sx, r.y + 15, r.w, H - r.y);
    for (let x = sx; x < sx + r.w; x += 200) {
      const w = Math.min(200, sx + r.w - x);
      ctx.drawImage(images.roof, 0, 0, (images.roof.width * w) / 200, images.roof.height, x, r.y - 9, w, 165);
    }
    ctx.fillStyle = '#676079';
    ctx.fillRect(sx - 4, r.y - 4, r.w + 8, 5);
    ctx.fillStyle = '#d6a277';
    ctx.fillRect(sx - 4, r.y - 4, r.w + 8, 2);
    for (let q = 10; q < r.w; q += 25) line(sx + q, r.y + 2, sx + q - 8, r.y + 12, '#302b46', 2);
    ctx.fillStyle = '#0d112438';
    ctx.fillRect(sx, r.y + 70, r.w, H - r.y);
  }
  for (const l of lanterns) {
    if (l.got) continue;
    const sx = l.x - scroll,
      y = l.y + Math.sin(clock * 2 + l.x) * 4;
    if (sx < -40 || sx > W + 40) continue;
    glow(sx, y, 65, '#ffba4e22');
    sprite('lantern', sx, y, 29, 45);
  }
  const fx = W * 0.22;
  if (light === lightCost) {
    ctx.strokeStyle = '#9bfde2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(fx, fox.y - 36, 58, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (!fox.ground && fox.vy > 0) {
    // During descent the vertical acceleration is fixed. Mark the first reachable roof.
    for (const roof of roofs) {
      if (roof.y < fox.y) continue;
      const dt = (Math.sqrt(fox.vy ** 2 + 3000 * (roof.y - fox.y)) - fox.vy) / 1500;
      const x = scroll + fx + speed * dt + .9 * dt * dt;
      if (x < roof.x - 20 || x > roof.x + roof.w + 20) continue;
      line(x - scroll - 19, roof.y - 3, x - scroll + 19, roof.y - 3, '#a5ffde', 6);
      break;
    }
  }
  glow(fx, fox.y - 30, 85, '#ffbf6420');
  ctx.fillStyle = '#090f2666';
  ctx.beginPath();
  ctx.ellipse(fx, fox.y + 5, 32, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  const bob = fox.ground ? Math.sin(clock * 24) * 2 : 0,
    angle = fox.ground ? Math.sin(clock * 15) * 0.025 : clamp(fox.vy * 0.00015, -0.1, 0.1);
  sprite('fox', fx, fox.y - 35 + bob, 104, 73, angle);
  if (landGlow) glow(fx, fox.y, 50, '#ffd78b44');
  ctx.imageSmoothingEnabled = true;
  for (let i = 0; i < 8; i++) {
    const x = (((i * 271 - scroll * 0.65) % W) + W) % W,
      y = (clock * 16 + i * 95) % H;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(clock + i);
    ctx.fillStyle = '#efb6a873';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4, 2, 0, 0, 7);
    ctx.fill();
    ctx.restore();
  }
}
function hud() {
  const notice = document.querySelector('.notice');
  if (light === lightCost) put(notice, 'Rescue ready · Your next fall is safe', '灯火护身 · 踏空时可获救一次');
  else put(notice, `Rescue light  ${light} / ${lightCost}  ·  Jump twice to cross gaps`, `灯火护身  ${light} / ${lightCost}  ·  空中可再跳一次`);
  document.querySelector('#collected').textContent = String(collected).padStart(2, '0');
  document.querySelector('#distance').textContent = Math.floor(dist) + words(' m', ' 米');
  document.querySelector('#jumps').textContent = '◆'.repeat(2 - jumps) + '◇'.repeat(jumps);
}
const canvas = document.querySelector('canvas'),
  ctx = canvas.getContext('2d', {
    alpha: false
  });
const reducedMotion = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)').matches : false;
let W = 1280,
  H = 720,
  DPR = 1,
  state = 'loading',
  clock = 0,
  last = 0,
  shake = 0,
  muted = false,
  audio,
  ready = false;
const overlay = document.querySelector('.overlay'),
  headline = document.querySelector('h1'),
  desc = document.querySelector('.description'),
  start = document.querySelector('#start'),
  restart = document.querySelector('#restart'),
  pauseButton = document.querySelector('#pause');
const particles = [],
  floats = [];
const rand = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function fit() {
  if (!innerWidth || !innerHeight) return;
  H = 720;
  const width = Math.max(400, (H * innerWidth) / innerHeight);
  // The fox is drawn at 22% of the viewport. Keep the same roof under its feet when rotating.
  if (roofs && width !== W) {
    const shift = (width - W) * .22;
    for (const group of [roofs, lanterns, particles, floats]) {
      for (const object of group) object.x += shift;
    }
  }
  W = width;
  DPR = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(innerWidth * DPR);
  canvas.height = Math.round(innerHeight * DPR);
}
fit();
addEventListener('resize', fit);
const images = {};
function load(name, file) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    im.onload = () => {
      images[name] = im;
      resolve();
    };
    im.onerror = () => reject(new Error('Unable to load ' + file));
    im.src = './assets/' + file;
  });
}
function wakeAudio() {
  if (!audio) {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (Audio) audio = new Audio();
  }
  if (audio && audio.state === 'suspended') audio.resume().catch(() => {});
}
function tone(freq = 440, duration = 0.08, type = 'sine', volume = 0.05, end = freq * 0.5) {
  if (!audio || muted || audio.state !== 'running') return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, end), t + duration);
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + duration);
  o.connect(g);
  g.connect(audio.destination);
  o.start(t);
  o.stop(t + duration + 0.01);
}
function burst(x, y, color, count = 20, force = 170) {
  for (let i = 0; i < (reducedMotion ? Math.ceil(count / 3) : count) && particles.length < 180; i++) {
    const a = rand(0, Math.PI * 2),
      v = rand(15, force);
    particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rand(0.25, 0.7),
      max: 0.7,
      color,
      size: rand(2, 5)
    });
  }
}
function floatText(x, y, text, color = CFG.accent) {
  floats.push({
    x,
    y,
    text,
    color,
    life: 1
  });
}
function sprite(name, x, y, w, h, angle = 0) {
  const im = images[name];
  if (!im) return;
  ctx.save();
  ctx.translate(x, y);
  if (angle) ctx.rotate(angle);
  ctx.drawImage(im, -w / 2, -h / 2, w, h);
  ctx.restore();
}
function line(x1, y1, x2, y2, color, width = 2) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}
function glow(x, y, r, color) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}
function begin() {
  if (!ready) return;
  wakeAudio();
  reset();
  hud();
  particles.length = 0;
  floats.length = 0;
  shake = 0;

  state = 'playing';
  window.stationGame.publish();
  document.body.dataset.state = state;
  overlay.hidden = true;
  canvas.focus({ preventScroll: true });
  pauseButton.textContent = 'Ⅱ';
  label(pauseButton, 'Pause', '暂停');
  tone(260, 0.2, 'sine', 0.06, 520);
}
function showMenu(mode, title, message) {
  state = mode;
  hud();
  document.body.dataset.state = state;
  overlay.className = 'overlay ' + mode;
  overlay.hidden = false;
  put(headline, ...title);
  put(desc, ...message);
  if (mode === 'paused') put(start, 'Resume →', '继续 →');
  else put(start, 'Play again →', '再玩一局 →');
  restart.hidden = mode !== 'paused';
  start.focus({
    preventScroll: true
  });
}
function end(message) {
  tone(160, 0.4, 'sawtooth', 0.04, 40);
  shake = 16;
  showMenu('ended', CFG.end, message);
  window.stationGame.publish();
}
function pause() {
  if (state === 'playing') {
    queuedJump = 0;
    hold = false;

    showMenu('paused', ['Take a breath.', '跑酷已暂停'], CFG.pause);
    pauseButton.textContent = '▶';
    label(pauseButton, 'Resume', '继续');
  } else if (state === 'paused') resume();
}
function resume() {
  state = 'playing';
  document.body.dataset.state = state;
  overlay.hidden = true;
  canvas.focus({ preventScroll: true });
  pauseButton.textContent = 'Ⅱ';
  label(pauseButton, 'Pause', '暂停');
  last = performance.now();
}
start.onclick = () => (state === 'paused' ? resume() : begin());
restart.onclick = begin;
pauseButton.onclick = pause;
function setMuted(value) {
  muted = Boolean(value);
  const button = document.querySelector('#sound');
  button.textContent = muted ? '♫̸' : '♫';
  label(button, muted ? 'Enable sound' : 'Mute sound', muted ? '开启声音' : '关闭声音');
  button.setAttribute('aria-pressed', String(!muted));
}
document.querySelector('#sound').onclick = () => {
  wakeAudio();
  setMuted(!muted);
};
setMuted(true);
canvas.addEventListener('pointerdown', (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  wakeAudio();

  canvas.setPointerCapture(e.pointerId);
  if (state === 'playing') action('press', e);
});
function release() {
  action('release');
}
canvas.addEventListener('pointerup', release);
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('lostpointercapture', release);
addEventListener('keydown', (e) => {
  const k = e.key.toLowerCase();
  if ([' ', 'arrowup'].includes(k) && e.target.tagName !== 'BUTTON') e.preventDefault();
  if (e.repeat) return;
  wakeAudio();
  if (k === 'escape' || k === 'p') {
    pause();
    return;
  }
  if (e.target.tagName === 'BUTTON' && (k === 'enter' || k === ' ')) return;
  if ((k === 'enter' || k === ' ') && state === 'title') {
    begin();
    return;
  }
  if (k === 'r' && ready) {
    begin();
    return;
  }
  if (state === 'playing') action(k);
});
addEventListener('keyup', (e) => {
  action('keyup', e);
});
function blur() {
  if (state === 'playing') pause();
}
addEventListener('blur', blur);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) blur();
});
function effects(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-dt * 2);
    p.vy *= Math.exp(-dt * 2);
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = floats.length - 1; i >= 0; i--) {
    floats[i].life -= dt;
    floats[i].y -= dt * 32;
    if (floats[i].life <= 0) floats.splice(i, 1);
  }
  shake *= Math.exp(-dt * 14);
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
    ctx.globalAlpha = clamp(p.life * 2, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x, p.y);
  }
  ctx.globalAlpha = 1;
  const v = ctx.createRadialGradient(W / 2, H * 0.45, H * 0.25, W / 2, H * 0.5, Math.max(W, H) * 0.72);
  v.addColorStop(0, 'transparent');
  v.addColorStop(1, '#020615b0');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
}
let hudTick = 0;
function frame(t) {
  const dt = Math.min((t - last) / 1000 || 0, 0.034);
  last = t;
  if (ready) {
    if (state === 'playing') {
      clock += dt;
      update(dt);
      effects(dt);
    }
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    ctx.fillStyle = '#080d1c';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (shake && !reducedMotion) ctx.translate(rand(-shake, shake), rand(-shake, shake));
    draw();
    paintEffects();
    ctx.restore();
    hudTick += dt;
    if (hudTick > 0.1) {
      hudTick = 0;
      hud();
    }
  }
  requestAnimationFrame(frame);
}
Promise.all(CFG.assets.map(([name, file]) => load(name, file)))
  .then(() => {
    ready = true;
    reset();
    state = 'title';
    document.body.dataset.state = state;
    start.disabled = false;
    put(start, ...CFG.cta);
    hud();
  })
  .catch((e) => {
    put(headline, 'Art could not load.', '图片未能加载。');
    put(desc, 'Reload to try again.', '重新加载后可再试一次。');
    put(start, 'Reload', '重新加载');
    start.disabled = false;
    start.onclick = () => location.reload();
  });
requestAnimationFrame(frame);
window.stationGame = {
  recordValue: () => Math.floor(dist),
  phase: () => (state === 'title' ? 'ready' : state === 'ended' ? 'lost' : state),
  pause() {
    if (state === 'playing') pause();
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
