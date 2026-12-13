// A pocket atlas. Paint only the chapter currently being inspected; opening
// the chapter picker should never evict a full-sized battlefield texture.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  // Photo, tint, map grass, forest shadow, canopy light, insignia.
  const themes = {
    dawn: ['valley', '#ffe2a3', '#91b961', '#26583a', '#67a448', 'M3 17h26M5 21h22M9 25h14M8 17a8 8 0 0 1 16 0M16 2v4M4 7l3 3M28 7l-3 3'],
    moonwood: ['forest', '#afe4fa', '#699b7c', '#153e42', '#37876a', 'M23 5A12 12 0 1 0 27 21A11 11 0 0 1 23 5M15 13l-6 8h12zM15 21v5'],
    ochre: ['citadel', '#ffb678', '#c7a25f', '#624f3b', '#95823f', 'M2 25L14 5l5 9 3-5 8 16zM9 14l5 2 4-3M13 25l6-11'],
    autumn: [0, '#ffad67', '#c8a759', '#80412e', '#df7328', 'M5 25Q0 9 27 4Q26 30 5 25ZM5 25L21 11M12 18v-6M15 16h6'],
    frost: [3, '#c4f0ff', '#aed0cc', '#315b76', '#80a6a4', 'M16 2v28M4 9l24 14M4 23L28 9M12 5l4 3 4-3M12 27l4-3 4 3M5 14l4-2-1-5M24 25l-1-5 4-2M5 18l4 2-1 5M24 7l-1 5 4 2'],
    ember: [1, '#ff9766', '#ad754b', '#6f3742', '#aa5334', 'M17 3Q29 12 26 21Q23 30 13 28Q2 26 6 13L10 17Q8 11 17 3ZM16 16Q24 24 16 28Q9 24 16 16Z'],
    marsh: [0, '#a8e8b9', '#769b72', '#1e5050', '#599453', 'M2 25q4-3 7 0t7 0t7 0t7 0M15 23V8M23 22V12M12 22Q10 14 4 13M15 5v6M23 9v5M18 23q1-7 7-8'],
    zephyr: [3, '#fff1a6', '#a6bb8b', '#376384', '#5c9b94', 'M4 16Q11 18 27 5Q25 22 7 25ZM8 22L23 11M13 18h7M16 15v-3'],
    tide: [2, '#91eeea', '#78b996', '#19625b', '#52a976', 'M2 25q4-3 7 0t7 0t7 0t7 0M3 20Q6 8 18 7Q27 7 29 15Q20 12 21 20H3ZM18 7Q9 13 11 20'],
    violet: [1, '#d8b8ff', '#9986ac', '#433775', '#976cbc', 'M5 12L11 5h10l6 7-11 16ZM5 12h22M11 5l1 7 4 16 4-16 1-7'],
    dusk: ['citadel', '#ffad9b', '#a68565', '#56394d', '#945455', 'M5 26V8h5v5h4V8h4v5h4V8h5v18zM13 26v-6q3-4 6 0v6'],
    eclipse: [3, '#f5baeb', '#887198', '#3d2858', '#785a9e', 'M6 16a10 10 0 1 0 20 0a10 10 0 1 0-20 0M16 6Q29 16 16 26M16 1v3M16 28v3M1 16h3M28 16h3'],
  }
  const sequence = Object.keys(themes)
  const themeOf = (map, i) => map.theme ?? sequence[i] ?? 'dawn'
  const palette = (map, i) => themes[themeOf(map, i)] ?? themes.dawn
  const home = map => map.spawns.find(u => !u.side && u.type === 'leader')?.z ?? 0
  // The standalone file's large data URLs exceed Chromium's custom-property
  // limit. Keep one normal background rule per scene, shared by every banner.
  const photos = ['valley', 'forest', 'citadel']
  const loaded = new Set()
  function applyPhoto(el, name) {
    el.dataset.atlasArt = name
    if (name === 'kingdoms' || loaded.has(name)) return
    const sheet = document.head.appendChild(document.createElement('style')).sheet
    const target = '.atlas-scene[data-atlas-art="' + name + '"]::before'
    sheet.insertRule(target + ',#mission' + target + '{background-image:url("' + M.scene(photos.indexOf(name)) + '")}')
    loaded.add(name)
  }
  const tag = (ui, map) => {
    if (map.motif) return ui.L(map.motif)
    const kinds = ui.T({ hold: '守堡', villages: '占村', beacons: '三界据点', commander: '击败统领' },
      { hold: 'Defend', villages: 'Villages', beacons: 'Beacons', commander: 'Commander' })
    return kinds[map.mission] ?? ''
  }
  function styleChapter(el, map, i) {
    el.classList.toggle('atlas-scene', !!map)
    if (!map) {
      delete el.dataset.atlasTheme
      delete el.dataset.atlasArt
      return
    }
    el.classList.remove('landscape')
    el.style.backgroundImage = ''
    const [image, color, , , , sign] = palette(map, i)
    const sheet = Number.isInteger(image)
    const emblem = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="-4 -4 40 40" stroke="${color}" stroke-linejoin="round" stroke-linecap="round" fill="none"><path fill="#08111d99" d="M16-3L35 16 16 35-3 16Z"/><path stroke-width="2" transform="translate(4 4) scale(.75)" d="${sign}"/></svg>`
    el.dataset.atlasTheme = themeOf(map, i)
    applyPhoto(el, sheet ? 'kingdoms' : image)
    el.style.setProperty('--atlas-size', sheet ? '100% 405%' : 'cover')
    el.style.setProperty('--atlas-y', sheet ? (image * 100 / 3) + '%' : '45%')
    el.style.setProperty('--atlas-ink', color)
    el.style.setProperty('--atlas-sigil', 'url("data:image/svg+xml,' + encodeURIComponent(emblem) + '")')
  }

  const width = 768, height = 480
  const cache = new Map()
  const gx = (layer, x) => 19 + x * (width - 38) / (layer.w - 1)
  const gy = (layer, x, y) => 18 + (y + (x & 1) / 2) * (height - 36) / (layer.h - .5)
  const pin = (layer, p) => `left:${gx(layer, p.x) / width * 100}%;top:${gy(layer, p.x, p.y) / height * 100}%`
  function miniature(map, i, layer) {
    if (cache.has(layer)) return cache.get(layer)
    const { tiles, z = 0, h, w } = layer
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const c = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    const colors = palette(map, i)
    const [land, dark, leaf, rock, summit, water, glint, road] = [
      [colors[2], colors[3], colors[4], '#655c56', '#e1d3a9', '#2884ae', '#8dd9db', '#edc37d'],
      ['#655783', '#382057', '#ba80d5', '#252440', '#443967', '#b3443c', '#ffab48', '#c59881'],
      ['#91c5ac', '#47588a', '#997cc8', '#6596c6', '#add0ed', '#477dbc', '#cbfafd', '#ffdeae'],
    ][z]
    const dx = gx(layer, 1) - 19, dy = gy(layer, 0, 1) - 18
    const r = Math.min(dx, dy)
    let seed = 101 + i * 67 + z
    const rand = n => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
      return Math.floor(seed / 4294967296 * n)
    }
    const rect = (x, y, a, b, color) => {
      c.fillStyle = color
      c.fillRect(Math.round(x), Math.round(y), Math.ceil(a), Math.ceil(b))
    }
    const shape = (color, ...xy) => {
      c.fillStyle = color
      c.beginPath()
      for (let k = 0; k < xy.length; k += 2) c.lineTo(xy[k], xy[k + 1])
      c.closePath()
      c.fill()
    }
    const line = (color, a, b, x, y, thick) => {
      c.strokeStyle = color
      c.lineWidth = thick
      c.lineCap = 'round'
      c.beginPath()
      c.moveTo(a, b)
      c.lineTo(x, y)
      c.stroke()
    }
    const cells = []
    rect(0, 0, width, height, z ? rock : land)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const tile = tiles[y][x], a = gx(layer, x), b = gy(layer, x, y)
      const color = 'wb'.includes(tile) ? water : tile === 'm' && z ? rock : tile === 'c' ? '#989087' : land
      const u = dx / 3 + 1, v = dy / 2 + 1
      shape(color, a - u, b - v, a + u, b - v, a + 2 * u, b, a + u, b + v, a - u, b + v, a - 2 * u, b)
      cells.push({ x, y, a, b, tile })
    }
    // Vary the broad lighting across meadows and ridgelines.
    for (let j = 0; j < 18; j++) {
      const a = rand(width), b = rand(height), d = 45 + rand(140)
      const wash = c.createRadialGradient(a, b, 0, a, b, d)
      wash.addColorStop(0, j % 2 ? '#ffde7d2c' : '#0d35432e')
      wash.addColorStop(1, '#17253600')
      c.fillStyle = wash
      c.fillRect(a - d, b - d, 2 * d, 2 * d)
    }
    // Carry roads over hex boundaries and keep them behind villages and trees.
    for (const { x, y, a, b, tile } of cells) {
      if (!'rb'.includes(tile)) continue
      for (const [u, v] of [[x, y - 1], [x, y + 1], [x - 1, y - 1 + (x & 1)], [x - 1, y + (x & 1)],
        [x + 1, y - 1 + (x & 1)], [x + 1, y + (x & 1)]]) {
        if (!'rbcvk'.includes(tiles[v]?.[u])) continue
        line(road, a, b, gx(layer, u), gy(layer, u, v), .24 * r)
      }
    }
    const peak = (x, y, k, base, light) => {
      shape(base, x - k, y, x - .18 * k, y - k, x + .28 * k, y - .73 * k, x + k, y)
      shape('#131b3455', x, y, x - .18 * k, y - k, x + .28 * k, y - .73 * k, x + k, y)
      shape(light, x - .68 * k, y - .4 * k, x - .18 * k, y - k, x + .26 * k, y - .66 * k, x - .06 * k, y - .72 * k, x - .29 * k, y - .46 * k)
    }
    for (const { a, b, tile } of cells) {
      for (let j = 0; j < 9; j++) {
        const x = a + rand(dx) - dx / 2, y = b + rand(dy) - dy / 2
        if (tile === 'w') rect(x, y, 2 + rand(.21 * r), 1, j & 1 ? glint : '#12495f50')
        else rect(x, y, 1 + rand(.13 * r), 1 + rand(.06 * r), j & 1 ? '#ffe5a72f' : '#12203a24')
      }
      if (tile === 'm') {
        if (z === 2) {
          if (rand(7) === 1) {
            rect(a - r * .4, b, r * 1.3, 3, '#c2e5ff88')
            rect(a, b - 3, r * .7, 3, '#dbf4ff8c')
          }
        } else peak(a + rand(r * .18) - r * .09, b + .38 * r, (.58 + rand(20) / 100) * r, rock, summit)
      } else if (tile === 'h') {
        peak(a, b + .26 * r, .48 * r, z ? dark : '#ac8e5e', z ? '#ceb4ef' : '#e9c575')
      } else if (tile === 'f') {
        for (const n of [0, 1, 2]) {
          const x = a + (n === 0 ? 0 : n === 1 ? -.23 : .24) * r
          const y = b + (n ? .39 : .04) * r
          const k = r * (.21 + rand(5) / 100)
          rect(x - k, y - 2, k * 2.3, 3, '#122b3055')
          shape(dark, x - k, y, x, y - 2.7 * k, x + k, y)
          shape(leaf, x - .87 * k, y - .42 * k, x, y - 2.7 * k, x + .1 * k, y - k)
          rect(x - k * .12, y - k * 2, k * .23, k * .39, '#fff7ba67')
        }
      } else if (tile === 'b') {
        rect(a - .55 * dx, b - .18 * r, 1.1 * dx, .4 * r, '#674325')
        for (let n = 0; n < 7; n++) rect(a + (n - 3.5) * .15 * dx, b - .11 * r, .12 * dx, .25 * r, '#f1c576')
      } else if (tile === 'v' || tile === 'k') {
        const k = Math.max(r * .35, 8)
        rect(a - k, b - k * .3, 2 * k, 1.2 * k, '#3d3125')
        rect(a - k * .8, b - k * .2, k * 1.45, k, '#fff3c1')
        rect(a - k * .26, b, k * .54, k, '#544333')
        shape('#98472a', a - k * 1.22, b - k * .3, a, b - k * 1.4, a + k * 1.22, b - k * .3)
      }
    }
    const shade = c.createRadialGradient(384, 240, 195, 384, 240, 470)
    shade.addColorStop(0, '#061c3300')
    shade.addColorStop(1, '#061c3366')
    c.fillStyle = shade
    c.fillRect(0, 0, width, height)
    const image = canvas.toDataURL('image/png')
    if (cache.size >= 9) cache.delete(cache.keys().next().value)
    cache.set(layer, image)
    return image
  }
  function survey(ui, map, index) {
    const { T, L, icon } = ui
    const start = home(map)
    const realm = T(['地表', '地下', '天空'], ['Surface', 'Depths', 'Sky'])
    const place = p => `${p.x + 1}, ${p.y + 1}`
    const gates = T({ cave: '矿道', wind: '风梯', rift: '裂隙' }, { cave: 'Tunnel', wind: 'Wind lift', rift: 'Rift' })
    const points = [...(map.landmarks ?? [])]
    for (const p of map.beacons ?? []) {
      if (!points.some(q => q.x === p.x && q.y === p.y && (q.z ?? 0) === (p.z ?? 0))) {
        points.push({ ...p, name: p.name ?? { zh: '信标', en: 'Beacon' } })
      }
    }
    const layerId = z => 'atlas-' + index + '-' + z
    const tabs = map.layers.map(({ z }) =>
      `<input class="atlas-radio level-${z}" type="radio" name="atlas-plane" id="${layerId(z)}" ${z === start ? 'checked' : ''}>
      <label class="atlas-tab" for="${layerId(z)}">${icon(['surface', 'cave', 'sky'][z])}${realm[z]}</label>`)
    const layers = map.layers.map(layer => {
      const { z } = layer
      const here = p => (p.z ?? 0) === z
      const location = p => pin(layer, p)
      const leaders = map.spawns.filter(u => here(u) && u.type === 'leader')
      const bases = leaders.map(u =>
        `<span class="atlas-pin ${u.side ? 'foe' : 'ally'}" style="${location(u)}" title="${u.side ? T('敌方主堡', 'Enemy keep') : T('我方主堡', 'Home keep')} · ${place(u)}">${icon('flag')}</span>`)
      const portals = [], occupied = leaders.slice()
      for (const { a, b, kind } of map.portals) {
        if (!here(a) && !here(b)) continue
        const [p, q] = here(a) ? [a, b] : [b, a]
        occupied.push(p)
        const hint = `${gates[kind]} · ${place(p)} → ${realm[q.z]} · ${place(q)}`
        portals.push(`<label class="atlas-pin passage" for="${layerId(q.z)}" style="${location(p)}" title="${hint}" aria-label="${hint}">${icon('portal')}</label>`)
      }
      const keys = [], markers = []
      for (const [i, p] of points.entries()) {
        if (!here(p)) continue
        const detail = `${L(p.name)} · ${place(p)}`
        const offset = occupied.some(q => p.x === q.x && p.y === q.y)
        markers.push(`<span class="atlas-pin position${offset ? ' shifted' : ''}" style="${location(p)}" title="${detail}">${i + 1}</span>`)
        keys.push(`<span><b>${i + 1}</b>${L(p.name)} <small>${place(p)}</small></span>`)
      }
      const legend = [
        leaders.some(u => !u.side) && `<span class="ally">${icon('flag')}${T('我方主堡', 'Home')}</span>`,
        leaders.some(u => u.side) && `<span class="foe">${icon('flag')}${T('敌方主堡', 'Enemy')}</span>`,
        layer.tiles.some(row => row.includes('v')) && `<span class="village">${icon('home')}${T('村庄', 'Village')}</span>`,
        portals.length && `<span class="passage">${icon('portal')}${T('点通道切层', 'Tap gates to switch')}</span>`,
      ].filter(Boolean).join('')
      return `<div class="atlas-layer plane-${z}">
        <div class="atlas-raster">
          <img src="${miniature(map, index, layer)}" alt="${L(map.title)} · ${realm[z]} · ${layer.w} × ${layer.h}">
          ${bases.join('')}${portals.join('')}${markers.join('')}
        </div>
        <div class="atlas-legend">${legend}</div>
        ${keys.length ? `<div class="atlas-key">${keys.join('')}</div>` : ''}
      </div>`
    })
    return `<div class="atlas-survey">${tabs.join('')}${layers.join('')}</div>`
  }

  const scale = (ui, ch) => `${ch.w} × ${ch.h} · ${ch.limit} ${ui.T('回合', 'rounds')}`
  function difficultySummary({T},map,difficulty) {
    const elite=map.spawns.filter(u=>u.side&&u.branch).length
    const detail=map.rules?
      (M.battle(map)?T('敌方开局 ','Rivals start with ')+map.spawns.filter(u=>u.side&&!u.guard).length+T(' 队',' units'):''):
      T('敌军招募上限 ','Enemy army cap ')+(map.enemyLimit??4)
    return [map.limit+T(' 回合',' rounds'),M.battle(map)?T('起始 ','Start ')+map.gold[0]+T(' 金',' gold'):'',
      detail,elite?T('精锐 ','Elite ')+elite:'',map.rules?.puzzle?T(['基础机关','进阶机关','复杂机关'],['Simple puzzles','Intermediate puzzles','Advanced puzzles'])[difficulty]:''].filter(Boolean).join(' · ')
  }
  function approach(ui, ch) {
    const { T, L, icon } = ui
    return ch.routes ? `<div class="atlas-route"><b>${icon('move')}${T('行军建议', 'Approach')}</b><p>${L(ch.routes)}</p></div>` : ''
  }
  function chapterBrief(ui, map) {
    const { T, icon } = ui
    const index = ui.s?.chapter??M.chapters.indexOf(map)
    const start = home(map)
    return `<div class="atlas-brief">
      ${survey(ui, map, index)}
      <div class="atlas-order">
        <b>${icon('flag')}${tag(ui, map)}</b>
        <small>${scale(ui, map)}</small>
        <small>${T('出发地', 'Start')} · ${T(['地表', '地下', '天空'], ['Surface', 'Depths', 'Sky'])[start]}</small>
        ${approach(ui, map)}
      </div>
    </div>`
  }

  function showCampaign(ui, { main = true, trial = false, index, difficulty } = {}) {
    const { T, L, s, icon, btn, dialog } = ui
    const { chapters } = M
    let active = index ?? (s.config ? 0 : s.chapter)
    difficulty??=M.difficultyOf(s)
    const number = i => String(i + 1).padStart(2, '0')
    const tab = (ch, i) => `<div class="atlas-entry">
      <button data-atlas-preview="${i}" aria-pressed="${active === i}" title="${T('查看地图', 'Preview map')}">
        <span class="atlas-thumb"><b>${number(i)}</b></span>
        <span><b>${L(ch.title)}</b><small>${tag(ui, ch)}</small></span>
      </button>
      <button class="atlas-direct" data-do="trial:${i}" aria-label="${T('开始自由局', 'Play')} · ${L(ch.title)}" title="${T('开始自由局', 'Play')}">${icon('play')}</button>
    </div>`
    const resume = !main ? btn('campaign', icon('book') + T('返回主线战役', 'Resume campaign')) :
      trial ? btn('trial', icon('load') + T('继续上次自由局', 'Resume free play')) : ''
    const preview = () => {
      const ch = M.mapOf({chapter:active,difficulty})
      return `<div class="atlas-cover"><div>
          <small>${T('第 ', 'Chapter ')}${number(active)}${T(' 章', '')} · ${tag(ui, ch)}</small>
          <strong>${L(ch.title)}</strong><span>${scale(ui, ch)}</span>
        </div><div class="atlas-launch">
          <button class="btn gold" data-atlas-play>${icon('play')}${T('开始自由局', 'Start free play')}</button>
          <button class="btn" data-atlas-wards>${icon('shield')}${T('守护设置', 'Guard settings')}</button>
        </div></div>
        <div class="atlas-challenge">
          <div class="tabs">${M.difficultyNames(T).map((name,i)=>`<button class="btn ${difficulty===i?'chosen':''}" aria-pressed="${difficulty===i}" data-atlas-difficulty="${i}">${name}</button>`).join('')}</div>
          <small>${difficultySummary(ui,ch,difficulty)}</small>
        </div>
        <div class="atlas-goal">${icon('flag')}<b>${L(ch.goal)}</b></div>
        ${survey(ui, ch, active)}
        ${approach(ui, ch)}`
    }
    const notice = T('点章节看地图，点三角开始自由局。自由局单独存档，保留主线进度。',
      'Select a chapter to preview it or press ▶ to play. Free play has a separate save.')
    ui.box('chapters', T('自由选关', 'Choose a chapter'), `
      <div class="atlas-note"><span>${notice}</span>${resume}</div>
      <div class="atlas-browser">
        <nav class="atlas-entries" aria-label="${T('章节', 'Chapters')}">${chapters.map(tab).join('')}</nav>
        <div class="atlas-preview">${preview()}</div>
      </div>`)
    const pane = dialog.querySelector('.atlas-preview')
    const list = dialog.querySelector('.atlas-entries')
    const buttons = [...list.querySelectorAll('[data-atlas-preview]')]
    buttons.forEach((el, i) => styleChapter(el.querySelector('.atlas-thumb'), chapters[i], i))
    function highlight() {
      styleChapter(pane.querySelector('.atlas-cover'), chapters[active], active)
      buttons.forEach((el, i) => el.setAttribute('aria-pressed', String(i === active)))
      buttons[active].parentElement.scrollIntoView({ block: 'nearest', inline: 'center' })
    }
    highlight()
    ui.bind(e => {
      const pick=e.target.closest('[data-atlas-difficulty]')
      if(pick){
        e.stopPropagation()
        difficulty=Number(pick.dataset.atlasDifficulty)
        pane.innerHTML=preview()
        highlight()
        return
      }
      if (e.target.closest('[data-atlas-wards]')) {
        e.stopPropagation()
        const ch = chapters[active]
        M.showWardEditor(ui, active, {
          difficulty,
          back: () => showCampaign(ui, { main, trial, index: active, difficulty }),
          image: z => miniature(ch, active, ch.layers[z]),
          pin: p => pin(ch.layers[p.z ?? 0], p)
        })
        return
      }
      if (e.target.closest('[data-atlas-play]')) {
        e.stopPropagation()
        list.querySelector('[data-do="trial:' + active + '"]').click()
        return
      }
      const target = e.target.closest('[data-atlas-preview]')
      if (!target) return
      e.stopPropagation()
      const i = Number(target.dataset.atlasPreview)
      if (active === i) return
      active = i
      pane.innerHTML = preview()
      pane.scrollTop = 0
      highlight()
    })
  }
  Object.assign(M, { styleChapter, chapterBrief, showCampaign, difficultySummary })
})()
