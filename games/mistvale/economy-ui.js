// The realm ledger uses the same cost and eligibility checks as the simulation.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const same = (p, q) => q && q.x === p.x && q.y === p.y && (q.z ?? 0) === p.z
  const entries = Object.entries
  const button = (id, label, cls = '', disabled = false, pressed) =>
    `<button data-eco="${id}" class="${cls}" ${disabled ? 'disabled' : ''}${pressed == null ? '' : ' aria-pressed="' + pressed + '"'}>${label}</button>`
  // A tiny skyline in the city ledger. Towers, walls and roof colours reflect
  // the actual investment, even for an old save with no chosen route.
  function skyline(canvas, type, level) {
    const c = canvas.getContext('2d')
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const [roof, tile, trim] = ({
      citadel: ['#25416b', '#497cad', '#a6ebef'],
      haven: ['#245845', '#419963', '#c2ed8c'],
      guild: ['#8c3731', '#ce643b', '#facc67'],
    })[type] ?? ['#624767', '#956478', '#f5c382']
    const ink = '#302d44', wall = '#ebc690', shade = '#aa7770', sun = '#fff0b3'
    for (const [i, color] of ['#60749a', '#8f93ac', '#d09086', '#f6b376', '#ffda89'].entries()) rect(0, i * 8, 160, 8, color)
    for (let dy = -10; dy <= 10; dy++) {
      const r = Math.round(Math.sqrt(100 - dy * dy))
      rect(39 - r, 25 + dy, r * 2, 1, sun)
    }
    for (let i = 0; i < 13; i++) {
      const x = i * 59 % 150, y = i * 31 % 24 + 2
      rect(x, y, 8 + i, 1, '#ffdfb168')
      rect(x + 3, y - 1, i, 1, '#ffdfb163')
    }
    for (let x = 0; x < 160; x++) {
      const ridge = 28 + Math.floor(5 * Math.sin(x / 8) + 4 * Math.sin(x / 6) + 2 * Math.sin(x / 3))
      rect(x, ridge, 1, 43 - ridge, '#7f6780')
      const hill = 36 + Math.floor(4 * Math.sin(x / 11) + Math.cos(x))
      rect(x, hill, 1, 45 - hill, '#354d62')
    }
    rect(0, 45, 160, 19, '#32617a')
    for (let i = 0; i < 94; i++) {
      const x = i * 41 % 160
      rect(x, 45 + i * 13 % 19, 3 + i % 6, 1, x > 26 && x < 49 ? '#ebb975' : '#669398')
    }
    for (let i = 0; i < 8; i++) rect(20 + i * 6, 44 + i, 127 - 5 * i, 1, i < 4 ? '#567359' : '#213740')
    const tower = (x, y, w, h, flag) => {
      const b = y - h
      rect(x - w, b, 2 * w + 1, h, ink)
      rect(x - w + 1, b + 1, w, h - 2, wall)
      rect(x + 1, b + 1, w - 1, h - 2, shade)
      for (let j = b + 3; j < y - 2; j += 6) {
        rect(x - 2, j, 2, 3, ink)
        rect(x - 2, j + 1, 1, 2, sun)
        rect(x + 2, j, 1, 3, ink)
      }
      if (flag) {
        rect(x, b - w - 9, 1, 10, ink)
        rect(x + 1, b - w - 9, 8, 2, trim)
        rect(x + 1, b - w - 7, 6, 1, trim)
      }
      for (let j = 0; j <= w + 1; j++) {
        rect(x - j, b + j - w - 1, 2 * j + 1, 1, roof)
        rect(x - j, b + j - w - 1, j + 1, 1, tile)
      }
      rect(x - w - 1, b + 1, w * 2 + 3, 1, ink)
      rect(x - w, b, w + 1, 1, trim)
    }
    for (let i = 0; i < 5 + level; i++) tower(39 + 11 * i, 45, 5, 5 + i * 5 % 8)
    if (level >= 3) {
      tower(67, 44, 5, 18, true)
      tower(100, 44, 5, 16, true)
    }
    tower(84, 45, 8, 11 + level * 3, true)
    if (level === 4) {
      tower(77, 43, 4, 17)
      tower(91, 43, 4, 17)
    }
    if (level > 1) {
      rect(57, 38, 57, 10, ink)
      rect(58, 39, 55, 7, shade)
      for (let x = 58; x < 113; x += 5) rect(x, 37, 3, 3, wall)
      rect(80, 41, 8, 7, ink)
      rect(82, 40, 4, 1, ink)
      tower(58, 48, 5, 11)
      tower(111, 48, 5, 11)
    }
    for (let i = 0; i < 16; i++) {
      const x = i < 8 ? 17 + i * 4 : 120 + (i - 8) * 5
      for (let j = 0; j < 5; j++) rect(x - j, 35 + j * 2 + i % 4, 2 * j + 1, 3, i % 2 ? '#284951' : '#1a3940')
    }
  }
  function showEconomy(ui, tab = 'city', position, unitId = ui.selected?.id, amount = 1) {
    const { s, T, L, icon, portrait, token, dialog } = ui
    if (!s.eco) return
    const { recipes, courses, gearEffects, production, prices, quote, has, rankOf, invaded, siteLevel, capitalRank, keep } = M.economy
    const map = M.mapOf(s)
    const { plots } = map.economy
    const plans = M.ecoBuildings, troops = s.units.filter(u => !u.side)
    const unit = troops.find(u => u.id === unitId) || troops[0]
    const stock = { ...M.ecoStock(s, 0), gold: s.gold[0] }
    const income = { ...production(s, 0), gold: M.income(s, 0) }
    const names = { gold: { zh: '金币', en: 'Gold' }, ...M.ecoResourceNames }
    const glyph = type => type === 'gold' ? icon('gold') :
      `<canvas class="eco-glyph" data-glyph="${type}" width="24" height="24" aria-hidden="true"></canvas>`
    const place = p => T(['地表', '地下', '天空'], ['Surface', 'Depths', 'Sky'])[p.z ?? 0] + ` · ${p.x + 1},${p.y + 1}`
    const locations = []
    const locate = p => button('locate:' + (locations.push(p) - 1), icon('frame') + place(p), 'eco-locate')
    const resourceRow = (value, gain = false) => entries(value).map(([type, n]) =>
      `<span class="eco-price${gain ? ' gain' : stock[type] < n ? ' short' : ''}" title="${L(names[type])}" aria-label="${L(names[type])} ${n}">${glyph(type)}${gain ? '+' : ''}${n}</span>`).join('')
    const orders = new Map()
    const order = (action, label) => {
      const key = [action.op, action.type, action.index, action.branch].filter(v => v != null).join(':')
      orders.set(key, { kind: 'economy', ...action })
      return button(key, label, 'eco-order', s.side !== 0 || !quote(s, action))
    }
    const stores = entries(names).map(([type, name]) =>
      `<div>${glyph(type)}<div><small>${L(name)}</small><b>${stock[type]}</b><em>+${income[type]}</em></div></div>`).join('')
    const tabs = {
      city: T('建设', 'Build'), map: T('据点', 'Sites'), train: T('特训', 'Train'),
      craft: T('工坊', 'Craft'), trade: T('交易', 'Trade'),
    }
    const limit = map.rules?.city ? '/' + map.rules.buildings : ''
    const seat = s.eco.capitals?.[0], tier = M.capitalLevel(s), home = keep(s, 0)
    const title = L(capitalRank(s).name)
    const capitalLink = button('tab:capital',
      `<strong>${icon('town')}${T('主城', 'Capital')} · ${title}</strong><span>${tier}/4 ${tier === 4 ? icon('check') : icon('next')}</span>`,
      'eco-overview eco-hall', false, tab === 'capital')
    const current = s.eco.projects?.[0], level = M.projectLevel(s)
    const route = current?.type ?? map.rules?.project
    const progress = s.eco.projects ? button('tab:project',
      `<strong>${icon(route === 'trade' ? 'gold' : 'star')}${M.projects[route] ? L(M.projects[route].name) : T('选择工程路线', 'Choose a project')}</strong>
       <span>${level}/3 ${level === 3 ? icon('check') : icon('next')}</span>`,
      'eco-overview', false, tab === 'project') : ''
    const summary = `<div class="eco-stores">${stores}</div>
      <div class="eco-limit"><b>${T('本回合指令', 'Orders left')} ${2 - s.eco.used}/2</b>
      <span>${s.eco.built ? T('本回合已施工', 'Built this turn') : T('每回合可施工一次', 'One build or upgrade per turn')}</span>
      <b>${T('控制建筑', 'Held')} ${M.ecoCount(s, 0)}${limit}</b></div>
      <div class="eco-shortcuts">${capitalLink}${progress}</div>
      <nav class="eco-tabs">${entries(tabs).map(([key, label]) => button('tab:' + key, label, '', tab === key, tab === key)).join('')}</nav>`
    const info = line => `<p class="eco-info">${line}</p>`
    const grid = content => `<div class="eco-grid">${content}</div>`
    const numerals = ['', 'Ⅰ', 'Ⅱ', 'Ⅲ', 'Ⅳ']
    const deficit = cost => entries(cost).filter(([k, n]) => stock[k] < n)
      .map(([k, n]) => L(names[k]) + ' ' + (n - stock[k])).join(' · ')
    const shortage = cost => {
      const missing = deficit(cost)
      return missing ? `<small class="eco-alert">${T('还缺', 'Short by ')}${missing}</small>` : ''
    }
    const effects = ({ guard, damage, healing }) => [
      guard && T(`全军减伤 ${guard}%`, `Army takes ${guard}% less damage`),
      damage && T(`每击伤害 +${damage}`, `+${damage} damage per strike`),
      healing && T(`主动治疗 +${healing}`, `+${healing} HP per healing spell`),
    ].filter(Boolean).join(' · ')
    function capital() {
      const count = M.ecoCount(s, 0), rank = capitalRank(s)
      const badge = seat ? L(M.capitalPaths[seat.type].name) : T('未选路线', 'Choose a path')
      const cover = `<section class="eco-skyline">
        <div><small>${badge} · ${tier}/4</small><h3>${title}</h3>
        <div class="eco-yield">${resourceRow(rank.output, true)}${T('/回合', '/turn')}</div>
        ${effects(rank.bonus)}${locate(home)}</div>
        <canvas width="160" height="64" aria-hidden="true"></canvas></section>`
      const notice = info(T(
        '升级主城占用一次施工。二级选定路线后不可更改，二、三级主城分别解锁建筑三级和四级。保留基础木材和石料各 1，路线收益以当前等级为准。',
        'Upgrading uses one build. Tier II locks the path. Capital tiers II and III unlock building tiers III and IV. Each tier replaces the previous bonus. Base income of 1 wood and 1 stone remains.'))
      function stageCard(type, plan, n) {
        const { name, output, cost, need, bonus } = plan.stages[n - 2]
        const done = n <= tier, next = n === tier + 1
        const state = n < tier ? T('已建', 'Built') : done ? T('当前', 'Current') :
          next ? T('下一阶', 'Next') : T('待解锁', 'Later')
        const enough = count >= need
        const reason = invaded(s, home) ? T('主城被占，先夺回城堡', 'Reclaim your occupied keep') :
          s.eco.built ? T('本回合已施工', 'Built this turn') :
          s.eco.used >= 2 ? T('指令已用完', 'No orders left') : ''
        const orderButton = next ? order({ op: 'capital', type, level: n }, seat ? T('升级', 'Upgrade') : T('选定并升级', 'Choose & upgrade')) : ''
        return `<div class="eco-stage eco-tier${next ? ' active' : ''}">
          <div class="eco-head"><b>${numerals[n]} · ${L(name)}</b><small>${state}</small></div>
          <div class="eco-yield">${resourceRow(output, true)}${T('/回合', '/turn')}</div>
          ${effects(bonus) ? `<span>${effects(bonus)}</span>` : ''}
          ${done ? '' : `<small class="${enough ? 'eco-done' : 'eco-alert'}">${T('控制建筑', 'Buildings held')} ${count}/${need}</small>
            <div class="eco-cost">${T('费用', 'Cost')} ${resourceRow(cost)}</div>`}
          ${next ? shortage(cost) + (reason ? `<small>${reason}</small>` : '') + orderButton : ''}
          </div>`
      }
      const cards = seat
        ? [2, 3, 4].map(n => `<article class="eco-card">${stageCard(seat.type, M.capitalPaths[seat.type], n)}</article>`)
        : entries(M.capitalPaths).map(([type, plan]) => `<article class="eco-card">
          <strong>${L(plan.name)}</strong>${stageCard(type, plan, 2)}
          <details><summary>${T('预览 Ⅲ · Ⅳ 级', 'Preview tiers III and IV')}</summary>
            ${stageCard(type, plan, 3)}${stageCard(type, plan, 4)}
          </details></article>`)
      return cover + notice + `<div class="eco-districts">${cards.join('')}</div>`
    }
    const benefit = (type, branch) => ({
      mill: [T('提供建设与制作所需木材', 'Timber for building and crafting')],
      quarry: [T('积累石料，可升级开采金属', 'Stockpile stone or expand into mining')],
      market: [T('买入每份少花 1 金', 'Buy for 1 less gold per unit'), T('保留买入折扣', 'Keeps purchase discount'), T('买卖每份各优惠 1 金', 'Improve both prices by 1 gold')],
      forge: [T('制作旅风靴、披风，开放精炼', 'Boots, cloaks and gear tempering'), T('增设火晶石配方', 'Adds fire prisms'), T('增设回春铃配方', 'Adds verdant bells')],
      academy: [T('开放强健、疾行训练', 'Unlock vigor and stride'), T('连击 · 首项攻击多击一次', 'Flurry · +1 first attack strike'), T('凝神 · 所有攻击每击伤害 +2', 'Focus · +2 damage per strike')],
      sanctum: [T('制作红莓药水', 'Brew berry tonics'), T('增设疾风露配方', 'Adds wind dew'), T('增设勇气勋章配方', 'Adds valor medals')],
    })[type][branch] || ''
    function city() {
      const card = (p, index) => {
        const site = s.eco.sites[index], { type } = p, plan = plans[type]
        if (p.home !== 0 && site?.side !== 0) return ''
        const rank = site ? rankOf(site) : plan, occupied = site?.side > 0 || invaded(s, p), held = siteLevel(site)
        const line = (label, action, project) =>
          `<div class="eco-line"><div>${resourceRow(project.cost)}</div>${order(action, label)}</div>${shortage(project.cost)}`
        const main = `<div class="eco-head"><strong>${glyph(type)}${L(rank.name)} ${numerals[held]}</strong>${locate(p)}</div>
          <div class="eco-meter" aria-label="${held}/4">${[1, 2, 3, 4].map(n => `<i class="${held >= n ? 'full' : ''}"></i>`).join('')}</div>
          <div class="eco-yield">${resourceRow(rank.output, true)}<span>${benefit(type, site?.branch || 0)}</span></div>`
        let actions
        if (occupied) actions = `<small class="eco-alert">${T('敌军占领，派兵夺回此地。', 'Enemy held. Send a unit to reclaim this site.')}</small>`
        else if (!site) actions = line(T('建造', 'Build'), { op: 'build', type }, plan)
        else if (held === 4) actions = `<small class="eco-done">${icon('check')}${T('已达四级', 'Fully upgraded')}</small>`
        else {
          const choices = site.branch ? [site.branch] : [1, 2]
          actions = choices.map(branch => {
            const level = held + 1, choice = rankOf({ type, branch, level })
            const need = tier < held ? button('require:capital', icon('town') +
              T(`需要主城 ${numerals[held]} 级`, `Requires capital ${numerals[held]}`) + icon('next'), 'eco-locate') : ''
            return `<div class="eco-branch"><div class="eco-head"><b>${numerals[level]} · ${L(choice.name)}</b>
              <div>${resourceRow(choice.output, true)}</div></div>
              ${held === 1 ? benefit(type, branch) : ''}${need}
              ${line(T('升级', 'Upgrade'), { op: 'upgrade', type, index, branch, level }, choice)}</div>`
          }).join('')
        }
        return `<article class="eco-card${site && !occupied ? ' owned' : ''}">${main}${actions}</article>`
      }
      return info(T('绿色数字是每回合产量。二级选定分支后可升至四级，新产量替代旧产量。敌军占领会夺走整座建筑。',
        'Green figures show income per turn. Choose a permanent branch at tier II and expand to IV. New yields replace old ones. Enemies can capture upgraded buildings.')) +
        grid(plots.map(card).join(''))
    }
    function project() {
      const overview = info(T('开工即锁定路线。每回合可用一条指令推进一期，仍可施工。各期收益从下回合开始累加，建筑失守后仍保留。',
        'The first stage locks your route. Spend one order per turn to advance one stage, in addition to building. Benefits stack from your next turn and survive capture.'))
      const routes = entries(M.projects).sort(([a], [b]) => Number(b === route) - Number(a === route))
      return overview + grid(routes.map(([type, plan]) => {
        const locked = route !== 'either' && route !== type
        const done = current?.type === type ? level : 0
        const status = locked ? T('已锁定', 'Locked') : done + '/3'
        const stages = plan.stages.map(({ name, cost, output, need, heal }, i) => {
          const finished = i < done, active = !locked && done === i
          const ready = M.economy.projectReady(s, 0, type, i)
          const specialist = L(plans[need].name) + (i === 2 ? ' Ⅱ' : '')
          const requirement = T(`${specialist} 或任意 ${i + 2} 座建筑`, `${specialist} or ${i + 2} buildings`)
          const waiting = current?.round === s.round ? T('本回合已推进', 'Advanced this turn') :
            s.eco.used >= 2 ? T('本回合指令已用完', 'No orders left') : ''
          const action = active ? order({ op: 'project', type }, done ? T('推进', 'Advance') : T('开工', 'Start')) : ''
          return `<div class="eco-stage${active ? ' active' : ''}">
            <div class="eco-head"><b>${i + 1} · ${L(name)}</b>${finished ? icon('check') : ''}</div>
            <div class="eco-yield">${resourceRow(output, true)}${heal ? T('全军生命 +' + heal, 'All allies +' + heal + ' HP') : ''} ${T('/回合', '/turn')}</div>
            ${finished ? '' : `<small class="${ready ? 'eco-done' : 'eco-alert'}">${ready ? icon('check') : ''}${requirement}</small>`}
            <div class="eco-line"><div>${resourceRow(cost)}</div>${action}</div>
            ${active ? shortage(cost) : ''}
            ${active && waiting ? `<small>${waiting}</small>` : ''}</div>`
        }).join('')
        return `<article class="eco-card eco-route${locked ? ' locked' : ''}">
          <div class="eco-head"><strong>${icon(type === 'trade' ? 'gold' : 'star')}${L(plan.name)}</strong>${status}</div>
          ${stages}</article>`
      }).join(''))
    }
    function sites() {
      const markers = M.ecoMarkers(s).sort((a, b) => Number(!!same(b, position)) - Number(!!same(a, position)) || a.z - b.z)
      return info(T('派兵停在据点或建筑上即可占领。散落物资可拾取一次，每三回合随机补充。',
        'Stop on sites or buildings to claim them. Loose supplies refill at random locations every three rounds.')) +
        grid(markers.map(p => {
          const owner = p.kind === 'cache' ? T('拾取', 'Pickup') : p.side == null ? T('中立', 'Neutral') : L(M.armyNames[p.side])
          const gain = p.kind === 'building' ? rankOf(s.eco.sites[p.index]).output : { [p.type]: p.amount }
          return `<article class="eco-card${same(p, position) ? ' focused' : ''}"><div class="eco-head"><strong>${glyph(p.type)}${L(p.title)} ${numerals[p.level] || ''}</strong>${locate(p)}</div>
            <div class="eco-line"><b style="color:${M.colors[p.side] || 'inherit'}">${owner}</b><div>${resourceRow(gain, true)} ${p.kind === 'cache' ? '' : T('/回合', '/turn')}</div></div></article>`
        }).join(''))
    }
    function prerequisite(spec) {
      const { need, branch } = spec
      if (has(s, 0, need, branch)) return ''
      const name = L((branch ? plans[need].choices[branch - 1] : plans[need]).name)
      return `<small class="eco-alert">${T('需要', 'Requires ')}${name}</small>`
    }
    function train() {
      if (!unit) return ''
      const rank = M.stats(unit)
      const roster = troops.map(u => button('recipient:' + u.id,
        portrait(u) + `<small>${L(M.stats(u).name)}</small>`, '', false, unit === u)).join('')
      const cards = entries(courses).map(([type, course]) => {
        const chosen = unit.training?.[course.slot]
        const learned = chosen === type || (type === 'temper' && chosen)
        const note = learned ? `<small class="eco-done">${icon('check')}${T('已习得', 'Learned')}</small>` :
          chosen ? T('已选择另一项', 'Other path chosen') :
            type === 'temper' && !unit.gear ? T('请先穿戴装备', 'Equip an item first') : prerequisite(course)
        const detail = type === 'temper' && unit.gear ? L(gearEffects[unit.gear]) : L(course.effect)
        return `<article class="eco-card${learned ? ' owned' : ''}"><div class="eco-head"><strong>${L(course.name)}</strong>${note}</div>
          <div>${detail}</div><div class="eco-line"><div>${resourceRow(course.cost)}</div>${order({ op: 'train', type, id: unit.id }, T('特训', 'Train'))}</div></article>`
      }).join('')
      return info(s.config?.book ? T('每支部队可选一种属性、一项技能和一次精炼。领主和随行老兵保留训练，精炼效果随换装改变。',
        'Choose one attribute, skill and refinement per unit. Your lord and returning veterans keep training. Refinement follows gear swaps.') :
        T('每支部队可选一种属性、一项技能和一次精炼。本章有效，精炼效果随换装改变。',
        'Each unit gets one attribute, one skill and one gear refinement this chapter. Refinement follows gear swaps.')) +
        `<div class="eco-roster">${roster}</div><div class="eco-person"><strong>${L(rank.name)}</strong> HP ${unit.hp}/${rank.hp} · ${icon('move')} ${rank.mp} · ${icon('blade')} ${rank.attacks.map(a => a.damage + '×' + a.strikes).join(' / ')} ${locate(unit)}</div>` + grid(cards)
    }
    function craft() {
      return info(T('制作完成后放入背包，可分配给任意友军。升级建筑保留原有配方。',
        'Crafted items go to your bag for any ally. Upgraded buildings retain their original recipes.')) +
        grid(entries(recipes).map(([type, spec]) => {
          const item = M.items[type]
          return `<article class="eco-card"><div class="eco-head"><strong>${token(type)}${L(item.name)} ×${s.bag[type] || 0}</strong>${prerequisite(spec)}</div>
            <div>${L(item.desc)}</div><div class="eco-line"><div>${resourceRow(spec.cost)}</div>${order({ op: 'craft', type }, T('制作', 'Craft'))}</div></article>`
        }).join(''))
    }
    function trade() {
      return info(T('每笔交易消耗一条指令。建集市后买价降低，升级为交易所还可提高卖价。',
        'Each trade costs one order. A market lowers purchase prices. An exchange raises sale prices too.')) +
        `<div class="eco-amount">${T('每笔数量', 'Quantity')}${[1, 3, 5].map(n => button('amount:' + n, '×' + n, '', false, amount === n)).join('')}</div>` +
        entries(M.ecoResourceNames).map(([type, resource]) => {
          const { buy, sell } = prices(s, type, 0)
          return `<article class="eco-trade"><strong>${glyph(type)}${L(resource)}</strong>
            ${order({ op: 'buy', type, amount }, T('买入', 'Buy') + glyph('gold') + buy * amount)}
            ${order({ op: 'sell', type, amount }, T('卖出', 'Sell') + glyph('gold') + sell * amount)}</article>`
        }).join('')
    }
    const panel = { city, map: sites, craft, train, trade, project, capital }[tab]
    const offset = dialog.querySelector('.eco-roster')?.scrollLeft || 0
    ui.box('economy', T('领地经营', 'Realm management'), summary + panel())
    const cityscape = dialog.querySelector('.eco-skyline > canvas')
    if (cityscape) skyline(cityscape, seat?.type, tier)
    dialog.querySelectorAll('.eco-glyph').forEach(c => c.getContext('2d').drawImage(M.stamp(c.dataset.glyph), 0, 0))
    dialog.querySelectorAll('.token').forEach(c => M.drawLoot(c.getContext('2d'), c.dataset.item, 32, 32, 0))
    const strip = dialog.querySelector('.eco-roster')
    if (strip) {
      const chosen = strip.querySelector('[aria-pressed=true]')
      strip.scrollLeft = offset
      if (chosen && (chosen.offsetLeft < offset || chosen.offsetLeft + chosen.offsetWidth > offset + strip.clientWidth)) {
        strip.scrollLeft = chosen.offsetLeft - (strip.clientWidth - chosen.offsetWidth) / 2
      }
    }
    ui.bind(e => {
      const target = e.target.closest('[data-eco]')
      if (!target || target.disabled) return
      e.stopPropagation()
      const key = target.dataset.eco, [op, arg] = key.split(':')
      if (op === 'locate') return ui.locate(locations[+arg])
      if (op === 'tab' || op === 'require') {
        showEconomy(ui, arg, position, unit?.id, amount)
        dialog.scrollTop = 0
      } else if (op === 'recipient') showEconomy(ui, tab, position, +arg, amount)
      else if (op === 'amount') showEconomy(ui, tab, position, unit?.id, +arg)
      else if (orders.has(key)) {
        const scroll = dialog.scrollTop
        ui.act(orders.get(key), fresh => {
          showEconomy(fresh, tab, position, unit?.id, amount)
          fresh.dialog.scrollTop = scroll
        })
      }
    })
  }
  M.showEconomy = showEconomy
})()
