// Adapted from nexu-io/opengame at 7d74b94 (Apache-2.0).
'use strict'
const canvas = document.querySelector('canvas'),
  ctx = canvas.getContext('2d')
const W = 450,
  H = 800
let zh = (new URLSearchParams(location.search).get('lang') || navigator.language)
  .toLowerCase()
  .startsWith('zh')
const tr = (a, b) => (zh ? a : b)
function setLocale(locale) {
  zh = locale === 'zh'
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.title = canvas.ariaLabel = tr('合成小烘焙', 'Merge Bakery')
}
setLocale(zh ? 'zh' : 'en')
let phase = 'ready',
  score = 0,
  elapsed = 0,
  last = 0,
  muted = false,
  audio = null,
  shake = 0,
  particles = [],
  floats = [],
  pointer = null
const rand = (a, b) => a + Math.random() * (b - a),
  clamp = (v, a, b) => Math.max(a, Math.min(b, v))
function box(x, y, w, h, color, r = 12) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}
function circle(x, y, r, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}
function text(s, x, y, size = 20, color = '#fff', align = 'center') {
  fitText(
    s,
    x,
    y,
    size,
    color,
    align === 'left' ? W - x - 18 : Math.min(414, 2 * Math.min(x - 8, W - x - 8)),
    align,
  )
}
function line(x, y, a, b, color, width = 3) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(a, b)
  ctx.stroke()
}

// Authored canvas detail is independent game content, not generated image assets.
let artTime = 0,
  impactRings = []
function fitText(s, x, y, size, color, maxWidth, align = 'center') {
  ctx.font = `700 ${size}px system-ui,sans-serif`
  while (ctx.measureText(s).width > maxWidth && size > 10) {
    size -= 0.5
    ctx.font = `700 ${size}px system-ui,sans-serif`
  }
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(s, x, y)
}
function gradient(x, y, w, h, top, bottom, r = 12) {
  const g = ctx.createLinearGradient(x, y, x, y + h)
  g.addColorStop(0, top)
  g.addColorStop(1, bottom)
  box(x, y, w, h, g, r)
}

function guide(x1, y1, x2, y2, label) {
  if ((phase !== 'ready' && !(phase === 'playing' && elapsed < 3)) || pointer !== null) return
  const t = (artTime % 2) / 2,
    eased = t * t * (3 - 2 * t),
    x = x1 + (x2 - x1) * eased,
    y = y1 + (y2 - y1) * eased
  ctx.save()
  ctx.globalAlpha = 0.75
  line(x1, y1, x2, y2, '#fff5c9', 3)
  circle(x1, y1, 8, '#fff5c9')
  ctx.globalAlpha = 1
  // A vector hand silhouette stays consistent across emoji/font installations.
  ctx.translate(x, y)
  ctx.rotate(-0.25)
  ctx.shadowColor = '#201524'
  ctx.shadowBlur = 5
  box(-8, -4, 27, 30, '#fff8e4', 9)
  box(-8, -26, 10, 33, '#fff8e4', 5)
  box(0, -9, 10, 22, '#fff8e4', 5)
  box(8, -5, 10, 20, '#fff8e4', 5)
  line(-7, 20, -19, 7, '#fff8e4', 11)
  ctx.restore()
  const by = 755
  box(16, 729, 418, 53, '#17263b', 14)
  fitText(label, 225, by, 16, '#fff3c5', 390)
}

function tone(f = 440) {
  if (muted || !audio || audio.state !== 'running') return
  const o = audio.createOscillator(),
    g = audio.createGain()
  o.type = 'triangle'
  o.frequency.setValueAtTime(f, audio.currentTime)
  o.frequency.exponentialRampToValueAtTime(f * 0.6, audio.currentTime + 0.13)
  g.gain.setValueAtTime(0.07, audio.currentTime)
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.16)
  o.connect(g)
  g.connect(audio.destination)
  o.start()
  o.stop(audio.currentTime + 0.17)
}
function unlock() {
  if (!audio) {
    const A = window.AudioContext || window.webkitAudioContext
    if (A)
      try {
        audio = new A()
      } catch {}
  }
  if (audio?.state === 'suspended') audio.resume().catch(() => {})
}
function burst(x, y, color = '#ffdc78', label = '') {
  for (let i = 0; i < 28; i++)
    particles.push({ x, y, vx: rand(-170, 170), vy: rand(-230, 70), life: 0.8, color })
  impactRings.push({ x, y, life: 0.24 })
  if (label) floats.push({ x, y, s: label, life: 1 })
  shake = 8
  tone(660)
}
function finish(won) {
  if (phase !== 'playing') return
  phase = won ? 'won' : 'lost'
  window.stationGame.publish()
  pointer = null
  tone(won ? 880 : 160)
}
function start() {
  if (phase === 'ready') {
    phase = 'playing'
    window.stationGame.publish()
    last = 0
    canvas.focus({ preventScroll: true })
  }
}
function pause() {
  if (phase === 'playing') {
    phase = 'paused'
    pointer = null
    cancelInput()
    last = 0
  }
}
function resume() {
  if (phase === 'paused') {
    phase = 'playing'
    last = 0
    canvas.focus({ preventScroll: true })
  }
}
function restart() {
  phase = 'ready'
  score = 0
  elapsed = 0
  pointer = null
  particles = []
  floats = []
  impactRings = []
  artTime = 0
  shake = 0
  init()
}
function pill(label, x, y, w = 100) {
  box(x - w / 2, y - 17, w, 34, '#28354c', 12)
  text(label, x, y, 16)
}
function header(title, sub) {
  fitText(title, 22, 36, 24, '#fff', 350, 'left')
  fitText(sub, 22, 70, 14, '#b6c6df', 406, 'left')
}
function hint(s) {
  box(16, 729, 418, 53, '#28354c')
  fitText(s, 225, 755, 16, '#ffdf8a', 390)
}
function frame(ts) {
  const dt = last ? Math.min((ts - last) / 1000, 0.04) : 0
  last = ts
  artTime += dt
  if (phase === 'playing') {
    elapsed += dt
    update(dt)
  }
  ctx.clearRect(0, 0, W, H)
  ctx.save()
  if (shake > 0) {
    ctx.translate(rand(-shake, shake), rand(-shake, shake))
    shake = Math.max(0, shake - dt * 30)
  }
  draw()
  for (const r of impactRings) {
    r.life -= dt
    ctx.save()
    ctx.globalAlpha = Math.max(0, r.life / 0.24)
    circle(r.x, r.y, 12 + (1 - r.life / 0.24) * 32, '#fff8e4')
    ctx.restore()
  }
  impactRings = impactRings.filter((r) => r.life > 0)
  for (const p of particles) {
    p.life -= dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    p.vy += 280 * dt
    circle(p.x, p.y, Math.max(0, p.life) * 5, p.color)
  }
  particles = particles.filter((p) => p.life > 0)
  for (const p of floats) {
    p.life -= dt
    p.y -= dt * 48
    ctx.save()
    ctx.shadowColor = '#211b32'
    ctx.shadowBlur = 5
    text(p.s, clamp(p.x, 90, 360), p.y, 26 + (1 - p.life) * 4, '#ffdf8a')
    ctx.restore()
  }
  floats = floats.filter((p) => p.life > 0)
  ctx.restore()
  if (!drag && picked < 0 && board[0] === 0 && board[1] === 0 && !served) guide(80, 410, 177, 410, tr('点两块相同点心合成', 'Tap two matching pastries'))
  if (phase === 'won' || phase === 'lost') {
    box(25, 248, 400, 290, '#111c30', 24)
    text(
      phase === 'won' ? tr('营业额达标！', 'Sales goal met!') : tr('打烊了', 'Closing time'),
      225,
      299,
      31,
      '#ffdf8a',
    )
    text(result(), 225, 353, 19)
    text(phase === 'won' ? tr(`用时 ${elapsed.toFixed(1)} 秒`, `Served in ${elapsed.toFixed(1)}s`)
      : tr(`还差 ${bakeTarget - coins} 金币`, `Short by $${bakeTarget - coins}`), 225, 397, 21)
    box(95, 447, 260, 62, '#ffd077', 18)
    text(tr('再来一局 ↻', 'PLAY AGAIN ↻'), 225, 478, 24, '#322435')
  }
  if (phase === 'paused') {
    box(105, 350, 240, 58, '#17263b')
    text(tr('已暂停', 'Paused'), 225, 379, 24)
  }
  requestAnimationFrame(frame)
}
function pos(e) {
  const b = canvas.getBoundingClientRect()
  return { x: ((e.clientX - b.left) * W) / b.width, y: ((e.clientY - b.top) * H) / b.height }
}
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault()
  if (pointer !== null) return
  unlock()
  const p = pos(e)
  if (phase === 'paused') return
  if (phase === 'won' || phase === 'lost') {
    if (p.x >= 95 && p.x <= 355 && p.y >= 447 && p.y <= 509) {
      restart()
      start()
    }
    return
  }
  pointer = e.pointerId
  canvas.setPointerCapture?.(e.pointerId)
  start()
  keyboardCell = null
  down(p)
})
canvas.addEventListener('pointermove', (e) => {
  if (pointer === e.pointerId && phase === 'playing') move(pos(e))
})
function release(e, cancel = false) {
  if (pointer !== e.pointerId) return
  pointer = null
  if (phase === 'playing') {
    if (cancel) cancelInput()
    else up(pos(e))
  }
}
canvas.addEventListener('pointerup', (e) => release(e))
canvas.addEventListener('pointercancel', (e) => release(e, true))
window.addEventListener('blur', () => {
  pointer = null
  cancelInput()
  last = 0
})
canvas.addEventListener('lostpointercapture', (e) => release(e, true))
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
const omPhase = () => (phase === 'won' ? 'win' : phase === 'lost' ? 'loss' : phase)
const omState = () => {
  const d = details()
  return {
    phase: omPhase(),
    running: phase === 'playing',
    tick: Math.round(elapsed * 60),
    score,
    elapsed,
    selfId: 'player-1',
    players: { 'player-1': { connected: true, x: 225, z: 400 } },
    ...d,
  }
}
window.__omGame = { getState: omState }
window.stationGame = {
  recordValue: () => Number(elapsed.toFixed(1)),
  phase: () => phase,
  start,
  pause,
  resume,
  restart() {
    restart()
    start()
  },
  setLocale,
  setMuted(value) {
    muted = Boolean(value)
  },
}

let board,
  customers,
  coins = 0,
  drag = null,
  picked = -1,
  ovenCooldown = 0,
  served = 0,
  keyboardCell = null
const bakeTarget = campaignLevel ? 35 + 5 * campaignLevel : 250
const bakeSeconds = campaignLevel ? 60 + Math.floor(campaignLevel / 5) * 3 : 90
const patience = campaignLevel ? 34 - Math.floor(campaignLevel / 4) : 28
let nextOrder = Math.random
const goods = ['●', '◒', '▰', '✿', '♛'],
  names = () =>
    zh ? ['面团', '小餐包', '可颂', '奶油蛋糕', '皇冠蛋糕'] : ['Dough', 'Bun', 'Croissant', 'Cake', 'Crown']
const colors = ['#fce3ad', '#edac64', '#d97b47', '#ed8d9a', '#c4a2ee']
const prices = [0, 15, 35, 75, 150]
const cellPos = (i) => ({ x: 80 + (i % 4) * 97, y: 410 + Math.floor(i / 4) * 91 })
function cellAt(p) {
  for (let i = 0; i < 12; i++) {
    const c = cellPos(i)
    if (Math.abs(c.x - p.x) < 43 && Math.abs(c.y - p.y) < 43) return i
  }
  return -1
}
function order() {
  const menu = campaignLevel ? Math.min(4, 2 + Math.floor(campaignLevel / 14)) : 4
  return { want: 1 + Math.floor(nextOrder() * menu), wait: patience }
}
function init() {
  keyboardCell = null
  picked = -1
  nextOrder = campaignLevel ? campaignRandom(campaignLevel, 0x62616b65) : Math.random
  board = Array(12).fill(-1)
  board[0] = 0
  board[1] = 0
  board[2] = 1
  if (campaignLevel) {
    // Complimentary ingredients and the opening orders describe this day's menu.
    const slots = Array.from({ length: 9 }, (_, i) => i + 3)
    const ingredients = 1 + (campaignLevel - 1) % 4
    for (let item = 0; item < ingredients; item++) {
      const slot = slots.splice(Math.floor(nextOrder() * slots.length), 1)[0]
      board[slot] = Math.floor(nextOrder() * (campaignLevel > 16 ? 3 : 2))
    }
  }
  customers = [order(), order(), order()]
  customers[0].want = 1
  coins = 0
  served = 0
  drag = null
  ovenCooldown = 0
}
function down(p) {
  if (p.y > 170 && p.y < 325) {
    const order = customers[Math.floor((p.x - 24) / 134)]
    if (!order) return
    const i = board[picked] === order.want ? picked : board.indexOf(order.want)
    if (i < 0) {
      burst(225, 340, '#ffe08a', '2 × ' + names()[order.want - 1] + ' → ' + names()[order.want])
    } else {
      picked = -1
      drag = { i, ...p }
      up(p)
    }
    return
  }
  if (p.y > 650 && p.y < 721) {
    if (p.x < 65 || p.x > 385 || ovenCooldown > 0) return
    const empty = board.indexOf(-1)
    if (empty >= 0) {
      board[empty] = 0
      ovenCooldown = 0.18
      tone(290)
      burst(cellPos(empty).x, cellPos(empty).y, '#fce3ad')
    } else burst(225, 675, '#ed8d9a', tr('合成腾出位置', 'MERGE TO MAKE ROOM'))
    return
  }
  const i = cellAt(p)
  if (i >= 0 && board[i] >= 0) drag = { i, x: p.x, y: p.y }
  else if (i >= 0 && picked >= 0) {
    drag = { i: picked, ...p }
    picked = -1
  } else picked = -1
}
function move(p) {
  if (drag) {
    drag.x = p.x
    drag.y = p.y
  }
}
function up(p) {
  if (!drag) return
  let i = drag.i
  const j = cellAt(p)
  if (j === i && keyboardCell === null) {
    if (picked < 0 || picked === i || board[i] !== board[picked] || board[i] === 4) {
      picked = picked === i ? -1 : i
      drag = null
      return
    }
    i = picked
  }
  const v = board[i]
  picked = -1
  drag = null
  if (p.x >= 65 && p.x <= 385 && p.y > 650 && p.y < 721 && v > 0) {
    board[i] = 0
    burst(225, 660, colors[0], tr('回炉成面团', 'Back to dough'))
    return
  }
  if (p.y > 170 && p.y < 325) {
    const c = Math.floor((p.x - 24) / 134)
    if (c >= 0 && c < 3) {
      if (customers[c].want === v) {
        const earned = prices[v]
        board[i] = -1
        coins += earned
        score = coins
        served++
        customers[c] = order()
        burst(90 + c * 134, 250, '#ffe08a', `+$${earned}`)
        if (coins >= bakeTarget) finish(true)
      } else burst(90 + c * 134, 250, '#ed8d9a', tr('订单不符', 'WRONG ORDER'))
    }
    return
  }
  if (j < 0 || j === i) return
  if (board[j] === v && v < 4) {
    board[j] = v + 1
    board[i] = -1
    const c = cellPos(j)
    burst(c.x, c.y, colors[v + 1], names()[v + 1])
  } else if (board[j] === -1) {
    board[j] = v
    board[i] = -1
    tone(350)
  }
}
function cancelInput() {
  drag = null
  picked = -1
}
canvas.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase()
  if (
    !['arrowleft', 'arrowright', 'arrowup', 'arrowdown', 'enter', ' ', 'b', 'r', '1', '2', '3'].includes(key) ||
    event.ctrlKey ||
    event.altKey ||
    event.metaKey
  )
    return
  event.preventDefault()
  if (phase === 'lost' || phase === 'won') {
    if (!event.repeat && (key === ' ' || key === 'enter')) {
      restart()
      start()
    }
    return
  }
  if (phase === 'paused' || pointer !== null) return
  start()
  unlock()
  picked = -1
  if (keyboardCell === null) keyboardCell = 0
  const col = keyboardCell % 4,
    row = Math.floor(keyboardCell / 4)
  if (key.startsWith('arrow')) {
    const dx = Number(key === 'arrowright') - Number(key === 'arrowleft'),
      dy = Number(key === 'arrowdown') - Number(key === 'arrowup')
    keyboardCell = clamp(row + dy, 0, 2) * 4 + clamp(col + dx, 0, 3)
    move(cellPos(keyboardCell))
    return
  }
  if (event.repeat) return
  if (key === 'b') {
    down({ x: 225, y: 680 })
    return
  }
  const cell = cellPos(keyboardCell)
  if (key === 'r') {
    if (!drag) down(cell)
    up({ x: 225, y: 680 })
    return
  }
  if (key === 'enter' || key === ' ') {
    if (drag) up(cell)
    else down(cell)
    return
  }
  const orderPoint = { x: 90 + (Number(key) - 1) * 134, y: 250 }
  if (drag) up(orderPoint)
  else down(orderPoint)
})
function update(dt) {
  ovenCooldown = Math.max(0, ovenCooldown - dt)
  customers.forEach((c, i) => {
    c.wait -= dt
    if (c.wait <= 0) {
      customers[i] = order()
      tone(170)
    }
  })
  if (elapsed >= bakeSeconds) finish(coins >= bakeTarget)
}
function pastry(v, x, y, size = 30) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 30, size / 30)
  ctx.shadowColor = '#623323'
  ctx.shadowBlur = 5
  ctx.shadowOffsetY = 4
  if (v === 0) {
    gradient(-27, -21, 54, 43, '#fff1cb', '#dba46d', 20)
    circle(-10, -11, 5, '#fff8df')
    for (let i = 0; i < 7; i++) circle(-15 + i * 5, 9 + Math.sin(i) * 3, 1, '#b98454')
  }
  if (v === 1) {
    gradient(-29, -23, 58, 47, '#f8cd78', '#b95c26', 19)
    for (let i = 0; i < 3; i++) line(-16 + i * 12, -10, -7 + i * 12, 2, '#ffe5a1', 4)
  }
  if (v === 2) {
    for (let i = 0; i < 7; i++) {
      const t = (i - 3) / 3
      ctx.save()
      ctx.translate(t * 25, Math.abs(t) * 15 - 5)
      ctx.rotate(t * 0.65)
      gradient(-9, -17, 18, 32 - Math.abs(t) * 12, '#ffd88b', '#b85b24', 7)
      line(-5, -10, 4, -10, '#ffe5a7', 2)
      ctx.restore()
    }
  }
  if (v >= 3) {
    gradient(-27, -5, 54, 28, '#b4673d', '#6e392b', 5)
    box(-27, 2, 54, 6, '#fbe4bd', 1)
    gradient(-29, -16, 58, 22, '#fff8ea', '#f3b5b8', 8)
    for (let i = 0; i < 5; i++) circle(-22 + i * 11, -8, 6, '#fff2de')
    for (let i = 0; i < 3; i++) {
      circle(-17 + i * 17, -21, 5, '#d94d55')
      circle(-18 + i * 17, -23, 2, '#ffb0a4')
    }
    if (v === 4) {
      gradient(-18, -34, 36, 17, '#ffe99c', '#d7a038', 3)
      for (let i = 0; i < 3; i++) circle(-15 + i * 15, -35, 5, '#ffe9a6')
      circle(0, -29, 3, '#e66578')
    }
  }
  ctx.restore()
}

function draw() {
  gradient(0, 0, 450, 800, '#9b5945', '#4c2a29', 0)
  for (let i = 0; i < 9; i++) {
    box(i * 56, 135, 28, 198, i % 2 ? '#eab69a' : '#f6d8b5', 0)
  }
  gradient(18, 340, 414, 306, '#c68b55', '#88512e', 12)
  for (let y = 368; y < 647; y += 28) {
    line(24, y, 426, y, '#a66a3d', 2)
    for (let x = 37; x < 420; x += 71) line(x, y + 8, x + 35, y + 11, '#d6a16d', 1)
  }
  header(tr('合成小烘焙', 'MERGE BAKERY'), campaignLevel
    ? tr(`第 ${campaignLevel} 关 · 完成订单，赚取 ${bakeTarget} 金币`, `Level ${campaignLevel} · Earn ${bakeTarget} coins by filling orders`)
    : tr('烤面团 → 合成 → 拖给顾客', 'Bake → merge → serve customers'))
  pill(`$${coins} / ${bakeTarget}`, 100, 110, 160)
  pill(`${Math.ceil(bakeSeconds - elapsed)}s`, 340, 110)
  box(14, 153, 422, 180, '#ffe3ce', 18)
  for (let i = 0; i < 3; i++) {
    const x = 90 + i * 134,
      c = customers[i]
    const ready = drag ? board[drag.i] === c.want : board.includes(c.want)
    if (ready) box(x - 55, 161, 110, 81, '#339461')
    box(x - 51, 165, 102, 73, ready ? '#dcffde' : '#fff8eb')
    pastry(c.want, x, 194, 23)
    fitText(names()[c.want] + ' $' + prices[c.want], x, 226, 13, '#553c45', 96)
    if (ready) text('✓', x + 36, 179, 15, '#166245')
    circle(x, 273, 23, ['#b9b9dc', '#b3cfae', '#eab7bc'][i])
    circle(x - 7, 272, 2, '#553c55')
    circle(x + 7, 272, 2, '#553c55')
    text(c.wait < 9 ? '⌢' : '⌣', x, 284, 18, '#553c55')
    circle(x - 13, 280, 4, '#e9938d')
    circle(x + 13, 280, 4, '#e9938d')
    box(x - 22, 250, 44, 9, ['#604734', '#8b573d', '#674a4d'][i], 5)
    box(x - 43, 310, 86, 7, '#d8b6aa', 3)
    box(x - 43, 310, 86 * clamp(c.wait / patience, 0, 1), 7, '#c57d86', 3)
  }
  text(customers.some(c => board.includes(c.want)) ? tr('点击绿色订单即可交付', 'Tap a green order to serve')
    : tr('点击订单查看配方', 'Tap an order for its recipe'), 225, 350, 16, '#fff5df')
  for (let i = 0; i < 12; i++) {
    const p = cellPos(i)
    box(p.x - 43, p.y - 37, 86, 78, '#76472f', 12)
    const source = drag?.i ?? picked
    const match = source >= 0 && i !== source && board[i] === board[source] && board[i] < 4
    if (!drag && i === picked) box(p.x - 44, p.y - 39, 88, 80, '#ffef90', 11)
    gradient(p.x - 40, p.y - 35, 80, 72, match ? '#dcffde' : '#e0b886', match ? '#6dc48e' : '#c68f5d', 10)
    if (board[i] >= 0 && drag?.i !== i) pastry(board[i], p.x, p.y, 29)
  }
  if (keyboardCell !== null) {
    const p = cellPos(keyboardCell)
    ctx.strokeStyle = '#fff1a3'
    ctx.lineWidth = 4
    ctx.strokeRect(p.x - 42, p.y - 37, 84, 75)
  }
  box(65, 653, 320, 65, '#db9469', 18)
  box(82, 664, 55, 40, '#593f51', 8)
  text('♨', 109, 683, 30, '#ffd37d')
  text(drag && board[drag.i] > 0 ? tr('松手回炉成面团', 'Return to dough') :
    tr('点击烤炉 · 出面团', 'TAP OVEN · BAKE'), 260, 681, 18, '#412c40')
  if (drag) pastry(board[drag.i], drag.x, drag.y, 33)
  hint(
    phase === 'ready'
      ? tr('☝ 点烤炉，拖两个面团合成餐包', '☝ Tap oven, drag two doughs to merge')
      : tr(
          '点心拖回烤炉可变回面团 · 键盘按 R',
          'Drag a pastry to the oven or press R to recycle',
        ),
  )
}
function result() {
  return tr('营业额 $', 'REVENUE $') + coins + tr(' · 完成订单 ', ' · ORDERS ') + served
}
function details() {
  return {
    board: [...board], picked,
    customers: customers.map((c) => ({ ...c })),
    coins,
    target: bakeTarget,
    served,
    timeLeft: Math.max(0, bakeSeconds - elapsed),
  }
}

restart()
requestAnimationFrame(frame)
