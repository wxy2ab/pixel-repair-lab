// The realm ledger uses the same cost and eligibility checks as the simulation.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const same = (p, q) => q && q.x === p.x && q.y === p.y && (q.z ?? 0) === (p.z ?? 0)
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
  function showEconomy(ui, tab = 'city', position = ui.selected, unitId = ui.selected?.id, amount = 1) {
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
    const known = p => M.explored?.(s, p) !== false
    const locate = p => known(p) ? button('locate:' + (locations.push(p) - 1), icon('frame') + place(p), 'eco-locate') : ''
    const resourceRow = (value, gain = false) => entries(value).map(([type, n]) =>
      `<span class="eco-price${gain ? ' gain' : stock[type] < n ? ' short' : ''}" title="${L(names[type])}" aria-label="${L(names[type])} ${n}">${glyph(type)}${gain ? '+' : ''}${n}</span>`).join('')
    const limits = M.townLimits?.(s) ?? {}, counts = M.townCounts?.(s) ?? {}
    const categories = {
      actions: T('经营总计', 'Total'), build: T('建设与升级', 'Build & upgrade'), train: T('特训', 'Train'),
      craft: T('制作', 'Craft'), trade: T('买卖', 'Trade'), project: T('工程', 'Projects'),
    }
    const capped = Object.keys(categories).filter(key => limits[key] > 0 && (key !== 'project' || s.eco.projects))
    const allowance = capped.length ? `<span>${T('本回合剩余', 'Left this turn')}</span>` + capped.map(key => {
      const left = Math.max(0, limits[key] - (counts[key] ?? 0))
      return `<span class="eco-quota${left ? '' : ' spent'}">${categories[key]} <b>${left}/${limits[key]}</b></span>`
    }).join('') : `<span class="eco-unlimited">${T('本回合经营不限次', 'Unlimited actions this turn')}</span>`
    let blocked
    const orders = new Map()
    const order = (action, label) => {
      const key = [action.op, action.type, action.index, action.branch, action.x, action.y, action.z]
        .filter(v => v != null).join(':')
      const reason = M.townBlocked?.(s, action.op)
      blocked ??= reason
      orders.set(key, { kind: 'economy', ...action })
      return button(key, label, 'eco-order', s.side !== 0 || !!reason || !quote(s, action))
    }
    const stores = entries(names).map(([type, name]) =>
      `<div>${glyph(type)}<div><small>${L(name)}</small><b>${stock[type]}</b><em>+${income[type]}</em></div></div>`).join('')
    const tabs = {
      city: T('建设', 'Build'), map: T('据点', 'Sites'), train: T('特训', 'Train'),
      craft: T('工坊', 'Craft'), trade: T('交易', 'Trade'),
    }
    const goal = map.rules?.city ? '/' + map.rules.buildings : ''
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
    const largeStock = Object.values(stock).some(n => n >= 10000000)
    const summary = () => `<div class="eco-stores"${largeStock ? ' data-large' : ''}>${stores}</div>
      <div class="eco-limit">${allowance}
      <b>${T('控制建筑', 'Buildings held')} ${M.ecoCount(s, 0)}${goal}</b></div>
      <div class="eco-shortcuts">${capitalLink}${progress}</div>
      <nav class="eco-tabs">${entries(tabs).map(([key, label]) => button('tab:' + key, label, '', tab === key, tab === key)).join('')}
      ${blocked ? `<div class="eco-blocked" role="status">${icon('info')}${categories[blocked]} · ${T('本回合次数已用完', 'Turn limit reached')}</div>` : ''}</nav>`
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
        '二级选定路线后不可更改。主城二、三级分别解锁建筑三级和四级。保留基础木材和石料各 1，路线收益按当前等级计算。',
        'Tier II locks your path. Capital tiers II and III unlock building tiers III and IV. Each tier replaces the previous bonus. Base income of 1 wood and 1 stone remains.'))
      function stageCard(type, plan, n) {
        const { name, output, cost, need, bonus } = plan.stages[n - 2]
        const done = n <= tier, next = n === tier + 1
        const state = n < tier ? T('已建', 'Built') : done ? T('当前', 'Current') :
          next ? T('下一阶', 'Next') : T('待解锁', 'Later')
        const enough = count >= need
        const reason = invaded(s, home) ? T('主城被占，先夺回城堡', 'Reclaim your occupied keep') : ''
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
    const benefit = (type, branch, level = 2) => {
      if (type === 'hall') {
        const discount = M.economy.hallDiscount({ branch, level })
        return discount ? T(`每位英雄少付 ${discount} 金`, `Save ${discount} gold per hire`)
          : T(`解锁英雄招募 · ${M.heroCount} 种模板`, `Unlock hiring from ${M.heroCount} templates`)
      }
      return ({
      mill: [T('提供建设与制作所需木材', 'Timber for building and crafting')],
      quarry: [T('积累石料，可升级开采金属', 'Stockpile stone or expand into mining')],
      market: [T('买入每份少花 1 金', 'Buy for 1 less gold per unit'), T('保留买入折扣', 'Keeps purchase discount'), T('买卖每份各优惠 1 金', 'Improve both prices by 1 gold')],
      forge: [T('制作旅风靴、披风，开放精炼', 'Boots, cloaks and gear tempering'), T('增设火晶石配方', 'Adds fire prisms'), T('增设回春铃配方', 'Adds verdant bells')],
      academy: [T('开放强健、疾行训练', 'Unlock vigor and stride'), T('连击 · 首项攻击多击一次', 'Flurry · +1 first attack strike'), T('凝神 · 所有攻击每击伤害 +2', 'Focus · +2 damage per strike')],
      sanctum: [T('制作红莓药水', 'Brew berry tonics'), T('增设疾风露配方', 'Adds wind dew'), T('增设勇气勋章配方', 'Adds valor medals')],
      armory: [T('打造英雄与领主专属装备', 'Forge exclusive gear for heroes and lords'),
        T('烈日长枪 · 四级解锁狮心战甲', 'Sun lance · Lionheart plate at IV'),
        T('皓月圣盾 · 四级解锁星幕法袍', 'Moonlit aegis · Starveil robe at IV')],
      })[type][branch] || ''
    }
    const unlock = (type, branch, level) => {
      if (type === 'hall') return benefit(type, branch, level)
      const key = Object.keys(recipes).find(k => recipes[k].need === type && recipes[k].branch === branch && recipes[k].level === level)
      return key ? `<small class="eco-unlock">${icon('star')}${T('解锁配方', 'Unlocks')} · ${L(M.items[key].name)}</small>` : ''
    }
    function city() {
      const card = (p, index) => {
        const site = s.eco.sites[index], { type } = p, plan = plans[type]
        if (p.home !== 0 && site?.side !== 0) return ''
        const rank = site ? rankOf(site) : plan, occupied = site?.side > 0 || invaded(s, p), held = siteLevel(site)
        const line = (label, action, project) =>
          `<div class="eco-line"><div>${resourceRow(project.cost)}</div>${order(action, label)}</div>${shortage(project.cost)}`
        const main = `<div class="eco-head"><strong>${glyph(type)}${L(rank.name)} ${numerals[held]}</strong>${locate(p)}</div>
          <div class="eco-meter" aria-label="${held}/4">${[1, 2, 3, 4].map(n => `<i class="${held >= n ? 'full' : ''}"></i>`).join('')}</div>
          <div class="eco-yield">${resourceRow(rank.output, true)}<span>${benefit(type, site?.branch || 0, held)}</span></div>`
        const shortcut = !site || occupied ? '' : type === 'hall'
          ? button('heroes:hire', icon('crown') + T('招募英雄', 'Hire heroes') + icon('next'), 'eco-hero-link')
          : type === 'armory' ? button('heroes:craft', icon('blade') + T('打造英雄装备', 'Forge hero gear') + icon('next'), 'eco-hero-link') : ''
        let actions
        if (occupied) actions = `<small class="eco-alert">${T('敌军占领，派兵夺回此地。', 'Enemy held. Send a unit to reclaim this site.')}</small>`
        else if (M.economy.uncollected(s, p)) actions = `<small class="eco-alert">${T('先拾取此地的散落物资。', 'Collect the supplies on this plot first.')}</small>`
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
              ${held === 1 ? benefit(type, branch) : unlock(type, branch, level)}${need}
              ${line(T('升级', 'Upgrade'), { op: 'upgrade', type, index, branch, level }, choice)}</div>`
          }).join('')
        }
        return `<article class="eco-card${site && !occupied ? ' owned' : ''}" data-plan="${type}">${main}${shortcut}${actions}</article>`
      }
      const heroSite = p => p.type === 'hall' || p.type === 'armory'
      const cards = plots.map(card)
      const district = hero => grid(cards.filter((_, i) => heroSite(plots[i]) === hero).join(''))
      return info(T('绿色数字是每回合产量。二级选定分支后可升至四级，新产量替代旧产量。在「据点」升级防御。建筑易主后回到一级，分支和防御清空。',
        'Green figures show income per turn. Choose a branch at tier II and expand to IV. New yields replace old ones. Add defenses under Sites. Captured buildings return to tier I and lose their branch and defenses.')) +
        district(true) + district(false)
    }
    function project() {
      const overview = info(T('开工即锁定路线。满足各期条件后可依次推进。从下回合起累加各期收益，完成的工程不受建筑易主影响。',
        'The first stage locks your route. Meet each stage’s requirements to advance. Benefits stack from your next turn. Losing a building does not undo completed stages.'))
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
          const action = active ? order({ op: 'project', type }, done ? T('推进', 'Advance') : T('开工', 'Start')) : ''
          return `<div class="eco-stage${active ? ' active' : ''}">
            <div class="eco-head"><b>${i + 1} · ${L(name)}</b>${finished ? icon('check') : ''}</div>
            <div class="eco-yield">${resourceRow(output, true)}${heal ? T('全军生命 +' + heal, 'All allies +' + heal + ' HP') : ''} ${T('/回合', '/turn')}</div>
            ${finished ? '' : `<small class="${ready ? 'eco-done' : 'eco-alert'}">${ready ? icon('check') : ''}${requirement}</small>`}
            <div class="eco-line"><div>${resourceRow(cost)}</div>${action}</div>
            ${active ? shortage(cost) : ''}</div>`
        }).join('')
        return `<article class="eco-card eco-route${locked ? ' locked' : ''}">
          <div class="eco-head"><strong>${icon(type === 'trade' ? 'gold' : 'star')}${L(plan.name)}</strong>${status}</div>
          ${stages}</article>`
      }).join(''))
    }
    function defenses(p) {
      const level = M.fortLevel(s, p)
      const rank = M.fortRanks[level], next = M.fortRanks[level + 1]
      const counter = T('反击伤害', 'Counter damage')
      const status = `<div class="eco-head eco-fort-rank">
        <b>${icon('shield')}${T('防御', 'Defense')} ${level}/3 · ${L(rank.name)}</b>
        <span>${counter} <b>${rank.damage}</b></span></div>`
      let detail = ''
      if (p.side !== 0) {
        const covered = M.heroNear(s,'garr',p,2)
        const damage = covered ? Math.ceil(rank.damage/2) : rank.damage
        if (damage) detail = `<small class="eco-alert">${covered ? T('拆除陷阱 · ','Disarm traps · ') : ''}${T(`夺取需至少 ${damage + 1} 点生命或不死鸟之羽`,
          `Capture requires ${damage + 1} HP or a Phoenix Plume`)}</small>`
      } else if (!next) {
        detail = `<small class="eco-done">${icon('check')}${T('防御已满级', 'Fully fortified')}</small>`
      } else {
        const action = { op: 'fortify', type: p.kind, x: p.x, y: p.y, z: p.z ?? 0, level: level + 1 }
        detail = `<div class="eco-head"><small>${T('下一档', 'Next')} · ${L(next.name)}</small>
          <small>${counter} ${next.damage}</small></div>
          <div class="eco-line"><div class="eco-cost">${T('费用', 'Cost')} ${resourceRow(next.cost)}</div>
            ${order(action, T('升级防御', 'Fortify'))}</div>${shortage(next.cost)}`
      }
      return `<div class="eco-fort${level ? ' reinforced' : ''}">${status}${detail}</div>`
    }
    function sites() {
      const priority = p => same(p, position) ? 0 : p.side === 0 ? 1 : p.kind === 'cache' ? 4 : p.side == null ? 3 : 2
      const markers = M.townSites(s).filter(known).sort((a, b) => priority(a) - priority(b) || (a.z ?? 0) - (b.z ?? 0))
      return info(T('己方村庄、产地和已建建筑可升级防御。夺取时先承受固定反击伤害，存活才能占领。易主后防御清零，建筑回到一级并清除分支。散落物资每三回合随机补充。',
        'Fortify your villages, resource sites and buildings. A unit must survive fixed counter damage to capture a site. Capture clears defenses and resets buildings to tier I with no branch. Loose supplies refill every three rounds.')) +
        (s.fog ? info(T('只列出已探索的据点与物资。', 'Only discovered sites and supplies are listed.')) : '') +
        grid(markers.map(p => {
          const owner = p.kind === 'cache' ? T('拾取', 'Pickup') : p.side == null ? T('中立', 'Neutral') : ui.army(p.side)
          const gain = p.kind === 'building' ? rankOf(s.eco.sites[p.index]).output : { [p.type]: p.amount }
          const symbol = p.kind === 'village' ? icon('home') : glyph(p.type)
          return `<article class="eco-card eco-site${p.side === 0 ? ' owned' : ''}${same(p, position) ? ' focused' : ''}"
              data-site="${p.kind}:${p.x}:${p.y}:${p.z ?? 0}">
            <div class="eco-head"><strong>${symbol}${L(p.title)} ${numerals[p.level] || ''}</strong>${locate(p)}</div>
            <div class="eco-head"><b style="color:${M.colors[p.side] || 'inherit'}">${owner}</b>
              <div>${resourceRow(gain, true)} ${p.kind === 'cache' ? '' : T('/回合', '/turn')}</div></div>
            ${p.kind === 'cache' ? '' : defenses(p)}</article>`
        }).join(''))
    }
    function prerequisite(spec) {
      const { need, branch, level } = spec
      if (level) {
        const ready = has(s, 0, need, branch, level)
        const rank = rankOf({ type: need, branch, level })
        return `<small class="${ready ? 'eco-done' : 'eco-alert'}">${ready ? icon('check') : T('需要', 'Requires ')}${L(rank.name)} ${numerals[level]}</small>`
      }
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
        `<div class="eco-roster">${roster}</div>
        <div class="eco-person"><strong>${L(rank.name)}</strong>${locate(unit)}
          <div class="eco-stats"><span>HP ${unit.hp}/${rank.hp}</span><span>${icon('move')} ${rank.mp}</span>
            <span>${icon('blade')} ${rank.attacks.map(a => a.damage + '×' + a.strikes).join(' / ')}</span></div>
        </div>` + grid(cards)
    }
    function craft() {
      const card = ([type, spec]) => {
        const item = M.items[type]
        const tactic = M.gearTacticText(type)
        const route = spec.level && plans[spec.need].choices[spec.branch - 1]
        return `<article class="eco-card eco-recipe${item.heroOnly ? ' heroic' : route ? ' master' : ''}">
          <div class="eco-head"><strong>${token(type)}${L(item.name)} ×${s.bag[type] || 0}</strong>
          <small>${item.heroOnly ? T('英雄专属', 'Heroes only') : item.kind === 'equip' ? T('装备', 'Gear') : T('消耗品', 'Consumable')}</small></div>
          ${route && spec.level > 2 ? `<small class="eco-unlock">${L(plans[spec.need].name)} → ${L(route.name)} Ⅱ</small>` : ''}
          ${prerequisite(spec)}<div>${L(item.effect ?? item.desc)}</div>
          ${tactic ? `<div class="eco-done">${icon('blade')}<span>${L(tactic)}</span></div>` : ''}
          ${gearEffects[type] ? `<small>${T('精炼', 'Temper')} · ${L(gearEffects[type])}</small>` : ''}
          <div class="eco-line"><div>${resourceRow(spec.cost)}</div>${order({ op: 'craft', type }, T('制作', 'Craft'))}</div>
          ${shortage(spec.cost)}</article>`
      }
      const group = kind => grid(entries(recipes).filter(([, spec]) =>
        (spec.need === 'armory' ? 'hero' : spec.level ? 'master' : 'basic') === kind).map(card).join(''))
      const ready = has(s, 0, 'armory')
      const hero = `<div class="eco-recipe-title eco-hero-gear">${icon('crown')}${T('英雄铸坊', 'Hero armory')}
        ${ready ? button('heroes:bag', T('去背包装备', 'Equip from bag') + icon('next'), 'eco-locate')
          : button('require:city', T('前往建设', 'Build armory') + icon('next'), 'eco-locate')}</div>` +
        info(T('成品存入背包，仅英雄与领主可穿戴。二级选择烈日或皓月，四级解锁本分支的最终配方。',
          'Gear goes into the bag for heroes and lords. Choose Sun or Moon at tier II for a final recipe at tier IV.')) + group('hero')
      const regular = `<div class="eco-recipe-title eco-basic">${T('基础配方', 'Basic recipes')}</div>` +
        group('basic') + `<h3 class="eco-master">${icon('star')}${T('高阶配方', 'Masterwork recipes')}</h3>` + group('master')
      return `<div class="eco-recipe-nav">${button('jump:hero', icon('crown') + T('英雄装备', 'Hero gear'), 'eco-locate')}
        ${button('jump:basic', T('基础配方', 'Basic recipes'), 'eco-locate')}
        ${button('jump:master', T('高阶配方', 'Masterwork recipes'), 'eco-locate')}</div>` +
        (ready ? hero + regular : regular + hero)
    }
    function trade() {
      return info(T('建集市后买价降低，升级为交易所还可提高卖价。',
        'A market lowers purchase prices. An exchange raises sale prices too.') +
        (limits.actions || limits.trade ? T('买卖按笔计次，与数量无关。', ' Each purchase or sale counts once, regardless of quantity.') : '')) +
        `<div class="eco-amount">${T('每笔数量', 'Quantity')}${[1, 3, 5].map(n => button('amount:' + n, '×' + n, '', false, amount === n)).join('')}</div>` +
        entries(M.ecoResourceNames).map(([type, resource]) => {
          const { buy, sell } = prices(s, type, 0)
          return `<article class="eco-trade"><strong>${glyph(type)}${L(resource)}</strong>
            ${order({ op: 'buy', type, amount }, T('买入', 'Buy') + glyph('gold') + buy * amount)}
            ${order({ op: 'sell', type, amount }, T('卖出', 'Sell') + glyph('gold') + sell * amount)}</article>`
        }).join('')
    }
    // Collect a shared limit notice only for actions offered in this panel.
    const panel = { city, map: sites, craft, train, trade, project, capital }[tab]()
    const offset = dialog.querySelector('.eco-roster')?.scrollLeft || 0
    ui.box('economy', T('领地经营', 'Realm management'), summary() + panel)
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
      if (op === 'jump') return dialog.querySelector(arg === 'hero' ? '.eco-hero-gear' : '.eco-' + arg).scrollIntoView({ block: 'start' })
      if (op === 'heroes') {
        if (arg === 'hire') return M.showAcademy(ui, 'hire')
        if (arg === 'craft') {
          showEconomy(ui, 'craft', position, unit?.id)
          dialog.scrollTop = 0
          return
        }
        return ui.bag(M.heroInfo(unit) ? unit : troops.find(u => u.type === 'leader'))
      }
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
