import { type SkyRun } from './sky-runner-rules'

const W = 360, H = 550, horizon = 150
const artNames = ['circuit', 'tower-violet', 'tower-cyan', 'rider', 'rider-lean', 'barrier', 'drone', 'coin', 'boost', 'trail'] as const
type Sprite = typeof artNames[number]
type Art = Record<Sprite, HTMLImageElement>
function loadSkyArt(notify: () => void): Art {
  return Object.fromEntries(artNames.map(name => {
    const image = new Image()
    image.onload = notify
    image.src = import.meta.env.BASE_URL + 'minigames/sky-runner/' + name + '.webp'
    return [name, image]
  })) as Art
}
function sprite(c: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) {
  if (im.complete && im.naturalWidth) c.drawImage(im, x - w / 2, y - h, w, h)
}
function line(c: CanvasRenderingContext2D, color: string, x: number, y: number, endX: number, endY: number, width = 1) {
  c.strokeStyle = color; c.lineWidth = width
  c.beginPath(); c.moveTo(x, y); c.lineTo(endX, endY); c.stroke()
}
const roadX = (lane: number, z: number) => W / 2 + (lane - 1) * (16 + z * z * 115)
const roadY = (z: number) => horizon + 340 * z * z
function foundation(c: CanvasRenderingContext2D, art: Art) {
  const sky = c.createLinearGradient(0, 0, 0, H)
  sky.addColorStop(0, '#11112f'); sky.addColorStop(.2, '#4a2567')
  sky.addColorStop(.37, '#954883'); sky.addColorStop(.54, '#181f44'); sky.addColorStop(1, '#08172f')
  c.fillStyle = sky; c.fillRect(0, 0, W, H)
  for (let i = 0; i < 45; i++) {
    c.fillStyle = i % 3 ? '#8a91bd' : '#f2c9ee'
    c.fillRect((i * 137) % W, (i * 41) % 118, i % 8 ? .85 : 1.8, 1)
  }
  const glow = c.createRadialGradient(180, 114, 0, 180, 114, 102)
  glow.addColorStop(0, '#ffab97'); glow.addColorStop(.3, '#e56bb579'); glow.addColorStop(1, '#c943b900')
  c.fillStyle = glow; c.fillRect(70, 3, 220, 220)
  c.save(); c.beginPath(); c.arc(180, 111, 33, 0, 2 * Math.PI); c.clip()
  const dusk = c.createLinearGradient(0, 78, 0, 145)
  dusk.addColorStop(0, '#ffe0b3'); dusk.addColorStop(1, '#ff78ac')
  c.fillStyle = dusk; c.fillRect(144, 77, 72, 39)
  for (let i = 0; i < 5; i++) c.fillRect(144, 118 + i * 6, 72, 4 - i * .45)
  c.restore()
  c.fillStyle = '#493561'
  for (let i = 0; i < 29; i++) {
    const w = 8 + (i * 3) % 7, h = 6 + (i * 17) % 40, x = i * 13 - 5
    c.fillRect(x, horizon - h, w, h + 5)
  }
  for (let i = 0; i < 6; i++) {
    const inset = i * 23 - 4, h = 127 - i * 17
    sprite(c, art[i % 2 ? 'tower-cyan' : 'tower-violet'], inset, horizon + 16 - i * 2, 57 - i * 4, h)
    sprite(c, art[i % 2 ? 'tower-violet' : 'tower-cyan'], W - inset - 4, horizon + 16 - i * 2, 63 - i * 4, h * .88)
  }
  c.fillStyle = '#102538'; c.fillRect(0, horizon + 2, W, H - horizon)
  if (art.circuit.complete && art.circuit.naturalWidth) {
    c.globalAlpha = .5
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) c.drawImage(art.circuit, i * 160, horizon + j * 160 + 2, 160, 160)
    c.globalAlpha = 1
  }
  const asphalt = c.createLinearGradient(0, horizon, 0, H)
  asphalt.addColorStop(0, '#382b48'); asphalt.addColorStop(.37, '#272c48'); asphalt.addColorStop(1, '#182338')
  c.fillStyle = asphalt; c.beginPath()
  c.moveTo(roadX(-.5, 0), horizon); c.lineTo(roadX(2.5, 0), horizon)
  const endDepth = Math.sqrt((H - horizon) / 340)
  c.lineTo(roadX(2.5, endDepth), H); c.lineTo(roadX(-.5, endDepth), H); c.closePath(); c.fill()
  for (const lane of [-.5, .5, 1.5, 2.5]) {
    const col = lane < 0 || lane > 2 ? '#42e7e1' : '#a67cce'
    const x = roadX(lane, 0), ex = roadX(lane, endDepth)
    line(c, col + '28', x, horizon, ex, H, 6)
    line(c, col, x, horizon, ex, H, lane < 0 || lane > 2 ? 2.2 : .85)
  }
}

export function skyRenderer(canvas: HTMLCanvasElement, onLoad: () => void) {
  const c = canvas.getContext('2d'), background = document.createElement('canvas')
  background.width = W * 2; background.height = H * 2
  const base = background.getContext('2d')
  let dirty = true, displayLane = 1
  const art = loadSkyArt(() => { dirty = true; onLoad() })
  function render(run: SkyRun, reduced: boolean, dt: number) {
    if (!c || !base) return
    if (dirty) {
      base.setTransform(2, 0, 0, 2, 0, 0); foundation(base, art); dirty = false
    }
    const age = run.elapsed - run.eventAt
    const crash = run.lastEvent === 'drone' || run.lastEvent === 'barrier'
    const shake = !reduced && crash && age < .27 ? Math.sin(age * 100) * (1 - age / .27) * 3 : 0
    c.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0)
    c.drawImage(background, -1, -1, W + 2, H + 2)
    c.save(); c.translate(shake, 0)
    for (let i = 0; i < 18; i++) {
      const z = ((i / 18 + run.distance * .0027) % 1) * 1.11
      line(c, '#73abcb3d', roadX(-.48, z), roadY(z), roadX(2.48, z), roadY(z))
    }
    if (run.course) {
      const z = .88 + (run.distance - run.course.finish) / 120
      if (z > 0) {
        const width = (roadX(2.5, z) - roadX(-.5, z)) / 12
        for (let stripe = 0; stripe < 12; stripe++) {
          c.fillStyle = stripe % 2 ? '#201e37' : '#e0ffed'
          c.fillRect(roadX(-.5, z) + stripe * width, roadY(z), width + .5, 2 + z * 7)
        }
      }
    }
    for (let i = run.objects.length - 1; i >= 0; i--) {
      const object = run.objects[i]
      if (object.touched) continue
      const z = object.z, x = roadX(object.lane, z), y = roadY(z), s = 13 + z * 51
      c.fillStyle = '#09102366'; c.beginPath(); c.ellipse(x, y + 1, s * .34, s * .08, 0, 0, 2 * Math.PI); c.fill()
      sprite(c, art[object.kind], x, y, s, s)
    }
    displayLane = run.phase === 'ready' || run.phase === 'paused' || reduced ? run.lane : displayLane + (run.lane - displayLane) * Math.min(1, dt * 23)
    const x = roadX(displayLane, .94), y = roadY(.94)
    c.fillStyle = '#09102399'; c.beginPath(); c.ellipse(x, y, 32, 7, 0, 0, 2 * Math.PI); c.fill()
    if (run.boost > 0) {
      sprite(c, art.trail, x, y + 49, 75, 66)
      for (let i = 0; i < 8; i++) {
        const sy = (run.elapsed * 340 + i * 71) % H
        line(c, '#9efffbb0', i % 2 ? 342 : 18, sy, i % 2 ? 347 : 13, sy + 20, 2)
      }
    }
    c.globalAlpha = run.invulnerable && !reduced && Math.floor(run.elapsed * 12) % 2 ? .48 : 1
    const leaning = Math.abs(run.lane - displayLane) > .1 || (!reduced && Math.floor(run.elapsed * 4) % 2 === 1)
    sprite(c, art[leaning ? 'rider-lean' : 'rider'], x, y + 2, 81, 88)
    c.globalAlpha = 1
    if (age < .55 && run.lastEvent) {
      c.strokeStyle = crash ? '#ff90ab' : run.lastEvent === 'coin' ? '#ffd878' : '#7effdd'
      c.globalAlpha = 1 - age / .55; c.lineWidth = 3
      c.beginPath(); c.ellipse(x, y, 26 + age * 32, 6 + age * 11, 0, 0, 2 * Math.PI); c.stroke(); c.globalAlpha = 1
    }
    c.restore()
  }
  return { render, dispose: () => Object.values(art).forEach(im => { im.onload = null }) }
}
