// Adapted from nexu-io/opengame at 7d74b94 (Apache-2.0).
;(() => {
  // The café voucher is a virtual reward within this delivery game.
  const SHOP = {
    name: 'Corner Roast',
    zhName: '街角烘焙',
    prize: 'Virtual flat white',
    zhPrize: '虚拟馥芮白一杯',
    code: 'ROOF-' + Math.random().toString(36).slice(2, 6).toUpperCase(),
  }
  const deliveries = campaignLevel ? 2 + Math.floor((campaignLevel - 1) / 10) : 5
  const flightSeconds = campaignLevel ? 30 + deliveries * 10 : 60
  let zh = /^zh/i.test(new URLSearchParams(location.search).get('lang') || navigator.language || '')
  function labels() {
    return zh
      ? {
          eye: campaignLevel ? `第 ${campaignLevel} 关 · 屋顶送豆` : SHOP.zhName + ' · 屋顶送豆',
          title: '屋顶咖啡',
          desc: `驾驶小无人机飞过街区，收齐 ${deliveries} 颗咖啡豆，降落在 ${SHOP.zhName} 的屋顶，赢取一张游戏内咖啡券。楼越高越要飞高，别撞墙。`,
          start: '起飞',
          hint: '方向键 / WASD 飞行，E 或空格上升，Q 或 Shift 下降。手机用摇杆和 ▲ ▼。',
          pause: '暂停',
          resume: '继续',
          restart: '重开',
          crash: '撞楼了',
          lowTitle: '坠机',
          lowText: '飞得太低撞到了楼。注意右侧高度条和楼的影子。',
          winEye: '降落成功',
          winTitle: '咖啡到手',
          winText: (s) => `用时 ${s} 秒，收齐 ${deliveries} 颗豆。获得了本局的虚拟咖啡券。`,
          again: '再飞一次',
          need: (n) => `还差 ${n} 颗豆`,
          land: '在屋顶上慢慢降落',
          got: '+1 豆',
          alt: '高度',
          timeout: '时间到',
          timeText: `${flightSeconds} 秒没飞完。豆子会在屋顶边缘闪光，先规划路线。`,
        }
      : {
          eye: campaignLevel ? `Level ${campaignLevel} · Rooftop delivery` : SHOP.name + ' · rooftop delivery',
          title: 'Rooftop Roast',
          desc: `Fly a tiny drone across the block, collect ${deliveries} coffee beans and land on ${SHOP.name}'s roof to collect an in-game coffee voucher. Taller buildings need more altitude — don't clip a wall.`,
          start: 'Take off',
          hint: 'Arrows / WASD fly. E or Space climbs, Q or Shift descends. On touch screens use the stick and ▲ ▼.',
          pause: 'Paused',
          resume: 'Resume',
          restart: 'Restart',
          crash: 'Crashed',
          lowTitle: 'Crash landing',
          lowText: 'You flew into a building. Watch the altitude bar and the building shadows.',
          winEye: 'Touchdown',
          winTitle: 'Coffee earned',
          winText: (s) => `${s}s, all ${deliveries} beans. You earned an in-game coffee voucher.`,
          again: 'Fly again',
          need: (n) => `${n} beans to go`,
          land: 'Ease down onto the roof',
          got: '+1 bean',
          alt: 'ALT',
          timeout: "Time's up",
          timeText: `${flightSeconds} seconds passed. Beans glow on rooftops — plan a route first.`,
        }
  }
  let L = labels()
  function setLocale(locale) {
    zh = locale === 'zh'
    L = labels()
    document.documentElement.lang = zh ? 'zh-CN' : 'en'
    document.title = L.title
    eye.textContent = L.eye
    title.textContent = L.title
    desc.textContent = L.desc
    start.textContent = L.start
    hint.textContent = L.hint
    pTitle.textContent = L.pause
    resume.textContent = L.resume
    restart.textContent = L.restart
    again.textContent = L.again
    pauseBtn.textContent = L.pause
    shopChip.textContent = '☕ ' + (zh ? SHOP.zhName : SHOP.name)
    c.setAttribute('aria-label', L.title)
    up.setAttribute('aria-label', zh ? '上升' : 'Climb')
    down.setAttribute('aria-label', zh ? '下降' : 'Descend')
    stick.setAttribute('aria-label', zh ? '方向摇杆' : 'Flight stick')
    renderBeans()
    if (state === 'play' || state === 'paused') updateApproach(under(drone.x, drone.y))
    if (state === 'end') describeResult(resultKind)
  }
  const c = document.getElementById('c'),
    x = c.getContext('2d')
  let W, H, D
  function size() {
    D = Math.min(devicePixelRatio || 1, 2)
    W = innerWidth
    H = innerHeight
    c.width = W * D
    c.height = H * D
  }
  addEventListener('resize', size)
  size()
  // ---- city ----
  const G = campaignLevel ? 7 + Math.floor((campaignLevel - 1) / 8) : 12,
    CELL = 120,
    ROAD = 44
  let seed = 11
  const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  let muted = false,
    resultKind = null,
    played = 0,
    blds = [],
    beans = [],
    cafe,
    drone,
    cam,
    state = 'intro',
    t = 0,
    last = 0,
    got,
    startT,
    keys = {},
    vz = 0,
    ac,
    fx = []
  const pal = ['#e8d5bf', '#d9c2a8', '#cfd8d6', '#e2c9b0', '#c9bfb3', '#ecdcc7', '#bfcfc9']
  function build() {
    seed = campaignLevel ? 11 + campaignLevel * 104729 : 11 + Math.floor(Math.random() * 999)
    blds = []
    for (let i = 0; i < G; i++)
      for (let j = 0; j < G; j++) {
        const bx = i * CELL + ROAD / 2,
          by = j * CELL + ROAD / 2,
          s = CELL - ROAD
        const split = r() < 0.45
        const parts = split
          ? [
              [0, 0, s / 2 - 3, s],
              [s / 2 + 3, 0, s / 2 - 3, s],
            ]
          : [[0, 0, s, s]]
        parts.forEach(([ox, oy, w, h]) => {
          const d = Math.hypot(i - G / 2, j - G / 2)
          const hh = 14 + r() * 34 + (d < 3.5 ? r() * 40 : 0)
          blds.push({ x: bx + ox, y: by + oy, w, h, z: hh, c: pal[Math.floor(r() * pal.length)], win: r() })
        })
      }
    blds.sort((a, b) => a.y + a.h - (b.y + b.h))
    const pickB = () => blds[Math.floor(r() * blds.length)]
    cafe = pickB()
    while (Math.hypot(cafe.x - (G * CELL) / 2, cafe.y - (G * CELL) / 2) < 300) cafe = pickB()
    cafe.cafe = true
    cafe.z = Math.max(22, Math.min(cafe.z, 36))
    beans = []
    while (beans.length < deliveries) {
      const b = pickB()
      if (b.cafe || beans.some((o) => o.b === b)) continue
      beans.push({ b, x: b.x + b.w / 2, y: b.y + b.h / 2, z: b.z + 14, got: false })
    }
  }
  function reset() {
    clearInput()
    vz = 0
    resultKind = null
    build()
    drone = { x: (G * CELL) / 2, y: (G * CELL) / 2, z: 110, vx: 0, vy: 0, tilt: 0 }
    cam = { x: drone.x, y: drone.y }
    got = 0
    startT = t
    played = 0
    altMark.style.bottom = (drone.z / 140) * 100 + '%'
    approach.hidden = targetZone.hidden = true
    timer.textContent = flightSeconds.toFixed(1) + 's'
    fx = []
    renderBeans()
  }
  function renderBeans() {
    beans_.setAttribute('aria-label', zh ? '咖啡豆 ' + got + ' / ' + deliveries : 'Coffee beans ' + got + ' / ' + deliveries)
    beans_.innerHTML = ''
    for (let i = 0; i < deliveries; i++) {
      const s = document.createElement('span')
      s.className = 'bean' + (i < got ? ' on' : '')
      beans_.appendChild(s)
    }
  }
  const beans_ = document.getElementById('beans')
  function beep(f, d, v = 0.06, type = 'sine') {
    if (muted) return
    try {
      ac = ac || new AudioContext()
      const o = ac.createOscillator(),
        g = ac.createGain()
      o.type = type
      o.frequency.value = f
      g.gain.setValueAtTime(v, ac.currentTime)
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + d)
      o.connect(g).connect(ac.destination)
      o.start()
      o.stop(ac.currentTime + d)
    } catch (e) {}
  }
  function toast(s) {
    toast_.textContent = s
    toast_.classList.add('show')
    clearTimeout(toast.t)
    toast.t = setTimeout(() => toast_.classList.remove('show'), 700)
  }
  const toast_ = document.getElementById('toast')
  const approach = document.getElementById('approach')
  const targetZone = document.getElementById('targetZone')
  function updateApproach(building) {
    const warning = coastPath().danger
    if (warning) {
      approach.hidden = false
      targetZone.hidden = true
      approach.textContent = zh ? '前方屋顶过高，立即爬升' : 'High roof ahead · Climb now'
      return
    }
    const landing = building?.cafe && got === deliveries
    const bean = building && beans.find(item => !item.got && item.b === building)
    approach.hidden = targetZone.hidden = !landing && !bean
    if (approach.hidden) return
    const low = building.z + 4, high = landing ? low + 5 : bean.z + 22
    targetZone.style.bottom = (low / 140) * 100 + '%'
    targetZone.style.height = ((high - low) / 140) * 100 + '%'
    const drift = Math.hypot(drone.vx, drone.vy)
    const message = drift >= 90 || vz <= -60 ? (zh ? '松开减速' : 'Release to slow down')
      : bean && Math.hypot(bean.x - drone.x, bean.y - drone.y) >= 26 ? (zh ? '让影子对准咖啡豆' : 'Line up your shadow with the bean')
      : landing ? (zh ? '轻点下降，缓慢着陆' : 'Tap down to land gently')
      : (zh ? '下降到绿色高度' : 'Descend into the green band')
    if (approach.textContent !== message) approach.textContent = message
  }
  function under(px, py) {
    let top = null
    for (const b of blds) if (px > b.x && px < b.x + b.w && py > b.y && py < b.y + b.h) top = b
    return top
  }
  // Project the decaying velocity after the controls are released, including vertical drift.
  function coastPath() {
    let px = drone.x, py = drone.y, pz = drone.z
    let vx = drone.vx, vy = drone.vy, vertical = vz
    for (let step = 0; step < 60; step++) {
      vx *= .95
      vy *= .95
      vertical *= 1 - 4 / 60
      px = Math.min(G * CELL, Math.max(0, px + vx / 60))
      py = Math.min(G * CELL, Math.max(0, py + vy / 60))
      pz += vertical / 60
      if (step % 4 === 0) {
        const roof = under(px, py)
        if (roof && roof.z > pz + 6) return { px, py, danger: true }
      }
    }
    return { px, py, danger: false }
  }
  let stickV = { x: 0, y: 0 },
    vbtn = 0
  function step(dt) {
    played += dt
    const ax = (keys.arrowright || keys.d ? 1 : 0) - (keys.arrowleft || keys.a ? 1 : 0) + stickV.x,
      ay = (keys.arrowdown || keys.s ? 1 : 0) - (keys.arrowup || keys.w ? 1 : 0) + stickV.y
    const az = (keys.e || keys[' '] ? 1 : 0) - (keys.q || keys.shift ? 1 : 0) + vbtn
    drone.vx += (ax * 260 - drone.vx) * Math.min(1, dt * 3)
    drone.vy += (ay * 260 - drone.vy) * Math.min(1, dt * 3)
    vz += (az * 70 - vz) * Math.min(1, dt * 4)
    drone.x = Math.max(0, Math.min(G * CELL, drone.x + drone.vx * dt))
    drone.y = Math.max(0, Math.min(G * CELL, drone.y + drone.vy * dt))
    drone.z = Math.max(0, Math.min(140, drone.z + vz * dt))
    drone.tilt = (drone.vx / 260) * 0.3
    cam.x += (drone.x - cam.x) * Math.min(1, dt * 4)
    cam.y += (drone.y - cam.y) * Math.min(1, dt * 4)
    const b = under(drone.x, drone.y)
    const floor = b ? b.z : 0
    if (drone.z < floor + 4) {
      const speed = Math.hypot(drone.vx, drone.vy)
      if (b && b.cafe && speed < 90 && vz > -60) {
        if (got >= deliveries) return finish('win')
        toast(L.need(deliveries - got))
        drone.z = floor + 4
        vz = 0
      } else if (drone.z < floor - 6 || speed >= 90 || vz < -60) {
        return finish('crash')
      } else drone.z = floor + 4
    }
    beans.forEach((o) => {
      if (!o.got && Math.hypot(o.x - drone.x, o.y - drone.y) < 26 && Math.abs(o.z - drone.z) < 22) {
        o.got = true
        got++
        renderBeans()
        toast(got < deliveries ? L.got : L.land)
        beep(660 + got * 80, 0.18)
        fx.push({ x: o.x, y: o.y, z: o.z, l: 0.6 })
      }
    })
    fx.forEach((f) => (f.l -= dt))
    fx = fx.filter((f) => f.l > 0)
    const el = played
    updateApproach(b)
    timer.textContent = Math.max(0, flightSeconds - el).toFixed(1) + 's'
    if (el >= flightSeconds) finish('time')
    altMark.style.bottom = (drone.z / 140) * 100 + '%'
  }
  function finish(k) {
    state = 'end'
    clearInput()
    resultKind = k
    window.stationGame.publish()
    end.hidden = false
    describeResult(k)
    if (k === 'win')
      [523, 659, 784].forEach((f, i) =>
        setTimeout(() => {
          if (state === 'end' && resultKind === 'win') beep(f, 0.25, 0.07, 'triangle')
        }, i * 120),
      )
    else if (k === 'crash') beep(90, 0.5, 0.12, 'sawtooth')
  }
  function describeResult(k) {
    coupon.hidden = k !== 'win'
    if (k === 'win') {
      endEye.textContent = L.winEye
      endTitle.textContent = L.winTitle
      endText.textContent = L.winText(played.toFixed(1))
      cpTitle.textContent = zh ? SHOP.zhPrize : SHOP.prize
      cpCode.textContent = (zh ? SHOP.zhName : SHOP.name) + ' · ' + SHOP.code
    } else if (k === 'crash') {
      endEye.textContent = L.crash
      endTitle.textContent = L.lowTitle
      endText.textContent = L.lowText
    } else {
      endEye.textContent = L.timeout
      endTitle.textContent = L.timeout
      endText.textContent = L.timeText
    }
    if (k !== 'win') endText.textContent += zh ? ` 已收集 ${got} / ${deliveries} 颗。` : ` Beans collected: ${got} / ${deliveries}.`
  }
  // ---- render: oblique 2.5D, height pushes up the screen ----
  const K = 0.75 // px per height unit
  function P(wx, wy, wz) {
    return [W / 2 + (wx - cam.x), H * 0.58 + (wy - cam.y) - wz * K]
  }
  function box(b) {
    const [x0, y0] = P(b.x, b.y, 0)
    x.fillStyle = '#2b1d1418'
    x.fillRect(x0 + 4, y0 + 4, b.w + b.z * 0.25, b.h)
    const [, yt] = P(b.x, b.y, b.z)
    const h = b.z * K
    // south face
    x.fillStyle = shade(b.c, -0.18)
    x.fillRect(x0, y0 + b.h - h, b.w, h)
    // windows
    x.fillStyle = b.cafe ? '#ffcf7a' : '#ffffff55'
    for (let wy = 6; wy < h - 6; wy += 12)
      for (let wx = 5; wx < b.w - 6; wx += 11)
        if ((wx * 7 + wy * 3 + Math.floor(b.win * 50)) % 5 !== 0) x.fillRect(x0 + wx, y0 + b.h - h + wy, 5, 6)
    // roof
    x.fillStyle = b.cafe ? '#c2552b' : b.c
    x.fillRect(x0, y0 - h, b.w, b.h)
    x.strokeStyle = '#2b1d1420'
    x.strokeRect(x0 + 0.5, y0 - h + 0.5, b.w - 1, b.h - 1)
    if (b.cafe) {
      x.fillStyle = '#fffaf2'
      x.font = 'bold 20px system-ui'
      x.textAlign = 'center'
      x.fillText('☕', x0 + b.w / 2, y0 - h + b.h / 2 + 7)
      x.strokeStyle = '#fffaf2'
      x.setLineDash([5, 4])
      x.lineWidth = 2
      x.beginPath()
      x.arc(x0 + b.w / 2, y0 - h + b.h / 2, Math.min(b.w, b.h) / 2 - 6 + Math.sin(t * 4) * 2, 0, 7)
      x.stroke()
      x.setLineDash([])
      x.lineWidth = 1
      x.textAlign = 'left'
    }
  }
  function shade(hex, a) {
    const n = parseInt(hex.slice(1), 16)
    let r = n >> 16,
      g = (n >> 8) & 255,
      b = n & 255
    const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 + a))))
    return `rgb(${f(r)},${f(g)},${f(b)})`
  }
  function draw() {
    x.setTransform(D, 0, 0, D, 0, 0)
    x.fillStyle = '#9fb79a'
    x.fillRect(0, 0, W, H)
    // roads
    const [ox, oy] = P(0, 0, 0)
    x.fillStyle = '#d9d2c5'
    x.fillRect(ox, oy, G * CELL, G * CELL)
    x.strokeStyle = '#fffaf2'
    x.lineWidth = 2
    x.setLineDash([10, 10])
    for (let i = 0; i <= G; i++) {
      x.beginPath()
      x.moveTo(ox + i * CELL, oy)
      x.lineTo(ox + i * CELL, oy + G * CELL)
      x.moveTo(ox, oy + i * CELL)
      x.lineTo(ox + G * CELL, oy + i * CELL)
      x.stroke()
    }
    x.setLineDash([])
    // drone shadow on ground/roof
    const ub = under(drone.x, drone.y),
      fz = ub ? ub.z : 0
    let shadowDone = false
    const dy = drone.y
    for (const b of blds) {
      if (!shadowDone && b.y + b.h > dy && state !== 'intro') {
        drawShadow(fz)
        shadowDone = true
      }
      const [bx, by] = P(b.x, b.y, 0)
      if (bx > W + 20 || bx + b.w < -20 || by - b.z * K > H + 20 || by + b.h < -20) continue
      box(b)
    }
    if (!shadowDone && state !== 'intro') drawShadow(fz)
    beans.forEach((o) => {
      if (o.got) return
      const [px, py] = P(o.x, o.y, o.z + Math.sin(t * 3 + o.x) * 4)
      x.fillStyle = '#fff3c4aa'
      x.beginPath()
      x.arc(px, py, 24 + Math.sin(t * 5) * 4, 0, 7)
      x.fill()
      x.save()
      x.translate(px, py)
      x.scale(1.6, 1.6)
      x.rotate(0.4)
      x.fillStyle = '#6b3a1f'
      x.beginPath()
      x.ellipse(0, 0, 7, 10, 0, 0, 7)
      x.fill()
      x.strokeStyle = '#f3d3a5'
      x.lineWidth = 2
      x.beginPath()
      x.moveTo(0, -8)
      x.quadraticCurveTo(3, 0, 0, 8)
      x.stroke()
      x.restore()
    })
    fx.forEach((f) => {
      const [px, py] = P(f.x, f.y, f.z + (1 - f.l) * 60)
      x.fillStyle = `rgba(194,85,43,${f.l * 1.5})`
      x.font = 'bold 18px system-ui'
      x.fillText('+1', px - 8, py)
    })
    if (state === 'play' && Math.hypot(drone.vx, drone.vy) > 35) {
      const { px, py, danger } = coastPath()
      const [fromX, fromY] = P(drone.x, drone.y, fz)
      const [toX, toY] = P(px, py, under(px, py)?.z ?? 0)
      x.save()
      x.strokeStyle = danger ? '#a31222' : '#12574e'
      x.lineWidth = 2
      x.setLineDash([4, 3])
      x.beginPath()
      x.moveTo(fromX, fromY)
      x.lineTo(toX, toY)
      x.stroke()
      x.setLineDash([])
      x.beginPath()
      x.arc(toX, toY, 9, 0, 2 * Math.PI)
      x.stroke()
      x.restore()
    }
    if (state !== 'intro') drawDrone()
    // off-screen arrows
    ;[
      ...beans.filter((o) => !o.got),
      got >= deliveries ? { x: cafe.x + cafe.w / 2, y: cafe.y + cafe.h / 2, z: cafe.z, cafe: 1 } : null,
    ]
      .filter(Boolean)
      .forEach((o) => {
        const [px, py] = P(o.x, o.y, o.z)
        if (px > 20 && px < W - 20 && py > 60 && py < H - 20) return
        const dx = px - W / 2,
          dy2 = py - H / 2,
          a = Math.atan2(dy2, dx),
          sc = Math.min(
            (W / 2 - 44) / Math.max(1e-3, Math.abs(dx)),
            (H / 2 - 64) / Math.max(1e-3, Math.abs(dy2)),
          )
        x.save()
        x.translate(W / 2 + dx * sc, H / 2 + dy2 * sc)
        x.rotate(a)
        x.fillStyle = o.cafe ? '#c2552b' : '#6b3a1f'
        x.beginPath()
        x.moveTo(14, 0)
        x.lineTo(-8, -9)
        x.lineTo(-8, 9)
        x.fill()
        x.restore()
      })
  }
  function drawShadow(fz) {
    const [sx, sy] = P(drone.x, drone.y, fz)
    const gap = drone.z - fz
    x.fillStyle = `rgba(43,29,20,${Math.max(0.08, 0.35 - gap / 600)})`
    x.beginPath()
    x.ellipse(sx, sy, 16 + gap / 18, 7 + gap / 40, 0, 0, 7)
    x.fill()
  }
  function drawDrone() {
    const [px, py] = P(drone.x, drone.y, drone.z)
    x.save()
    x.translate(px, py)
    x.scale(1.9, 1.9)
    x.rotate(drone.tilt)
    x.strokeStyle = '#2b1d14'
    x.lineWidth = 3
    x.beginPath()
    x.moveTo(-16, -6)
    x.lineTo(16, 6)
    x.moveTo(-16, 6)
    x.lineTo(16, -6)
    x.stroke()
    ;[
      [-16, -6],
      [16, 6],
      [-16, 6],
      [16, -6],
    ].forEach(([a, b]) => {
      x.fillStyle = '#2b1d1430'
      x.beginPath()
      x.ellipse(a, b, 10, 3 + Math.abs(Math.sin(t * 40)) * 1.5, 0, 0, 7)
      x.fill()
    })
    x.fillStyle = '#c2552b'
    x.beginPath()
    x.roundRect ? x.roundRect(-9, -6, 18, 12, 4) : x.rect(-9, -6, 18, 12)
    x.fill()
    x.fillStyle = '#fffaf2'
    x.fillRect(-3, -2, 6, 4)
    x.restore()
  }
  function loop(ts) {
    const dt = last ? Math.min(0.05, (ts - last) / 1000) : 0
    last = ts
    t += dt
    if (state === 'play') step(dt)
    draw()
    requestAnimationFrame(loop)
  }
  function go() {
    reset()
    state = 'play'
    window.stationGame.publish()
    last = 0
    intro.hidden = pause.hidden = end.hidden = true
    c.focus({ preventScroll: true })
    beep(440, 0.15)
  }
  function hold() {
    if (state === 'play') {
      state = 'paused'
      clearInput()
      pause.hidden = false
      last = 0
    }
  }
  function carryOn() {
    if (state === 'paused') {
      state = 'play'
      clearInput()
      pause.hidden = true
      last = 0
      c.focus({ preventScroll: true })
    }
  }
  function pauseT() {
    if (state === 'play') hold()
    else carryOn()
  }
  start.onclick = go
  again.onclick = go
  restart.onclick = go
  resume.onclick = carryOn
  pauseBtn.onclick = pauseT
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    const k = e.key.toLowerCase()
    if ((k === 'enter' || k === ' ') && e.target instanceof HTMLButtonElement) return
    if (['p', 'escape', 'r', 'enter'].includes(k)) {
      if (e.repeat) return
      if (k === 'p' || k === 'escape') {
        e.preventDefault()
        pauseT()
        return
      }
      if (k === 'r' && state !== 'intro') {
        e.preventDefault()
        go()
        return
      }
      if (k === 'enter' && (state === 'intro' || state === 'end')) {
        e.preventDefault()
        go()
        return
      }
    }
    if (
      state === 'play' &&
      [
        'arrowleft',
        'arrowright',
        'arrowup',
        'arrowdown',
        'a',
        's',
        'd',
        'w',
        'q',
        'e',
        'shift',
        ' ',
      ].includes(k)
    ) {
      e.preventDefault()
      keys[k] = true
    }
  })
  addEventListener('keyup', (e) => {
    keys[e.key.toLowerCase()] = false
  })
  let sid = null,
    altitudePointer = null
  function centerStick() {
    sid = null
    stickV = { x: 0, y: 0 }
    knob.style.transform = ''
  }
  function clearInput() {
    keys = {}
    centerStick()
    altitudePointer = null
    vbtn = 0
  }
  addEventListener('blur', clearInput)
  stick.addEventListener('pointerdown', (e) => {
    if (state !== 'play' || sid !== null) return
    e.preventDefault()
    sid = e.pointerId
    stick.setPointerCapture(sid)
    mv(e)
  })
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === sid) mv(e)
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    stick.addEventListener(event, (e) => {
      if (e.pointerId === sid) centerStick()
    })
  function mv(e) {
    const r = stick.getBoundingClientRect()
    let dx = (e.clientX - r.left - r.width / 2) / (r.width * 0.42),
      dy = (e.clientY - r.top - r.height / 2) / (r.height * 0.42)
    const m = Math.hypot(dx, dy)
    if (m > 1) {
      dx /= m
      dy /= m
    }
    stickV = { x: dx, y: dy }
    knob.style.transform = `translate(${(dx * r.width) / 3}px,${(dy * r.height) / 3}px)`
  }
  for (const [button, delta] of [
    [up, 1],
    [down, -1],
  ]) {
    button.addEventListener('pointerdown', (e) => {
      if (state !== 'play' || altitudePointer !== null) return
      e.preventDefault()
      altitudePointer = e.pointerId
      vbtn = delta
      button.setPointerCapture(e.pointerId)
    })
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      button.addEventListener(event, (e) => {
        if (e.pointerId === altitudePointer) {
          altitudePointer = null
          vbtn = 0
        }
      })
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hold()
  })
  const phase = () =>
    state === 'intro'
      ? 'ready'
      : state === 'play'
        ? 'playing'
        : state === 'end'
          ? resultKind === 'win'
            ? 'won'
            : 'lost'
          : 'paused'
  window.stationGame = {
    recordValue: () => Number(played.toFixed(1)),
    phase,
    start() {
      if (state === 'intro') go()
    },
    pause: hold,
    resume: carryOn,
    restart: go,
    setLocale,
    setMuted(value) {
      muted = Boolean(value)
    },
  }
  window.__omGame = {
    getState: () => ({
      phase: phase(),
      elapsed: played,
      got,
      result: resultKind,
      drone: { ...drone, vz },
      beans: beans.map(({ x, y, z, got }) => ({ x, y, z, got })),
      cafe: { x: cafe.x + cafe.w / 2, y: cafe.y + cafe.h / 2, z: cafe.z },
    }),
  }
  reset()
  setLocale(zh ? 'zh' : 'en')
  requestAnimationFrame(loop)
})()
