// Adapted from OpenGame slime-swell (Apache-2.0), revision 7d74b94e.
const META = { "id": "slime-swell", "title": "Slime Swell", "zh": "史莱姆膨胀城", "hint": "拖动吞掉小物体，争夺体积第一", "enHint": "Drag to eat smaller objects. Grow bigger than rival slimes." };
const canvas = document.querySelector("canvas"), c = canvas.getContext("2d");
let zh = (new URLSearchParams(location.search).get("lang") || navigator.language).toLowerCase().startsWith("zh");
const T = (a, b) => zh ? a : b;
const controls = () => T("方向键或 WASD 移动，也可拖动。", "Steer with arrows, WASD, or drag.");
function setLocale(locale) {
  zh = locale === "zh";
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = T("史莱姆膨胀城", "Slime Swell");
  canvas.setAttribute("aria-label", document.title + " · " + controls());
}
setLocale(zh ? "zh" : "en");
const W = 360, H = 640;
const raceSeconds = campaignLevel ? 30 + Math.floor((campaignLevel - 1) / 10) * 5 : 60;
const requiredVolume = campaignLevel ? 350 + campaignLevel * 38 : 0;
const rivalCap = campaignLevel ? Math.round(requiredVolume * .86) : 1100;
let phase = "ready", elapsed = 0, score = 0, last = 0, shake = 0, muted = false, audio = null, activePointer = null, px = 180, py = 520;
const art = Object.fromEntries([0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].map((i) => {
  const image = new Image();
  image.src = "./assets/" + String(i).padStart(2, "0") + ".webp";
  return [i, image];
}));
let flash = 0;
function sprite(i, x, y, w, h, alpha = 1) {
  const im = art[i];
  if (!im.complete || !im.naturalWidth)
    return false;
  c.save();
  c.globalAlpha = alpha;
  c.imageSmoothingEnabled = true;
  c.drawImage(im, x, y, w, h);
  c.restore();
  return true;
}
function tile(i, x, y, w, h, size = 96, offset = 0) {
  const im = art[i];
  if (!im.complete || !im.naturalWidth)
    return false;
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  for (let yy = y - size + offset % size; yy < y + h; yy += size)
    for (let xx = x; xx < x + w; xx += size)
      c.drawImage(im, xx, yy, size, size);
  c.restore();
  return true;
}
function impact(x, y, color = "#fff4b0", amount = 24) {
  burst(x, y, color, amount);
  flash = reduced ? 0 : 0.11;
  shake = reduced ? 0 : Math.max(shake, 4);
}
function tutorial(ms) {
  if (!(phase === "ready" || phase === "playing" && elapsed < 3))
    return;
  let x = 180 + (reduced ? 0 : Math.sin(ms / 400) * 53);
  panel(36, 461, 288, 37, "#112236");
  text(T(META.hint, META.enHint), 180, 485, 11, "#fff8d4");
  if (!sprite(13, x - 18, 501, 48, 58))
    text("☝", x, 540, 40);
  text("↔", 180, 548, 28, "#ffe49c");
}
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let particles = [], labels = [];
function fit() {
  let d = Math.min(devicePixelRatio || 1, 2), r = canvas.getBoundingClientRect();
  canvas.width = Math.round(r.width * d);
  canvas.height = Math.round(r.height * d);
}
addEventListener("resize", fit);
fit();
function wake() {
  if (!audio) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (A)
      try {
        audio = new A();
      } catch {
      }
  }
  if (audio?.state === "suspended")
    audio.resume().catch(() => {
    });
}
function tone(f = 520) {
  if (muted || !audio || audio.state !== "running")
    return;
  let o = audio.createOscillator(), g = audio.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(f, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(f * 0.5, audio.currentTime + 0.16);
  g.gain.setValueAtTime(0.045, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(1e-3, audio.currentTime + 0.18);
  o.connect(g);
  g.connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.2);
}
function burst(x, y, color = "#ffe296", n = 14) {
  for (let i = 0; i < n; i++)
    particles.push({ x, y, vx: (Math.random() - 0.5) * 170, vy: (Math.random() - 0.7) * 160, t: 0.65, color });
  if (particles.length > 220)
    particles.splice(0, particles.length - 220);
}
function pop(text2, x = 180, y = 330, color = "#fff0a8") {
  labels.push({ text: text2, x, y, color, t: 1 });
  tone();
}
function end(win) {
  phase = win ? "won" : "lost";
  window.stationGame.publish();
  activePointer = null;
  tone(win ? 780 : 140);
}
function start() {
  if (phase === "ready") {
    phase = "playing";
    window.stationGame.publish();
  }
}
function restart() {
  phase = "ready";
  elapsed = 0;
  score = 0;
  particles = [];
  labels = [];
  shake = 0;
  flash = 0;
  activePointer = null;
  px = 180;
  py = 520;
  init();
}
function rect(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function circle(x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function text(s, x, y, size = 18, color = "#f8f5e7", align = "center") {
  c.save();
  c.fillStyle = color;
  c.font = `800 ${size}px system-ui,sans-serif`;
  c.textAlign = align;
  c.lineJoin = "round";
  c.strokeStyle = "#132131";
  c.lineWidth = Math.max(2, size * 0.14);
  c.strokeText(s, x, y);
  c.fillText(s, x, y);
  c.restore();
}
function panel(x, y, w, h, color = "#17243e") {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, 12);
  c.fill();
}
function pointer(e) {
  let r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (phase === "paused" || e.button !== 0 || activePointer !== null)
    return;
  wake();
  const p = pointer(e);
  if (p.x > 302 && p.y < 58) {
    muted = !muted;
    return;
  }
  if (phase === "won" || phase === "lost") {
    if (p.y > 380 && p.y < 454) {
      stationGame.restart();
    }
    return;
  }
  activePointer = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  px = p.x;
  py = p.y;
  start();
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== activePointer)
    return;
  let p = pointer(e);
  px = p.x;
  py = p.y;
});
for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
  canvas.addEventListener(event, (e) => {
    if (e.pointerId === activePointer)
      activePointer = null;
  });
function frame(ms) {
  const dt = !last || document.hidden || phase === "paused" ? 0 : Math.min(.033, Math.max(0, (ms - last) / 1000));
  last = ms;
  if (phase === "playing") {
    elapsed += dt;
    update(dt);
  }
  c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
  c.save();
  if (shake > 0) {
    c.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    shake = Math.max(0, shake - dt * 28);
  }
  draw();
  for (let i = particles.length - 1; i >= 0; i--) {
    let p = particles[i];
    p.t -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 200 * dt;
    if (p.t <= 0) {
      particles.splice(i, 1);
      continue;
    }
    circle(p.x, p.y, 2, p.color);
  }
  for (let i = labels.length - 1; i >= 0; i--) {
    let p = labels[i];
    p.t -= dt;
    p.y -= dt * 50;
    text(p.text, p.x, p.y, 23 + Math.sin(Math.min(1, (1 - p.t) * 4) * Math.PI) * 8, p.color);
    if (p.t <= 0)
      labels.splice(i, 1);
  }
  c.restore();
  if (flash > 0) {
    c.save();
    c.globalAlpha = Math.min(0.38, flash * 2);
    rect(0, 100, 360, 540, "#ffffff");
    c.restore();
    flash = Math.max(0, flash - dt);
  }
  panel(10, 10, 340, 48, "#101b2d");
  sprite(12, 8, 7, 344, 55);
  panel(24, 64, 312, 29, "#17283d");
  text(T(META.zh, META.title), 22, 39, 16, "#ffffff", "left");
  text(muted ? T("静音", "OFF") : T("声音", "SND"), 325, 39, 12);
  text(hud(), 180, 84, 16);
  tutorial(ms);
  if (phase === "ready") {
    panel(14, 565, 332, 58);
    text(controls(), 180, 604, 13, "#8fe6bd");
  }
  if (phase === "paused") {
    panel(80, 288, 200, 64);
    text(T("已暂停", "Paused"), 180, 328, 22);
  }
  if (phase === "won" || phase === "lost") {
    rect(0, 100, 360, 540, "#06101fe8");
    const rival = Math.max(...snapshot().rivals);
    const behind = Math.max(0, Math.ceil(Math.max(requiredVolume, ...blobs.slice(1).map(b => b.v)) - blobs[0].v));
    text(phase === "won" ? T("体积冠军", "City champion") : T("时间到", "Time up"), 180, 235, 30);
    text(behind ? T(`还差 ${behind} 体积`, `Short by ${behind} volume`) : T(`领先对手 ${score - rival}`, `Lead +${score - rival}`), 180, 276, 18, "#8fe6bd");
    text(T("体积排名 ", "VOLUME RANK ") + snapshot().rank + "/4", 180, 320, 16);
    text(T("得分 ", "SCORE ") + score, 180, 354, 22, "#ffe299");
    panel(65, 386, 230, 60, "#23745b");
    text(T("再来一局 ↻", "PLAY AGAIN ↻"), 180, 423, 21);
  }
  requestAnimationFrame(frame);
}
let blobs, objects, camX, camY;
function init() {
  blobs = [{ x: 600, y: 600, v: 120, color: "#8bea9b" }, { x: 250, y: 250, v: 110, eatCooldown: 0, cap: 1100, color: "#f3a779" }, { x: 950, y: 280, v: 110, eatCooldown: 0, cap: 1100, color: "#bda0f0" }, { x: 900, y: 950, v: 110, eatCooldown: 0, cap: 1100, color: "#79c8ed" }];
  objects = [];
  const random = campaignLevel ? campaignRandom(campaignLevel, 0x736c696d) : Math.random;
  if (campaignLevel) {
    const corner = () => random() < .5 ? 170 + random() * 180 : 850 + random() * 180;
    for (const rival of blobs.slice(1)) {
      rival.x = corner();
      rival.y = corner();
      rival.cap = rivalCap;
    }
  }
  for (let i = 0; i < 240; i++) {
    let size = [5, 8, 13, 20, 30, 45][i % 6];
    objects.push({ x: 35 + random() * 1130, y: 35 + random() * 1130, size, v: size * size * 0.75, kind: i % 6 });
  }
  const heading = campaignLevel ? random() * 2 * Math.PI : 0;
  for (let i = 0; i < 35; i++) {
    let a = i * 2.39996, r = 28 + Math.sqrt(i) * 17;
    if (campaignLevel) {
      // Three feeding grounds: winding trail, crossing avenues, or a spiral orchard.
      if (campaignLevel % 3 === 0) { a = Math.sin(i / 8) * .75; r = 12 + i * 8; }
      if (campaignLevel % 3 === 1) { a = (i % 4) * Math.PI / 2; r = 16 + Math.floor(i / 4) * 23; }
      a += heading;
    }
    objects.push({ x: 600 + Math.cos(a) * r, y: 600 + Math.sin(a) * r, size: i < 16 ? 5 : 8, v: i < 16 ? 20 : 40, kind: i % 2 });
  }
  camX = 600;
  camY = 600;
}
const radius = (b) => Math.sqrt(b.v) * 1.3;
const edible = (b, food) => food.size < radius(b) * .78;
function snapshot() {
  return { remaining: Math.max(0, raceSeconds - elapsed), volume: Math.round(blobs[0].v), position: { x: blobs[0].x, y: blobs[0].y }, rank: 1 + blobs.slice(1).filter((b) => b.v > blobs[0].v).length, rivals: blobs.slice(1).map((b) => Math.round(b.v)), aiCap: rivalCap, aiRange: 125, objects: objects.length };
}
function hud() {
  let s = snapshot();
  return Math.ceil(s.remaining) + "s   " + T("体积 ", "VOL ") + s.volume + "   #" + s.rank + "/4";
}
function update(dt) {
  blobs.forEach((b, i) => {
    b.chew = Math.max(0, (b.chew || 0) - dt);
    b.eatCooldown = Math.max(0, (b.eatCooldown || 0) - dt);
    let dx = 0, dy = 0;
    if (!i && activePointer !== null) {
      dx = px - 180;
      dy = py - 350;
    } else if (!i && held.size) {
      const axis = keyboardAxis();
      dx = axis.x * 100;
      dy = axis.y * 100;
    } else if (i && b.v < b.cap) {
      let target = null, best = 125;
      for (const o of objects)
        if (edible(b, o)) {
          let dist = Math.hypot(o.x - b.x, o.y - b.y);
          if (dist < best) {
            best = dist;
            target = o;
          }
        }
      if (target) {
        dx = target.x - b.x;
        dy = target.y - b.y;
      }
    }
    const len = Math.hypot(dx, dy);
    if (len > 5) {
      const speed = i ? 42 : 175;
      b.x = Math.max(15, Math.min(1185, b.x + dx / len * Math.min(len, speed * dt)));
      b.y = Math.max(15, Math.min(1185, b.y + dy / len * Math.min(len, speed * dt)));
    }
    if (i && (b.eatCooldown > 0 || b.v >= b.cap))
      return;
    for (let n = objects.length - 1; n >= 0; n--) {
      const o = objects[n];
      if (edible(b, o) && Math.hypot(b.x - o.x, b.y - o.y) < radius(b)) {
        const gain = i ? Math.min(o.v * 0.38, 70, b.cap - b.v) : o.v;
        b.v += gain;
        b.chew = 0.3;
        objects.splice(n, 1);
        if (i) {
          b.eatCooldown = 0.85;
          break;
        }
        score = Math.round(b.v);
        const zoom = Math.min(1, 80 / radius(b));
        pop("+" + Math.round(gain), (o.x - camX) * zoom + 180, (o.y - camY) * zoom + 350);
        impact((o.x - camX) * zoom + 180, (o.y - camY) * zoom + 350, b.color, 8);
      }
    }
  });
  for (let i = 1; i < blobs.length; i++) {
    let p = blobs[0], b = blobs[i], dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy), min = (radius(p) + radius(b)) * 0.55;
    if (d < min) {
      let angle = d ? Math.atan2(dy, dx) : i * 2;
      b.x = Math.max(15, Math.min(1185, b.x + Math.cos(angle) * dt * 60));
      b.y = Math.max(15, Math.min(1185, b.y + Math.sin(angle) * dt * 60));
    }
  }
  camX = blobs[0].x;
  camY = blobs[0].y;
  if (elapsed >= raceSeconds) {
    const rank = snapshot().rank;
    score = Math.round(blobs[0].v);
    end(rank === 1 && blobs[0].v >= requiredVolume);
  }
}
function draw() {
  rect(0, 0, 360, 640, "#b8d4b9");
  c.save();
  c.translate(180, 350);
  const zoom = Math.min(1, 80 / radius(blobs[0]));
  c.scale(zoom, zoom);
  c.translate(-camX, -camY);
  const groundX = Math.floor((camX - 180 / zoom) / 110) * 110;
  const groundY = Math.floor((camY - 350 / zoom) / 110) * 110;
  tile(0, groundX, groundY, Math.ceil(360 / zoom / 110) * 110 + 220, Math.ceil(640 / zoom / 110) * 110 + 220, 110);
  for (let i = 0; i < 7; i++) {
    rect(i * 200 - 20, 0, 40, 1200, "#526977");
    rect(0, i * 200 - 20, 1200, 40, "#526977");
    for (let j = 0; j < 12; j++) {
      rect(i * 200 - 1, j * 110, 2, 18, "#f5e4a4");
      rect(j * 110, i * 200 - 1, 18, 2, "#f5e4a4");
    }
    for (let k = 0; k < 5; k++) {
      rect(i * 200 - 18, 74 + k * 6, 36, 3, "#dce7df");
      rect(74 + k * 6, i * 200 - 18, 3, 36, "#dce7df");
    }
  }
  let nearby = null, closest = Infinity;
  for (const o of objects) {
    const distance = Math.hypot(o.x - camX, o.y - camY);
    if (distance < closest && edible(blobs[0], o)) {
      closest = distance;
      nearby = o;
    }
    const idx = [8, 7, 9, 10, 11, 11][o.kind], sz = Math.max(14, o.size * 1.9);
    if (Math.abs(o.x - camX) > 180 / zoom + sz || Math.abs(o.y - camY) > 350 / zoom + sz) continue;
    if (!sprite(idx, o.x - sz / 2, o.y - sz / 2, sz, sz))
      circle(o.x, o.y, o.size, "#789d7d");
    if (phase === "playing" && edible(blobs[0], o)) {
      circle(o.x, o.y + sz * .43, 4 / zoom, "#244d46");
      circle(o.x, o.y + sz * .43, 2.5 / zoom, "#ffe299");
    }
  }
  blobs.forEach((b, i) => {
    const r = radius(b), chew = b.chew || 0, sy = chew ? 1 + Math.sin(chew * 25) * 0.13 : 1;
    circle(b.x, b.y + r * 0.42, r * 0.87, "#325e6a42");
    c.save();
    c.translate(b.x, b.y);
    c.scale(chew ? 1.13 : 1, sy);
    if (!sprite(i ? i + 3 : chew ? 3 : 2, -r, -r, r * 2, r * 2))
      circle(0, 0, r, b.color);
    c.restore();
    panel(b.x - 33, b.y - r - 28, 66, 22, "#173c40");
    text(i ? "AI " + i : T("你", "YOU"), b.x, b.y - r - 12, 11, "#fff5c9");
  });
  c.restore();
  panel(48, 102, 264, 29, "#244d46");
  const objective = campaignLevel
    ? T(`第 ${campaignLevel} 关 · 体积达到 ${requiredVolume}，排名第一`, `Level ${campaignLevel} · Reach ${requiredVolume} volume and rank #1`)
    : T("吞吃小物体 · 60 秒争第一", "EAT SMALL OBJECTS · RANK #1");
  text(objective, 180, 122, 11, "#edffe5");
  if (phase === "playing") {
    if (nearby && closest * zoom > 115) {
      c.save();
      c.translate(180, 350);
      c.rotate(Math.atan2(nearby.y - camY, nearby.x - camX));
      c.fillStyle = "#ffe299";
      c.strokeStyle = "#244d46";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(108, 0); c.lineTo(90, -9); c.lineTo(94, 0); c.lineTo(90, 9); c.closePath();
      c.fill(); c.stroke(); c.restore();
    }
    const goal = Math.max(requiredVolume, ...blobs.slice(1).map(b => b.v));
    rect(55, 130, 250, 4, "#142642");
    rect(55, 130, Math.min(1, blobs[0].v / goal) * 250, 4, "#8bea9b");
    // Only show food the player can currently eat. Map and city use the same axes.
    panel(10, 539, 88, 92, "#0f2435e8");
    const scale = 74 / 1200;
    for (const food of objects) if (edible(blobs[0], food)) {
      rect(16 + food.x * scale, 547 + food.y * scale, 2, 2, "#ffe299");
    }
    for (let i = blobs.length - 1; i >= 0; i--) {
      const b = blobs[i];
      circle(17 + b.x * scale, 548 + b.y * scale, i ? 3 : 5, b.color);
    }
  }
}
init();
requestAnimationFrame(frame);
const held = new Set();
const directions = { arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0], arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1] };
function keyboardAxis() {
  let x = 0, y = 0;
  for (const key of held) {
    x += directions[key][0];
    y += directions[key][1];
  }
  const length = Math.max(1, Math.hypot(x, y));
  return { x: x / length, y: y / length };
}
function resetInput() {
  held.clear();
  activePointer = null;
}
addEventListener("keydown", (e) => {
  if (phase === "paused" || e.altKey || e.ctrlKey || e.metaKey) return;
  const key = e.key.toLowerCase();
  if (key === "enter" || key === " ") {
    e.preventDefault();
    if (!e.repeat) {
      if (phase === "won" || phase === "lost") stationGame.restart();
      else if (phase === "ready") stationGame.start();
    }
    return;
  }
  if (!Object.hasOwn(directions, key) || phase !== "ready" && phase !== "playing") return;
  e.preventDefault();
  wake();
  start();
  held.add(key);
});
addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  if (!Object.hasOwn(directions, key)) return;
  held.delete(key);
});
window.addEventListener("blur", resetInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetInput();
});
window.stationGame = {
  recordValue: () => Math.round(blobs[0].v),
  phase: () => phase === "ready" && Object.values(art).some(im => !im.complete) ? "loading" : phase,
  setLocale,
  state: () => ({ phase, score, elapsed, assetsReady: Object.values(art).filter(im => im.complete && im.naturalWidth).length, ...snapshot() }),
  start() {
    if (phase === "ready") {
      wake();
      start();
    }
  },
  restart() {
    resetInput();
    restart();
    wake();
    start();
  },
  pause() {
    if (phase === "playing") {
      resetInput();
      phase = "paused";
      last = 0;
    }
  },
  resume() {
    if (phase === "paused") {
      last = 0;
      phase = "playing";
    }
  },
  setMuted(value) {
    muted = Boolean(value);
  }
};
