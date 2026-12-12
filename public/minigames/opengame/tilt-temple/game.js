// Adapted from OpenGame tilt-temple (Apache-2.0), revision 7d74b94e.
"use strict";
const canvas = document.querySelector("canvas"), ctx = canvas.getContext("2d");
const W = 450, H = 800;
let zh = (new URLSearchParams(location.search).get("lang") || navigator.language).toLowerCase().startsWith("zh");
const tr = (a, b) => zh ? a : b;
const controls = () => tr("方向键或 WASD 倾斜，松手减速。也可按住拖动。", "Tilt with arrows, WASD, or drag. Release to brake.");
function setLocale(locale) {
  zh = locale === "zh";
  document.documentElement.lang = zh ? "zh-CN" : "en";
  document.title = tr("倾斜神庙", "Tilt Temple");
  canvas.setAttribute("aria-label", document.title + " · " + controls());
}
setLocale(zh ? "zh" : "en");
let phase = "ready", score = 0, elapsed = 0, last = 0, muted = false, audio = null, shake = 0, particles = [], floats = [], pointer = null;
const rand = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function box(x, y, w, h, color, r = 12) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}
function circle(x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}
function text(s, x, y, size = 20, color = "#fff", align = "center") {
  fitText(s, x, y, size, color, align === "left" ? W - x - 18 : Math.min(414, 2 * Math.min(x - 8, W - x - 8)), align);
}
function line(x, y, a, b, color, width = 3) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(a, b);
  ctx.stroke();
}
let artTime = 0, impactRings = [];
function fitText(s, x, y, size, color, maxWidth, align = "center") {
  ctx.font = `700 ${size}px system-ui,sans-serif`;
  while (ctx.measureText(s).width > maxWidth && size > 10) {
    size -= 0.5;
    ctx.font = `700 ${size}px system-ui,sans-serif`;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.fillText(s, x, y);
}
function gradient(x, y, w, h, top, bottom, r = 12) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  box(x, y, w, h, g, r);
}
function confetti(x, y) {
  for (let i = 0; i < 60; i++) particles.push({ x, y, vx: rand(-210, 210), vy: rand(-290, -90), life: rand(0.7, 1.3), color: ["#ffcb57", "#ff708c", "#83e9da", "#fff6ce"][i % 4] });
}
function guide(x1, y1, x2, y2, label) {
  if (phase !== "ready" && !(phase === "playing" && elapsed < 3) || pointer !== null) return;
  const t = artTime % 2 / 2, eased = t * t * (3 - 2 * t), x = x1 + (x2 - x1) * eased, y = y1 + (y2 - y1) * eased;
  ctx.save();
  ctx.globalAlpha = 0.75;
  line(x1, y1, x2, y2, "#fff5c9", 3);
  circle(x1, y1, 8, "#fff5c9");
  ctx.globalAlpha = 1;
  ctx.translate(x, y);
  ctx.rotate(-0.25);
  ctx.shadowColor = "#201524";
  ctx.shadowBlur = 5;
  box(-8, -4, 27, 30, "#fff8e4", 9);
  box(-8, -26, 10, 33, "#fff8e4", 5);
  box(0, -9, 10, 22, "#fff8e4", 5);
  box(8, -5, 10, 20, "#fff8e4", 5);
  line(-7, 20, -19, 7, "#fff8e4", 11);
  ctx.restore();
  const by = 755;
  box(16, 729, 418, 53, "#17263b", 14);
  fitText(label, 225, by, 16, "#fff3c5", 390);
}
function tone(f = 440) {
  if (muted || !audio) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(f, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(f * 0.6, audio.currentTime + 0.13);
  g.gain.setValueAtTime(0.07, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(1e-3, audio.currentTime + 0.16);
  o.connect(g);
  g.connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + 0.17);
}
function unlock() {
  if (!audio) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (A) try {
      audio = new A();
    } catch {
    }
  }
  if (audio?.state === "suspended") audio.resume().catch(() => {
  });
}
function burst(x, y, color = "#ffdc78", label = "") {
  for (let i = 0; i < 28; i++) particles.push({ x, y, vx: rand(-170, 170), vy: rand(-230, 70), life: 0.8, color });
  impactRings.push({ x, y, life: 0.24 });
  if (label) floats.push({ x, y, s: label, life: 1 });
  shake = 8;
  tone(660);
}
function finish(won) {
  if (phase !== "playing") return;
  phase = won ? "won" : "lost";
  window.stationGame.publish();
  pointer = null;
  tone(won ? 880 : 160);
}
function start() {
  if (phase === "ready") {
    phase = "playing";
    window.stationGame.publish();
  }
}
function restart() {
  phase = "ready";
  score = 0;
  elapsed = 0;
  pointer = null;
  particles = [];
  floats = [];
  impactRings = [];
  artTime = 0;
  shake = 0;
  init();
}
function pill(label, x, y, w = 100) {
  box(x - w / 2, y - 17, w, 34, "#28354c", 12);
  text(label, x, y, 16);
}
function header(title, sub) {
  fitText(title, 22, 36, 24, "#fff", 350, "left");
  fitText(sub, 22, 70, 14, "#b6c6df", 406, "left");
  box(388, 15, 48, 43, "#28354c");
  text(muted ? "♪×" : "♪", 412, 37, 23);
}
function hint(s) {
  box(16, 729, 418, 53, "#28354c");
  fitText(s, 225, 755, 16, "#ffdf8a", 390);
}
function frame(ts) {
  const dt = !document.hidden && phase !== "paused" && last ? Math.min((ts - last) / 1e3, 0.04) : 0;
  last = ts;
  artTime += dt;
  if (phase === "playing") {
    elapsed += dt;
    update(dt);
  }
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (shake > 0) {
    ctx.translate(rand(-shake, shake), rand(-shake, shake));
    shake = Math.max(0, shake - dt * 30);
  }
  draw();
  for (const r of impactRings) {
    r.life -= dt;
    ctx.save();
    ctx.globalAlpha = Math.max(0, r.life / 0.24);
    circle(r.x, r.y, 12 + (1 - r.life / 0.24) * 32, "#fff8e4");
    ctx.restore();
  }
  impactRings = impactRings.filter((r) => r.life > 0);
  for (const p of particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 280 * dt;
    circle(p.x, p.y, Math.max(0, p.life) * 5, p.color);
  }
  particles = particles.filter((p) => p.life > 0);
  for (const p of floats) {
    p.life -= dt;
    p.y -= dt * 48;
    ctx.save();
    ctx.shadowColor = "#211b32";
    ctx.shadowBlur = 5;
    text(p.s, clamp(p.x, 90, 360), p.y, 26 + (1 - p.life) * 4, "#ffdf8a");
    ctx.restore();
  }
  floats = floats.filter((p) => p.life > 0);
  ctx.restore();
  if (!anchor && !held.size) guide(117, 191, 167, 224, tr("拖动引导钢球", "Drag to guide the ball"));
  if (phase === "paused") {
    box(105, 350, 240, 58, "#17263b");
    text(tr("已暂停", "Paused"), 225, 379, 24);
  }
  if (phase === "won" || phase === "lost") {
    box(25, 248, 400, 290, "#111c30", 24);
    text(phase === "won" ? tr("逃出神庙！", "Escaped!") : tr("时间到", "Time up"), 225, 299, 31, "#ffdf8a");
    text(result(), 225, 353, 19);
    text(tr(`用时 ${elapsed.toFixed(1)} 秒 · 掉落 ${deaths} 次`, `${elapsed.toFixed(1)}s · Falls ${deaths}`), 225, 397, 21);
    box(95, 447, 260, 62, "#ffd077", 18);
    text(tr("再来一局 ↻", "PLAY AGAIN ↻"), 225, 478, 24, "#322435");
  }
  requestAnimationFrame(frame);
}
function pos(e) {
  const b = canvas.getBoundingClientRect();
  return { x: (e.clientX - b.left) * W / b.width, y: (e.clientY - b.top) * H / b.height };
}
canvas.addEventListener("pointerdown", () => canvas.focus({ preventScroll: true }));
canvas.addEventListener("pointerdown", (e) => {
  e.preventDefault();
  if (phase === "paused" || pointer !== null || e.button !== 0) return;
  unlock();
  const p = pos(e);
  if (p.x >= 388 && p.y <= 64) {
    muted = !muted;
    return;
  }
  if (phase === "won" || phase === "lost") {
    if (p.x >= 95 && p.x <= 355 && p.y >= 447 && p.y <= 509) stationGame.restart();
    return;
  }
  pointer = e.pointerId;
  canvas.setPointerCapture?.(e.pointerId);
  start();
  down(p);
});
canvas.addEventListener("pointermove", (e) => {
  if (pointer === e.pointerId && phase === "playing") move(pos(e));
});
function release(e, cancel = false) {
  if (pointer !== e.pointerId) return;
  pointer = null;
  if (phase === "playing") {
    if (cancel) cancelInput();
    else {
      move(pos(e));
      up(true);
    }
  }
}
canvas.addEventListener("pointerup", (e) => release(e));
canvas.addEventListener("pointercancel", (e) => release(e, true));
window.addEventListener("blur", () => {
  pointer = null;
  cancelInput();
  last = 0;
});
document.addEventListener("visibilitychange", () => {
  pointer = null;
  cancelInput();
  last = 0;
});
let level = 0, ball, keyTaken = false, tilt = { x: 0, y: 0 }, anchor = null, deaths = 0, stars = [], levelStart = 0;
function templeLayout(number) {
  const random = campaignRandom(number, 0x74696c74);
  const rows = 2 + Math.floor((number - 1) / 10);
  const openings = [115, 170, 225, 280, 335];
  const width = 100 - Math.floor((number - 1) / 3);
  const walls = [], holes = [];
  let previous = -1;
  let key;
  const step = 410 / rows;
  for (let row = 0; row < rows; row++) {
    const choices = openings.filter((_, index) => Math.abs(index - previous) > (row ? 1 : 0));
    const gap = choices[Math.floor(random() * choices.length)];
    previous = openings.indexOf(gap);
    const y = Math.round(216 + row * step);
    const left = Math.round(gap - width / 2), right = Math.round(gap + width / 2);
    if (left > 72) walls.push([72, y, left - 72, 14]);
    if (right < 378) walls.push([right, y, 378 - right, 14]);
    if (row === Math.floor(rows / 2)) {
      // Leave a full turning lane to collect the key on the far side of the gate.
      key = [gap < 225 ? 340 : 110, Math.round(y + step * .55)];
    } else if (number > 4) {
      holes.push([gap < 225 ? 316 + Math.floor(random() * 26) : 102 + Math.floor(random() * 26), y + 23]);
    }
  }
  return { walls, holes, key, exit: [openings[Math.floor(random() * openings.length)], 657] };
}
const levels = campaignLevel ? [templeLayout(campaignLevel)] : [
  { walls: [[95, 245, 195, 20], [220, 405, 160, 20], [75, 555, 200, 20]], holes: [[330, 320], [130, 465]], key: [335, 520], exit: [335, 640] },
  { walls: [[70, 270, 210, 20], [175, 430, 205, 20], [70, 565, 200, 20]], holes: [[325, 250], [120, 365], [320, 535]], key: [110, 510], exit: [330, 650] },
  { walls: [[155, 230, 225, 20], [70, 350, 220, 20], [180, 480, 200, 20], [70, 590, 200, 20]], holes: [[210, 290], [335, 425], [120, 535]], key: [335, 560], exit: [335, 655] }
];
function load() {
  ball = { x: 110, y: 175, vx: 0, vy: 0 };
  keyTaken = false;
  tilt = { x: 0, y: 0 };
  levelStart = elapsed;
  anchor = null;
}
function init() {
  level = 0;
  deaths = 0;
  stars = [];
  load();
}
function down(p) {
  anchor = p;
}
function brake() {
  ball.vx *= .15;
  ball.vy *= .15;
}
function move(p) {
  if (anchor) {
    if (Math.hypot(p.x - anchor.x, p.y - anchor.y) > 10) anchor.moved = true;
    tilt.x = clamp((p.x - anchor.x) / 65, -1, 1);
    tilt.y = clamp((p.y - anchor.y) / 65, -1, 1);
  }
}
function up(tap = false) {
  if (tap && anchor && !anchor.moved) brake();
  anchor = null;
  tilt = { x: 0, y: 0 };
}
function cancelInput() {
  up();
}
function collide(rect) {
  const [x, y, w, h] = rect, r = 12, nx = clamp(ball.x, x, x + w), ny = clamp(ball.y, y, y + h), dx = ball.x - nx, dy = ball.y - ny, d = Math.hypot(dx, dy);
  if (d < r) {
    if (d > 0) {
      ball.x += dx / d * (r - d);
      ball.y += dy / d * (r - d);
      if (Math.abs(dx) > Math.abs(dy)) ball.vx *= -0.25;
      else ball.vy *= -0.25;
    } else {
      ball.y = y - r;
      ball.vy = 0;
    }
  }
}
function update(dt) {
  if (held.size) tilt = keyboardAxis();
  const l = levels[level];
  for (let i = 0; i < 3; i++) {
    const step = dt / 3;
    ball.vx = (ball.vx + tilt.x * 430 * step) * Math.exp(-2.7 * step);
    ball.vy = (ball.vy + tilt.y * 430 * step) * Math.exp(-2.7 * step);
    ball.x += ball.vx * step;
    ball.y += ball.vy * step;
    ball.x = clamp(ball.x, 82, 368);
    ball.y = clamp(ball.y, 152, 678);
    for (const r of l.walls) collide(r);
  }
  for (const [x, y] of l.holes) if (Math.hypot(ball.x - x, ball.y - y) < 19) {
    deaths++;
    held.clear();
    burst(x, y, "#a78aff", tr("掉入陷阱", "TRAP!"));
    const [safeX, safeY] = keyTaken ? l.key : [110, 175];
    ball = { x: safeX, y: safeY, vx: 0, vy: 0 };
    tilt = { x: 0, y: 0 };
    anchor = null;
    break;
  }
  if (!keyTaken && Math.hypot(ball.x - l.key[0], ball.y - l.key[1]) < 27) {
    keyTaken = true;
    score += 100;
    burst(ball.x, ball.y, "#ffe68b", tr("存档点 +100", "Checkpoint +100"));
  }
  if (keyTaken && Math.hypot(ball.x - l.exit[0], ball.y - l.exit[1]) < 26) {
    const t = elapsed - levelStart, s = t < 18 ? 3 : t < 26 ? 2 : 1;
    stars.push(s);
    score += s * 150;
    burst(ball.x, ball.y, "#8effdd", "★".repeat(s));
    if (level === levels.length - 1) finish(true);
    else {
      level++;
      load();
    }
  }
  if (elapsed >= 90) finish(false);
}
function draw() {
  gradient(0, 0, 450, 800, "#192b2a", "#080f19", 0);
  for (let i = 0; i < 12; i++) {
    const x = i % 2 ? 427 : 23, y = 155 + Math.floor(i / 2) * 95;
    gradient(x - 14, y, 28, 76, "#657363", "#293f3c", 3);
    line(x - 7, y + 9, x - 7, y + 64, "#9ca386", 2);
  }
  header(tr("倾斜神庙", "TILT TEMPLE"), tr("拖动倾斜 · 钥匙 → 出口", "Drag to tilt · key → portal"));
  pill(campaignLevel ? campaignLevel + ' / 50' : `${level + 1} / 3`, 76, 107);
  pill(`${Math.ceil(90 - elapsed)}s`, 225, 107);
  pill(`★ ${stars.reduce((a, b) => a + b, 0)}`, 365, 107);
  box(58, 143, 334, 565, "#080d10", 22);
  gradient(65, 132, 320, 560, "#a49d7c", "#4e6357", 18);
  box(72, 140, 306, 544, "#505d52", 12);
  for (let row = 0; row < 18; row++) for (let col = 0; col < 10; col++) {
    const x = 74 + col * 30, y = 142 + row * 30, v = (col * 17 + row * 31) % 7;
    gradient(x, y, 28, 28, ["#969b7d", "#a4a58a", "#89967c"][v % 3], "#6b7865", 2);
    line(x + 3, y + 3, x + 24, y + 3, "#b7b397", 1);
    if (v < 2) {
      line(x + 8, y + 8, x + 13, y + 13, "#5b695a", 1);
      line(x + 13, y + 13, x + 11, y + 23, "#5b695a", 1);
    }
  }
  const l = levels[level];
  for (const [x, y, w, h] of l.walls) {
    box(x, y + 8, w, h, "#253e35", 4);
    gradient(x, y, w, h, "#d5c5a0", "#8c9a7b", 4);
    for (let k = x + 22; k < x + w; k += 26) {
      line(k, y + 2, k, y + h - 2, "#606f58", 2);
      line(k + 2, y + 3, k + 21, y + 3, "#eee0b7", 1);
    }
  }
  for (const [x, y] of l.holes) {
    ctx.save();
    ctx.shadowColor = "#ff8b32";
    ctx.shadowBlur = 14 + 4 * Math.sin(artTime * 7);
    circle(x, y, 24, "#d68a40");
    circle(x, y, 20, "#332018");
    circle(x, y, 16, "#080d10");
    for (let i = 0; i < 5; i++) {
      const a = i * 1.256 + artTime * 0.6;
      circle(x + Math.cos(a) * 19, y + Math.sin(a) * 19, 2.5 + Math.sin(artTime * 8 + i), "#ffd276");
    }
    ctx.restore();
  }
  const [ex, ey] = l.exit;
  ctx.save();
  ctx.shadowColor = keyTaken ? "#7dffbf" : "#e0bc65";
  ctx.shadowBlur = keyTaken ? 24 : 8;
  gradient(ex - 24, ey - 32, 48, 62, "#d5b776", "#786a49", 12);
  box(ex - 17, ey - 25, 34, 53, "#122c2a", 9);
  if (keyTaken) {
    gradient(ex - 13, ey - 21, 26, 45, "#d4ffe6", "#32ad85", 8);
    text("↑", ex, ey, 29, "#fff8ce");
  } else text("×", ex, ey, 23, "#c9b78b");
  ctx.restore();
  if (!keyTaken) {
    const [kx, ky] = l.key;
    ctx.save();
    ctx.shadowColor = "#ffdc65";
    ctx.shadowBlur = 18 + 6 * Math.sin(artTime * 4);
    circle(kx - 3, ky - 5, 9, "#ffe294");
    circle(kx - 3, ky - 5, 4, "#6f633c");
    line(kx + 2, ky + 1, kx + 13, ky + 14, "#ffdb68", 6);
    line(kx + 8, ky + 9, kx + 14, ky + 4, "#ffdb68", 4);
    ctx.restore();
  }
  circle(ball.x + 4, ball.y + 6, 13, "#35483c");
  const g = ctx.createRadialGradient(ball.x - 5, ball.y - 6, 1, ball.x, ball.y, 14);
  g.addColorStop(0, "#fff");
  g.addColorStop(0.23, "#e4f4fa");
  g.addColorStop(0.48, "#748e9a");
  g.addColorStop(0.64, "#d1e0dc");
  g.addColorStop(1, "#263d4b");
  circle(ball.x, ball.y, 12, g);
  if (anchor) {
    circle(anchor.x, anchor.y, 29, "#77749c66");
    line(anchor.x, anchor.y, anchor.x + tilt.x * 28, anchor.y + tilt.y * 28, "#ffdf8a", 5);
  }
  const time = elapsed - levelStart;
  const objective = keyTaken ? tr("已拿钥匙 · 前往出口", "Checkpoint · Find the exit") : tr("先拿钥匙", "Find the key");
  const award = time < 18 ? "★★★" : time < 26 ? "★★" : "★";
  const windowLeft = time < 26 ? "  " + Math.ceil((time < 18 ? 18 : 26) - time) + "s" : "";
  hint(phase === "ready" ? controls() : objective + "    " + award + windowLeft + tr("  ·  轻点刹车", "  ·  Tap to brake"));
}
function result() {
  if (phase === "lost") return keyTaken ? tr("已拿钥匙，尚未到达出口", "Key found · Exit not reached") : tr("还没有拿到钥匙", "Key not found");
  return tr("通关星级 ", "STARS ") + stars.map((s) => "★".repeat(s)).join(" / ");
}
function details() {
  return { level: campaignLevel ?? level + 1, ball: { ...ball }, keyTaken, deaths, stars: [...stars], timeLeft: Math.max(0, 90 - elapsed) };
}
restart();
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
  pointer = null;
  cancelInput();
}
addEventListener("keydown", (e) => {
  if (phase === "paused" || e.altKey || e.ctrlKey || e.metaKey) return;
  const key = e.key.toLowerCase();
  if (key === "enter" || key === " ") {
    e.preventDefault();
    if (!e.repeat) {
      if (phase === "won" || phase === "lost") stationGame.restart();
      else if (phase === "ready") stationGame.start();
      else if (key === " ") brake();
    }
    return;
  }
  if (!Object.hasOwn(directions, key) || phase !== "ready" && phase !== "playing") return;
  e.preventDefault();
  unlock();
  start();
  held.add(key);
});
addEventListener("keyup", (e) => {
  const key = e.key.toLowerCase();
  if (!Object.hasOwn(directions, key)) return;
  held.delete(key);
  if (!anchor) tilt = keyboardAxis();
});
window.addEventListener("blur", resetInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) resetInput();
});
window.stationGame = {
  recordValue: () => Number(elapsed.toFixed(1)),
  phase: () => phase,
  setLocale,
  state: () => ({ phase, score, elapsed, ...details() }),
  start() {
    if (phase === "ready") {
      unlock();
      start();
    }
  },
  restart() {
    resetInput();
    restart();
    unlock();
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
