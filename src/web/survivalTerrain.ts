import type { SurvivalConfig } from '../shared/survival'

type Pen = CanvasRenderingContext2D
type Setting = SurvivalConfig['setting']

const palettes = {
  harbor: { base: '#344e51', seam: '#243d44', edge: '#617572', light: '#7bdcd3', paint: '#e9bf79', deep: '#122f36' },
  foundry: { base: '#514548', seam: '#392f36', edge: '#826960', light: '#fa9b62', paint: '#f1ca7b', deep: '#30232c' },
  observatory: { base: '#303d58', seam: '#202d47', edge: '#626b82', light: '#9bbffa', paint: '#cbb2e5', deep: '#121f33' },
} as const

const tau = Math.PI * 2
const pitch = 470

function noise(x: number, y: number, seed: number) {
  let bits = Math.imul(x ^ seed, 374761393) + Math.imul(y, 668265263)
  bits = Math.imul(bits ^ (bits >>> 13), 1274126177)
  return ((bits ^ (bits >>> 16)) >>> 0) / 4294967296
}

function ring(p: Pen, radius: number, color: string, thickness: number, start = 0, end = tau) {
  p.strokeStyle = color
  p.lineWidth = thickness
  p.beginPath()
  p.arc(0, 0, radius, start, end)
  p.stroke()
}

// One tile sheet per stage. Everything painted on the deck is flush with the surface.
function floorPattern(p: Pen, setting: Setting, deck: HTMLImageElement) {
  const tile = document.createElement('canvas')
  const side = 480
  tile.width = tile.height = side * 2
  const brush = tile.getContext('2d')!
  const colors = palettes[setting]
  const offset = setting === 'observatory' ? .25 : .5
  // Stagger successive rows of plates; neighboring machine hatches must not mirror into one another.
  for (let row = 0; row < 2; row++) for (let col = -1; col < 2; col++) {
    brush.save()
    brush.translate((col + .5 + row * offset) * side, (row + .5) * side)
    if (setting === 'foundry') brush.rotate(Math.PI / 2)
    brush.drawImage(deck, -side / 2, -side / 2, side, side)
    brush.strokeStyle = '#24343b80'
    brush.lineWidth = 2
    brush.strokeRect(-side / 2,-side / 2,side,side)
    brush.restore()
  }
  brush.globalCompositeOperation = 'color'
  brush.globalAlpha = setting === 'harbor' ? .42 : .58
  brush.fillStyle = setting === 'harbor' ? '#437e85' : setting === 'foundry' ? '#a65e4e' : '#566ead'
  brush.fillRect(0, 0, tile.width, tile.height)
  brush.globalCompositeOperation = 'source-over'
  brush.globalAlpha = .22
  brush.fillStyle = colors.deep
  brush.fillRect(0, 0, tile.width, tile.height)
  return p.createPattern(tile, 'repeat')
}

// Services sit under grating, with a different machine visible through the deck in each district.
function serviceBay(p: Pen, setting: Setting) {
  const { edge, seam, light, paint, deep } = palettes[setting]
  p.save()
  p.fillStyle = '#14212b55'
  p.fillRect(-48, -33, 99, 68)
  p.fillStyle = edge
  p.fillRect(-49, -35, 98, 67)
  p.fillStyle = seam
  p.fillRect(-47, -33, 94, 63)
  p.fillStyle = deep
  p.fillRect(-42, -28, 84, 52)
  if (setting === 'harbor') {
    for (const x of [-20, 20]) {
      p.save()
      p.translate(x, -1)
      ring(p, 17, edge, 2)
      for (let i = 0; i < 6; i++) {
        p.rotate(tau / 6)
        p.fillStyle = i % 2 ? '#516d71' : '#425b60'
        p.beginPath()
        p.moveTo(3, 1); p.quadraticCurveTo(10, -7, 15, -3); p.quadraticCurveTo(14, 5, 7, 8); p.fill()
      }
      ring(p, 3, light, 2)
      p.restore()
    }
  } else if (setting === 'foundry') {
    for (let n = -35; n <= 35; n += 10) {
      p.fillStyle = '#9d5845'
      p.fillRect(n, -22, 4, 41)
      p.fillStyle = n % 3 ? '#e69e59' : '#f2c16c'
      p.fillRect(n + 1, -15, 2, 26)
    }
    p.fillStyle = '#382f38'
    for (let y = -21; y < 24; y += 10) p.fillRect(-41, y, 82, 3)
  } else {
    p.fillStyle = '#314a78'
    p.fillRect(-39, -25, 78, 46)
    p.fillStyle = '#586d96'
    for (let x = -39; x < 42; x += 10) p.fillRect(x, -25, 1, 46)
    for (let y = -25; y < 22; y += 8) p.fillRect(-39, y, 78, 1)
    p.strokeStyle = '#83aec3'
    p.lineWidth = 2
    p.beginPath(); p.moveTo(-36, 15); p.lineTo(-19, 15); p.lineTo(9, -13); p.lineTo(35, -13); p.stroke()
  }
  p.fillStyle = paint
  for (const x of [-43, -37, 32, 38]) p.fillRect(x, 25, 3, 3)
  p.restore()
}

function landingPad(p: Pen, setting: Setting) {
  const colors = palettes[setting]
  p.fillStyle = colors.seam
  p.globalAlpha = .63
  p.beginPath(); p.arc(0, 0, 85, 0, tau); p.fill()
  p.globalAlpha = 1
  ring(p, 85, colors.edge, 3)
  ring(p, 77, colors.seam, 8)
  for (let i = 0; i < 8; i++) {
    const angle = i * tau / 8
    ring(p, 77, i % 2 ? colors.edge : colors.light, i % 2 ? 2 : 3, angle + .13, angle + .63)
  }
  p.strokeStyle = colors.edge
  p.lineWidth = 2
  for (let i = 0; i < 4; i++) {
    p.rotate(Math.PI / 2)
    p.beginPath(); p.moveTo(56, -9); p.lineTo(48, 0); p.lineTo(56, 9); p.stroke()
  }
  ring(p, 23, colors.edge, 1.5)
}

type Bounds = { left: number; top: number; right: number; bottom: number }

// Painted dock lanes, furnace tram rails and observatory arcs give long crossings a visible bearing.
function transitMarkings(p: Pen, config: SurvivalConfig) {
  if (!config.encounters?.length) return
  const {width,height,setting} = config
  const marks = palettes[setting]
  p.save()
  p.translate(width/2,height/2)
  if (height > width) p.rotate(Math.PI/2)
  const half = Math.max(width,height)/2, spacing = Math.min(width,height)*.13
  p.globalAlpha = .52
  if (setting === 'observatory') {
    p.strokeStyle = marks.light
    for (let i=1;i<=3;i++) {
      p.lineWidth = i===2 ? 3 : 1.5
      p.setLineDash(i===2 ? [18,22] : [])
      p.beginPath(); p.ellipse(0,0,half*.31*i,spacing*.91*i,0,0,tau); p.stroke()
    }
  } else {
    for (const offset of [-spacing,spacing]) {
      p.strokeStyle = marks.deep; p.lineWidth = setting==='foundry' ? 13 : 7
      p.beginPath(); p.moveTo(-half,offset); p.lineTo(half,offset); p.stroke()
      p.strokeStyle = marks.paint; p.lineWidth = 2
      p.setLineDash(setting==='foundry' ? [5,15] : [20,12,3,12])
      p.beginPath(); p.moveTo(-half,offset); p.lineTo(half,offset); p.stroke()
      p.setLineDash([])
    }
  }
  p.restore()
}

export function createSurvivalTerrain(p: Pen, config: SurvivalConfig, deck: HTMLImageElement) {
  const { setting, seed, width, height } = config
  const colors = palettes[setting]
  let floor: CanvasPattern | null = null
  const marks = document.createElement('canvas')
  marks.width = 100
  marks.height = 100
  const machine = marks.getContext('2d')!
  machine.translate(50, 50)
  serviceBay(machine, setting)
  return function paintTerrain(bounds: Bounds) {
    if (!floor && deck.complete && deck.naturalWidth) floor = floorPattern(p, setting, deck)
    p.fillStyle = colors.deep
    p.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top)
    p.save()
    p.beginPath(); p.rect(0, 0, width, height); p.clip()
    p.fillStyle = floor ?? colors.base
    p.fillRect(bounds.left, bounds.top, bounds.right - bounds.left, bounds.bottom - bounds.top)
    transitMarkings(p,config)
    const cx = width / 2, cy = height / 2
    const minX = Math.floor((bounds.left - cx - 175) / pitch), maxX = Math.ceil((bounds.right - cx + 175) / pitch)
    const minY = Math.floor((bounds.top - cy - 175) / pitch), maxY = Math.ceil((bounds.bottom - cy + 175) / pitch)
    for (let col = minX; col <= maxX; col++) for (let row = minY; row <= maxY; row++) {
      const x = cx + col * pitch, y = cy + row * pitch
      if (x < -150 || x > width + 150 || y < -150 || y > height + 150) continue
      p.save()
      p.translate(x,y)
      if (!col && !row) {
        landingPad(p, setting)
        p.drawImage(marks, 115,-168)
      } else {
        const index = noise(col, row, seed)
        p.translate((index - .5) * 99, (noise(row, col + 1, seed) - .5) * 122)
        p.globalAlpha = .73
        p.rotate(Math.floor(index * 4) * Math.PI / 2)
        p.drawImage(marks,-50,-50)
        if (index > .72) p.drawImage(marks, -50, 54)
      }
      p.restore()
      const runX = x + 112, runY = y + 139
      p.strokeStyle = colors.seam
      p.lineWidth = 6
      p.beginPath(); p.moveTo(runX - 72, runY); p.lineTo(runX, runY); p.lineTo(runX + 18, runY - 18)
      p.lineTo(runX + 89,runY - 18); p.stroke()
      p.strokeStyle = colors.edge
      p.lineWidth = 1.5
      p.stroke()
      p.fillStyle = colors.edge
      p.font = 'bold 13px monospace'
      p.fillText(String.fromCharCode(65 + col + Math.ceil(cx / pitch)) + (row + Math.ceil(cy / pitch) + 1), runX + 7, runY + 12)
    }
    // Lane markings and deck cap mark the physical edge all the way around the field.
    p.strokeStyle = colors.edge
    p.lineWidth = 12
    p.strokeRect(0,0,width,height)
    p.strokeStyle = colors.paint
    p.lineWidth = 4
    p.setLineDash([13,10])
    p.strokeRect(11,11,width - 22,height - 22)
    p.restore()
  }
}
