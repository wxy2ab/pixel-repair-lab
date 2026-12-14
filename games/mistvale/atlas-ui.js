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
  function miniature(map, i, layer, fog) {
    // A partial survey must never read or populate the editor's full-map cache.
    if (!fog && cache.has(layer)) return cache.get(layer)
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
    ][z].map((color,j)=>{
      if(!map.bookId||z)return color
      const local={grove:['598c64','205643','82d36d','526b61','e4d6ac','158783','62f3cc','f9ce84'],
        forge:['a06145','563435','d18829','712f2b','ffc080','316c87','84e4fb','ffd785'],
        sky:['94ccda','454482','eecbf7','556baa','dcedff','3376cb','bbf8ff','ffedb8'],
        dusk:['786392','2f244f','7ac7b7','8a5a85','dec5bf','3b538d','72efdd','ffca8e']}[map.bookId][j]
      return '#'+[0,2,4].map(k=>Math.round(.64*parseInt(color.slice(k+1,k+3),16)+.36*parseInt(local.slice(k,k+2),16)).toString(16).padStart(2,'0')).join('')
    })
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
    rect(0, 0, width, height, fog ? '#1b2b3c' : z ? rock : land)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      if (fog?.[y*w+x]) continue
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
        if (fog?.[v*w+u] || !'rbcvk'.includes(tiles[v]?.[u])) continue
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
    if (fog) return image
    if (cache.size >= 9) cache.delete(cache.keys().next().value)
    cache.set(layer, image)
    return image
  }
  // These two overlays describe the opening position. Switching them changes
  // only the preview, without starting a game, spawning enemies or rolling loot.
  function overlays(ui, map, layer, known) {
    const { T, L } = ui
    const here = p => (p.z ?? 0) === layer.z && known(p)
    const force = (ui.openingArmy ?? map.spawns).filter(here)
    const own = force.filter(u => !u.side).map(M.stats)
    const counterHint = enemy => {
      // This compares troop types only. Distance and terrain depend on the
      // final position and are included in the in-game formation planner.
      let best = 0, hint = ''
      for (const rank of own) for (const attack of rank.attacks) {
        const bonus = M.matchup(attack, enemy)
        if (bonus <= best) continue
        best = bonus
        hint = T(' · 克制招式 ', ' · Counter ') + L(rank.name) + ' · ' + L(attack.name) + ' +' + bonus + '%'
      }
      return hint
    }
    const modes = {
      goals: T('目标', 'Objectives'),
      army: T('开局兵力', 'Deployment'),
      stock: T('道具与产地', 'Supplies')
    }
    const groups = [
      ['army', 'ally', T('我方', 'Allies'), force.filter(u => !u.side)],
      ['army', 'foe', T('敌方', 'Foes'), force.filter(u => u.side)],
      ['stock', 'loot', T('道具', 'Items'), map.loot.filter(here)],
      ['stock', 'source', T('固定产地', 'Deposits'), (map.economy?.sources ?? []).filter(here)]
    ]
    const pins = [], legends = []
    const occupied = new Set()
    for (const [mode, group, title, points] of groups) {
      if (!points.length) continue
      occupied.add(mode)
      const entries = new Map()
      for (const p of points) {
        const name = mode === 'army' ? L(M.stats(p).name) :
          p.item ? L(M.items[p.item].name) : L(M.ecoResourceNames[p.type])
        if (!entries.has(name)) entries.set(name, [])
        entries.get(name).push(p)
      }
      const keys = []
      for (const [name, units] of entries) {
        const slot = keys.length
        const code = group === 'ally' || group === 'loot' ? slot + 1 : String.fromCharCode(65 + slot)
        const id = group + '-' + slot
        const coords = p => `(${p.x + 1}, ${p.y + 1})`
        const p = units[0]
        const detail = mode === 'army' ? L(M.roles[M.formation(p)]) :
          p.item ? L(M.items[p.item].desc) : T('占领后每回合产出', 'Capture for income each turn')
        for (const point of units) {
          const hint = `${title} · ${name} · ${coords(point)}`
          pins.push(`<button class="atlas-signal ${group}" type="button" data-intel="${id}" data-view="${mode}"
            style="${pin(layer, point)}" title="${hint}" aria-label="${hint}">${code}</button>`)
        }
        const hint = name + ' · ' + detail + (group === 'foe' ? counterHint(p) : '') + '　' + units.map(coords).join(' / ')
        keys.push(`<button type="button" data-intel="${id}" aria-pressed="false" title="${hint}">
            <b class="${group}">${code}</b>${name}${units.length > 1 ? ' ×' + units.length : ''}</button>`)
      }
      legends.push(`<div class="atlas-roster" data-view="${mode}"><strong>${title} ${points.length}</strong>${keys.join('')}</div>`)
    }
    const options = Object.entries(modes).filter(([mode]) => mode === 'goals' || occupied.has(mode))
    const tabs = options.map(([mode, label]) => `<button type="button" data-survey="${mode}" aria-pressed="${mode === 'goals'}">${label}</button>`)
    const instructions = T('点图例查看位置和详情。', 'Select a key to see locations and details.')
    return {
      tabs: tabs.length < 2 ? '' : `<div class="atlas-modes">${tabs.join('')}</div>`,
      pins: pins.join(''),
      legends: `<div class="atlas-readout" aria-live="polite" data-empty="${instructions}">${instructions}</div>` + legends.join('')
    }
  }
  function surveyClick(button) {
    const panel = button.closest('.atlas-layer')
    const mode = button.dataset.survey
    if (mode) {
      panel.dataset.view = mode
      for (const tab of panel.querySelectorAll('[data-survey]')) tab.setAttribute('aria-pressed', String(tab === button))
    }
    const key = button.dataset.intel
    const selected = key && panel.dataset.key !== key ? key : ''
    panel.dataset.key = selected
    const readout = panel.querySelector('.atlas-readout')
    readout.textContent = readout.dataset.empty
    for (const item of panel.querySelectorAll('[data-intel]')) {
      const match = item.dataset.intel === selected
      if (item.classList.contains('atlas-signal')) {
        item.classList.toggle('dim', !!selected && !match)
        item.classList.toggle('lit', match)
      } else {
        item.setAttribute('aria-pressed', String(match))
        if (match) readout.textContent = item.title
      }
    }
  }
  function survey(ui, map, index, state = M.fogPreview?.(map), post) {
    const { T, L, icon } = ui
    const known = p => !state?.fog || M.explored?.(state,p) !== false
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
    const planes = M.realms(map)
    const tabs = planes.length < 2 ? [] : planes.map(z =>
      `<input class="atlas-radio level-${z}" type="radio" name="atlas-plane" id="${layerId(z)}" ${z === start ? 'checked' : ''}>
      <label class="atlas-tab" for="${layerId(z)}">${icon(['surface', 'cave', 'sky'][z])}${realm[z]}</label>`)
    const layers = planes.map(z => {
      const layer = map.layers[z]
      const mask = state?.fog && M.fogMap?.(state,z)
      const fog = mask?.includes(1) ? mask : null
      const notes = overlays(ui, map, layer, known)
      const here = p => (p.z ?? 0) === z
      const location = p => pin(layer, p)
      const leaders = map.spawns.filter(u => here(u) && u.type === 'leader' && known(u))
      const bases = leaders.map(u =>
        `<span class="atlas-pin ${u.side ? 'foe' : 'ally'}" style="${location(u)}" title="${u.side ? T('敌方主堡', 'Enemy keep') : T('我方主堡', 'Home keep')} · ${place(u)}">${icon('flag')}</span>`)
      const portals = [], routes = new Set(), occupied = leaders.slice()
      for (const { a, b, kind } of map.portals) {
        if (!here(a) && !here(b)) continue
        const [p, q] = here(a) ? [a, b] : [b, a]
        if (!known(p)) {
          routes.add(`<label class="atlas-pin passage" for="${layerId(q.z)}">${icon('portal')}${gates[kind]} → ${realm[q.z]}</label>`)
          continue
        }
        occupied.push(p)
        const hint = `${gates[kind]} · ${place(p)} → ${realm[q.z]}` + (known(q) ? ' · ' + place(q) : '')
        portals.push(`<label class="atlas-pin passage" for="${layerId(q.z)}" style="${location(p)}" title="${hint}" aria-label="${hint}">${icon('portal')}</label>`)
      }
      const keys = [], markers = []
      if (post && here(post) && known(post)) {
        markers.push(`<span class="atlas-pin pact-post" style="${location(post)}" title="${L(M.creatures[post.type].name)}">${icon('shield')}</span>`)
      }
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
        layer.tiles.some((row,y) => [...row].some((tile,x) => tile === 'v' && !fog?.[y*layer.w+x])) && `<span class="village">${icon('home')}${T('村庄', 'Village')}</span>`,
        portals.length && `<span class="passage">${icon('portal')}${T('点通道切层', 'Tap gates to switch')}</span>`,
        ...routes,
        fog && `<span>${T('暗处尚未探索', 'Dark areas are unexplored')}</span>`,
      ].filter(Boolean).join('')
      return `<div class="atlas-layer plane-${z}" data-view="goals">
        ${notes.tabs}
        <div class="atlas-raster">
          <img src="${miniature(map, index, layer, fog)}" alt="${L(map.title)} · ${realm[z]} · ${layer.w} × ${layer.h}">
          ${bases.join('')}${portals.join('')}${markers.join('')}${notes.pins}
        </div>
        <div class="atlas-legend">${legend}</div>
        ${keys.length ? `<div class="atlas-key">${keys.join('')}</div>` : ''}
        ${notes.legends}
      </div>`
    })
    return `<div class="atlas-survey" style="--realms:${planes.length}">${tabs.join('')}${layers.join('')}</div>`
  }

  const scale = (ui, ch) => `${ch.w} × ${ch.h} · ${ch.limit} ${ui.T('回合', 'rounds')}`
  function difficultySummary({T},map,difficulty) {
    const fog=M.fogRules?.(map)
    const elite=!fog&&map.spawns.filter(u=>u.side&&u.branch).length
    const detail=map.rules?
      (M.battle(map)&&!fog?T('敌方开局 ','Rivals start with ')+map.spawns.filter(u=>u.side&&!u.guard).length+T(' 队',' units'):''):
      T('敌军招募上限 ','Enemy army cap ')+(map.enemyLimit??4)
    return [map.limit+T(' 回合',' rounds'),M.battle(map)?T('起始 ','Start ')+map.gold[0]+T(' 金',' gold'):'',
      map.fieldCap ? T('我军招募上限 ','Our army cap ') + map.fieldCap : '',
      detail,elite?T('精锐 ','Elite ')+elite:'',fog?T('探索迷雾','Fog of war'):'',map.rules?.puzzle?T(['基础机关','进阶机关','复杂机关'],['Simple puzzles','Intermediate puzzles','Advanced puzzles'])[difficulty]:''].filter(Boolean).join(' · ')
  }
  function approach(ui, ch, briefing) {
    const { T, L, icon } = ui
    const strategic = ['watch','foundry','trade'].includes(ch.front)
    const headline = strategic ? T('经营与守备', 'Supply and defense') : T('地形与布阵', 'Terrain and tactics')
    const hint=(!briefing || ui.s?.fog) && M.chapterFog?.(ch)?.hint
    return ch.routes ? `<div class="atlas-route"><b>${icon(strategic?'town':'move')}${headline}</b><p>${L(ch.routes)}</p>
      ${hint?`<b>${icon('map')}${T('侦察建议','Scouting')}</b><p>${L(hint)}</p>`:''}</div>` : ''
  }
  function tideGuide({ T }, round=0) {
    return `<div class="tide-guide">
      <div class="${round%2?'current':''}"><b>${T('奇数回合 · 退潮', 'Odd rounds · Low tide')}</b>${T('陆军过浅水每格耗 1 点，不能停留。','Land troops cross shallows for 1 move per hex but cannot stop there.')}</div>
      <div class="${round&&!(round%2)?'current':''}"><b>${T('偶数回合 · 涨潮', 'Even rounds · High tide')}</b>${T('海族在水上或桥上普攻伤害 +20%。','Tidekin strikes from water or bridges deal +20% damage.')}</div>
    </div>`
  }
  function chapterBrief(ui, map) {
    const { T, icon } = ui
    const index = ui.s?.chapter??M.chapters.indexOf(map)
    const start = home(map)
    return `<div class="atlas-brief">
      ${survey(ui, map, index, ui.s)}
      <div class="atlas-order">
        <b>${icon('flag')}${tag(ui, map)}</b>
        <small>${scale(ui, map)}</small>
        ${M.realms(map).length > 1 ? `<small>${T('出发地', 'Start')} · ${T(['地表', '地下', '天空'], ['Surface', 'Depths', 'Sky'])[start]}</small>` : ''}
        ${map.fieldCap ? `<small class="atlas-limit">${T('我军开局编制 ', 'Starting army ')}${(ui.openingArmy??map.spawns).filter(u=>!u.side).length}/${map.fieldCap} · ${T('领主和老兵占编制，收服可超编。','The lord and veterans count. Bound guardians may exceed the cap.')}</small>` : ''}
        ${map.mission==='tide'?tideGuide(ui,ui.s?.round):''}
        ${map.bookId?M.bookGuide(ui,M.books[map.bookId]):''}
        ${approach(ui, map, true)}
      </div>
    </div>`
  }

  function showCampaign(ui, { main = true, trial = false, index, difficulty, campaign } = {}) {
    const { T, L, s, icon, btn, dialog } = ui
    const sea = campaign==='tide'
    const book=M.books[campaign]
    const chapters = book?book.chapters:sea ? M.tideChapters : M.chapters
    const play = book?'bookTrial:'+campaign:sea ? 'tideTrial' : 'trial'
    let active = index ?? (s.config || campaign!==s.campaign ? 0 : s.chapter)
    difficulty??=M.difficultyOf(s)
    const number = i => String(i + 1).padStart(2, '0')
    function pactLabel(chapter){
      const plan=M.pactPlan?.({chapter,campaign,atlas:3})
      if(!plan)return ''
      return `<small class="atlas-pact-label">${icon('star')}${T('支线','Pact')} · ${L(M.neutralClan(plan).name)}</small>`
    }
    const tab = (ch, i) => `<div class="atlas-entry">
      <button data-atlas-preview="${i}" aria-pressed="${active === i}" title="${T('查看地图', 'Preview map')}">
        <span class="atlas-thumb"><b>${number(i)}</b></span>
        <span><b>${L(ch.title)}</b><small>${tag(ui, ch)}</small>${pactLabel(i)}</span>
      </button>
      <button class="atlas-direct" data-do="${play}:${i}" aria-label="${T('开始自由局', 'Play')} · ${L(ch.title)}" title="${T('开始自由局', 'Play')}">${icon('play')}</button>
    </div>`
    const resume = !main ? btn('campaign', icon('book') + T('返回雾河主线', 'River campaign')) :
      trial ? btn(play, icon('load') + T('继续上次自由局', 'Resume free play')) : ''
    const preview = () => {
      const setup = { chapter: active, difficulty, campaign, atlas: 3 }
      const ch = M.mapOf(setup)
      const plan = M.pactPlan?.(setup), post = plan && M.pactPost(setup)
      const view = M.fogPreview?.(ch)
      const pact = plan && { ...plan, unit: post, visible: !!post && M.explored(view, post) }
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
        ${sea?tideGuide(ui):''}
        ${book?M.bookGuide(ui,book):''}
        ${survey(ui, ch, active, view, post)}
        ${M.pactPanel(ui, 'preview', pact)}
        ${approach(ui, ch)}`
    }
    const notice = T('点章节看地图，点三角开始自由局。自由局单独存档，保留主线进度。',
      'Select a chapter to preview it or press ▶ to play. Free play has a separate save.')
    ui.box('chapters', T('自由选关', 'Choose a chapter'), `
      <div class="atlas-campaigns">
        <button data-do="levels:river" aria-pressed="${!sea&&!book}">${icon('crown')}${T('雾河主线','The River War')}</button>
        <button data-do="levels:tide" aria-pressed="${sea}">${icon('moon')}${T('逆潮十二夜','Twelve Nights Against the Tide')}</button>
        ${Object.values(M.books).map(b=>`<button data-do="levels:${b.id}" aria-pressed="${book===b}">${icon(M.bookIcon(b))}${L(b.title)}</button>`).join('')}
      </div>
      <div class="atlas-note"><span>${notice}</span>${book?btn('chronicle:'+campaign,icon('book')+T('进入连战','Campaign')):sea?btn('tide',icon('book')+T('进入海族战役','Tidekin campaign')):btn('oldFord',icon('portal')+T('三界旧渡口 · 练习传送','Old ford · Practice travel'))}${resume}</div>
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
      const locate = e.target.closest('[data-atlas-pact]')
      if (locate) {
        e.stopPropagation()
        const z = Number(locate.dataset.atlasPact)
        const layer = pane.querySelector('.atlas-layer.plane-' + z)
        const marker = layer?.querySelector('.pact-post')
        if (!marker) return
        const radio = pane.querySelector('.atlas-radio.level-' + z)
        if (radio) radio.checked = true
        const goals = layer.querySelector('[data-survey="goals"]')
        if (goals) surveyClick(goals)
        marker.classList.add('shown')
        layer.querySelector('.atlas-raster').scrollIntoView({ block: 'center' })
        return
      }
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
          difficulty,campaign,
          back: () => showCampaign(ui, { main, trial, index: active, difficulty, campaign }),
          image: z => miniature(ch, active, ch.layers[z]),
          pin: p => pin(ch.layers[p.z ?? 0], p)
        })
        return
      }
      if (e.target.closest('[data-atlas-play]')) {
        e.stopPropagation()
        list.querySelector('[data-do="' + play + ':' + active + '"]').click()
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
  Object.assign(M, { styleChapter, chapterBrief, showCampaign, difficultySummary, surveyClick, tideGuide })
})()
