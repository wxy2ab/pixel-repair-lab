// This draft owns a fresh free-play state. Neither opening nor closing it
// touches the campaign, the existing free game or its random stream.
;(() => {
  'use strict'
  const M = globalThis.MV
  const kinds = { village: 'home', node: 'town', fragment: 'scroll', cache: 'bag', camp: 'shield' }
  const payment = ['gold', 'wood', 'stone', 'gem', 'metal', 'crystal']
  const same = (a, b) => a.kind === b.kind && a.x === b.x && a.y === b.y && (a.z ?? 0) === (b.z ?? 0)
  const coords = p => `${p.x + 1},${p.y + 1}`

  M.showWardEditor = function (ui, index, atlas) {
    const { T, L, dialog, icon, portrait } = ui
    const state = M.books[atlas.campaign]?M.startBook(atlas.campaign,index,atlas.difficulty):
      (atlas.campaign==='tide'?M.startTide:M.startClassic)(index,atlas.difficulty)
    const chapter = M.mapOf(state)
    const planes = M.realms(chapter)
    const realms = T(['地表', '地下', '天空'], ['Surface', 'Depths', 'Sky'])
    const names = T({ village: '村庄', node: '固定产地', fragment: '碎片', cache: '散落物资', camp: '营地' },
      { village: 'Villages', node: 'Sites', fragment: 'Fragments', cache: 'Caches', camp: 'Camps' })
    const triggers = M.wardTriggers(state)
    const targets = M.guardTargets(state, true).map((p, id) => ({
      id, p, limits: M.wardLimits(state, p), preset: M.defaultWard(state, p)
    }))
    // A reset must reproduce the chapter's original encounter order as well
    // as its terms, even though the picker groups locations by kind.
    const original = state.wards.map(w => targets.find(t => same(t.p, w)))
    const encounterOrder = [...original, ...targets.filter(t => !original.includes(t))]
    const title = p => L(p.title) + (p.amount ? ' ×' + p.amount : '')
    const address = p => realms[p.z ?? 0] + ' · ' + coords(p)
    const full = t => title(t.p) + ' · ' + address(t.p) + (t.enabled ? ' · ' + L(M.creatures[t.draft.type].name) +
      (t.draft.order ? T(' · 有任务', ' · Orders') : '') : '')
    const validOrder = o => !o || (Number.isInteger(o.value) && o.value >= 1 && o.value <= triggers[o.trigger].max &&
      (o.target === 'carrier' || state.units.some(u => u.id === o.target)))
    const valid = t => !t.enabled || (validOrder(t.draft.order) && Object.keys(t.draft.terms).length > 0 &&
      Object.entries(t.draft.terms).every(([k, n]) => Number.isInteger(n) && n >= 1 && n <= t.limits[k]))
    function restore(records) {
      for (const t of targets) {
        const record = records.find(r => same(t.p, r))
        const source = record ?? t.preset
        t.enabled = !!record
        t.draft = structuredClone(source)
      }
    }
    restore(state.wards)
    const start = chapter.spawns.find(u => !u.side && u.type === 'leader')?.z ?? 0
    let active = targets.find(t => t.enabled && t.p.z === start) ?? targets.find(t => t.p.z === start) ?? targets[0]
    const compact = matchMedia('(max-width:700px), (max-height:610px)').matches
    ui.box('ward-editor', T('守护设置', 'Guardians') + ' · ' + L(chapter.title), `
      <div class="ward-intro">
        <span>${T('自定义本局守护。宝物守护者不受影响。', 'Set guards for this game. Treasure guardians stay in place.')}</span>
        <div><button data-ward-reset>${icon('undo')}${T('恢复本章默认', 'Chapter defaults')}</button>
          <button data-ward-clear>${icon('close')}${T('全部清空', 'Clear all')}</button></div>
      </div>
      <div class="ward-workspace">
        <section class="ward-location">
          <div class="ward-kinds"></div>
          <div class="ward-navigation">
            <button data-ward-step="-1" aria-label="${T('上一处', 'Previous location')}">${icon('next')}</button>
            <select data-ward-target aria-label="${T('守护地点', 'Location')}"></select>
            <button data-ward-step="1" aria-label="${T('下一处', 'Next location')}">${icon('next')}</button>
          </div>
          <details class="ward-chart" ${compact ? '' : 'open'}>
            <summary></summary>
            <div class="ward-realms"></div>
            <div class="atlas-raster"><img alt="${L(chapter.title)}"><div class="ward-pins"></div></div>
            <div class="ward-legend">
              <span>${icon('shield')}${T('已设守护', 'Guarded')}</span>
              <span>${icon('home')}${T('未设守护', 'Unguarded')}</span>
              <span>${icon('target')}${T('当前地点', 'Selected')}</span>
            </div>
          </details>
        </section>
        <section class="ward-detail"></section>
      </div>
      <div class="ward-footer">
        <button class="ward-warning" data-ward-invalid aria-live="polite" hidden></button>
        <button class="btn" data-ward-back>${T('返回选关', 'Chapters')}</button>
        <b aria-live="polite"></b>
        <button class="btn gold" data-ward-launch>${icon('play')}${T('按设置开始自由局', 'Play with these settings')}</button>
      </div>`)
    const q = selector => dialog.querySelector(selector)
    const select = q('[data-ward-target]')
    const detail = q('.ward-detail')
    const warning = q('.ward-warning')
    const list = () => targets.filter(t => t.p.kind === active.p.kind)
    function locate() {
      const { p } = active
      const z = p.z ?? 0
      q('.ward-kinds').innerHTML = Object.entries(kinds).map(([kind, glyph]) => {
        const here = targets.filter(t => t.p.kind === kind)
        return `<button data-ward-kind="${kind}" aria-pressed="${kind === p.kind}" ${here.length ? '' : 'disabled'}>
          ${icon(glyph)}${names[kind]}<b>${here.filter(t => t.enabled).length}/${here.length}</b></button>`
      }).join('')
      const locations = list()
      select.innerHTML = locations.map(t =>
        `<option value="${t.id}" ${t === active ? 'selected' : ''}>${full(t)}</option>`).join('')
      dialog.querySelectorAll('[data-ward-step]').forEach(el => { el.disabled = locations.length < 2 })
      q('summary').innerHTML = `${T('守护地点', 'Site map')}<b>${address(p)}</b>`
      q('.ward-realms').innerHTML = planes.length < 2 ? '' : planes.map(i =>
        `<button data-ward-z="${i}" aria-pressed="${z === i}" ${targets.some(t => t.p.z === i) ? '' : 'disabled'}>
          ${icon(['surface', 'cave', 'sky'][i])}${realms[i]}</button>`).join('')
      const image = q('.ward-chart img')
      if (image.dataset.z !== String(z)) {
        image.src = atlas.image(z)
        image.dataset.z = z
      }
      q('.ward-pins').innerHTML = targets.filter(t => (t.p.z ?? 0) === z).map(t =>
        `<button class="atlas-pin${t.enabled ? ' ward-set' : ''}" data-ward-pin="${t.id}"
          aria-pressed="${t === active}" title="${full(t)}" aria-label="${full(t)}" style="${atlas.pin(t.p)}">
          ${icon(t.enabled ? 'shield' : kinds[t.p.kind])}</button>`).join('')
      q('.ward-footer b').textContent = T('已设守护 ', 'Guarded ') + targets.filter(t => t.enabled).length + '/' + targets.length
    }

    function showWarning() {
      const bad = valid(active) ? targets.find(t => !valid(t)) : active
      q('[data-ward-launch]').disabled = !!bad
      warning.hidden = !bad
      if (!bad) return
      const entries = Object.entries(bad.draft.terms)
      const wrong = entries.find(([key, n]) => !Number.isInteger(n) || n < 1 || n > bad.limits[key])
      const order = bad.draft.order
      const reason = !validOrder(order) ? T('任务条件须为整数 ', 'Order threshold must be an integer ') + '1–' + triggers[order.trigger].max :
        wrong ? L(M.wardLabels[wrong[0]]) + T(' 须为整数 ', ' must be an integer ') + '1–' + bad.limits[wrong[0]] :
        T('至少选择一项收服条件', 'Choose at least one recruitment term')
      warning.innerHTML = icon('target') + address(bad.p) + ' · ' + reason
    }

    function terms(spend) {
      const keys = Object.keys(active.limits).filter(key => payment.includes(key) === spend)
      if (!keys.length) return ''
      const heading = spend ? T('收服时支付', 'Pay on recruitment') : T('需同时满足，不扣除', 'Also required · kept')
      return `<fieldset ${active.enabled ? '' : 'disabled'}><legend>${heading}</legend>
        <div class="ward-checks">${keys.map(key => {
          const limit = active.limits[key]
          const value = active.draft.terms[key]
          const enabled = value !== undefined
          const label = L(M.wardLabels[key])
          const input = limit === 1 ? '' : `<input data-ward-value="${key}" type="number" inputmode="numeric" min="1" max="${limit}" step="1"
            aria-label="${label}" title="${label} · 1–${limit}" value="${value ?? ''}" placeholder="1–${limit}" ${enabled ? 'required' : ''}>`
          return `<div class="ward-term">
            <label><input type="checkbox" data-ward-term="${key}" ${enabled ? 'checked' : ''}>${label}</label>${input}</div>`
        }).join('')}</div></fieldset>`
    }

    function targetLabel(unit) {
      const team = !unit.side ? T('我方', 'Ally') : T('敌方', 'Enemy') + (state.gold.length > 2 ? ' ' + unit.side : '')
      return `${team} #${unit.id} · ${L(M.stats(unit).name)}`
    }
    function targetPreview() {
      const order = active.draft.order
      if (!order) return
      const u = state.units.find(u => u.id === order.target)
      const label = u ? targetLabel(u) + (!u.side || M.explored(state, u) ? ' · ' + address(u) : '') :
        T('当前护送者', 'Current escort')
      q('.ward-victim-preview').textContent = T('触发后也会攻击', 'Also attacks when triggered · ') + label
    }
    function orders() {
      const { enabled, draft, p } = active
      const o = draft.order
      const options = Object.entries(triggers).filter(([, t]) => t.max > 0).map(([key, t]) =>
        `<option value="${key}" ${o?.trigger === key ? 'selected' : ''}>${key === 'near' ? T('驻地警戒半径（格）', 'Post radius (hexes)') : L(t.label)}</option>`).join('')
      const target = u => `<option value="${u.id}" ${u.id === o.target ? 'selected' : ''}>${targetLabel(u)}</option>`
      const mode = p.kind === 'camp'
        ? T('营地守军可离营最多 4 格，失去目标后返回。营地没有战利品。', 'Camp guards may venture up to 4 hexes and return when safe. Camps have no loot.')
        : T('驻点守军不离岗，只攻击射程内的目标。', 'Site guards hold their position and only attack within reach.')
      return `<fieldset class="ward-orders" ${enabled ? '' : 'disabled'}>
        <legend>${T('守护任务', 'Guardian orders')}</legend>
        <div class="ward-order-row">
          <select data-ward-trigger aria-label="${T('任务触发条件', 'Order trigger')}">
            <option value="">${T('保持中立 · 只还击袭击者', 'Neutral · Retaliate only')}</option>${options}
          </select>
          ${o ? `<input data-ward-threshold type="number" min="1" max="${triggers[o.trigger].max}" step="1"
            aria-label="${L(triggers[o.trigger].label)}" inputmode="numeric" value="${o.value}" required>` : ''}
        </div>
        ${o ? `<label>${T('攻击目标', 'Attack target')}
          <select data-ward-victim>${o.target === 'carrier' ? `<option value="carrier">${T('当前护送者', 'Current escort')}</option>` : ''}
            ${state.units.map(target).join('')}</select></label>
          <small class="ward-victim-preview" aria-live="polite"></small>` : ''}
        <small>${mode}</small>
      </fieldset>`
    }

    function draw(keepPosition = false) {
      const offset = keepPosition ? q('.ward-choices')?.scrollTop : null
      locate()
      const { p, enabled, draft } = active
      const option = type => {
        const species = M.creatures[type]
        const rank = M.stats({ type, branch: 0 })
        return `<button data-ward-type="${type}" aria-pressed="${enabled && type === draft.type}" title="${L(species.lore)}">
          ${portrait({ type })}<span><b>${L(rank.name)}</b><small>HP ${rank.hp} · ${T('射程', 'Reach ')}${rank.reach}</small></span></button>`
      }
      const beasts = M.neutralClans.map(group =>
        `<section class="ward-family"><b>${L(group.name)}</b>${group.types.map(option).join('')}</section>`).join('')
      const clan = M.neutralClan(draft)
      detail.innerHTML = `<div class="ward-site"><div><strong>${title(p)}</strong><small>${address(p)}</small></div>
          <button class="btn" data-ward-toggle aria-pressed="${enabled}">
            ${enabled ? icon('minus') + T('移除守护', 'Remove') : icon('plus') + T('添加守护', 'Add guardian')}</button></div>
        <div class="ward-selection"><b>${T('中立种族', 'Neutral clans')} · ${M.neutralClans.length}</b>
          <span>${enabled ? L(M.creatures[draft.type].name) : T('尚未设置', 'Unassigned')}</span></div>
        <div class="ward-choices" tabindex="0" aria-label="${T('选择守护者', 'Choose a guardian')}">${beasts}</div>
        ${enabled ? `<div class="ward-trait"><b>${L(clan.name)}</b> · ${L(clan.trait)}</div>` : ''}
        ${orders()}
        <p>${enabled ? T('勾选或输入数值组合条件，至少保留一项。', 'Check a term or type its value. Keep at least one.') :
          T('点头像添加守护者，再调整下方的预设条件。', 'Choose a portrait to add a guard, then edit its terms.')}</p>
        ${terms(true)}${terms(false)}`
      const roster = q('.ward-choices'), family = q('.ward-choices [aria-pressed=true]')?.parentElement
      roster.scrollTop = offset ?? family?.offsetTop ?? 0
      targetPreview()
      showWarning()
    }
    select.onchange = () => {
      active = targets[Number(select.value)]
      draw()
    }
    // Editing numbers never replaces the focused control. Keep interim
    // empty values in the draft so navigating away cannot erase an error.
    detail.oninput = e => {
      const el = e.target
      if (el.hasAttribute('data-ward-threshold')) {
        active.draft.order.value = el.value === '' ? '' : el.valueAsNumber
        return showWarning()
      }
      const key = el.dataset.wardTerm || el.dataset.wardValue
      if (!key || !active.enabled) return
      const check = q('[data-ward-term="' + key + '"]')
      const field = q('[data-ward-value="' + key + '"]')
      if (el === field) check.checked = true
      if (check.checked) {
        if (el === check && field) field.value = active.preset.terms[key] ?? 1
        active.draft.terms[key] = field ? (field.value === '' ? '' : field.valueAsNumber) : 1
      } else {
        delete active.draft.terms[key]
        if (field) field.value = ''
      }
      if (field) field.required = check.checked
      showWarning()
    }
    detail.onchange = e => {
      if (!active.enabled) return
      const field = e.target
      if (field.hasAttribute('data-ward-trigger')) {
        const trigger = field.value, old = active.draft.order
        if (!trigger) delete active.draft.order
        else active.draft.order = { trigger, value: 1, target: old?.target ?? state.units[0].id }
        draw(true)
        q('[data-ward-trigger]').focus({ preventScroll: true })
      } else if (field.hasAttribute('data-ward-victim')) {
        active.draft.order.target = field.value === 'carrier' ? field.value : Number(field.value)
        targetPreview()
        showWarning()
      }
    }
    ui.bind(e => {
      const btn = e.target.closest('button')
      if (!btn || btn.dataset.do !== undefined) return
      e.stopPropagation()
      const d = btn.dataset
      if ('wardBack' in d) return atlas.back()
      if ('wardLaunch' in d) {
        if (!targets.every(valid)) return showWarning()
        if (M.setWards(state, encounterOrder.filter(t => t.enabled).map(t => t.draft))) return ui.launchTrial(state)
        warning.hidden = false
        warning.textContent = T('守护设置无效，请检查条件后再试。', 'Check the guardian settings and try again.')
        return
      }
      if ('wardReset' in d) restore(state.wards)
      else if ('wardClear' in d) restore([])
      else if ('wardToggle' in d) active.enabled = !active.enabled
      else if ('wardType' in d) {
        active.draft.type = d.wardType
        active.enabled = true
      } else if ('wardKind' in d) {
        if (active.p.kind === d.wardKind) return
        active = targets.find(t => t.p.kind === d.wardKind)
      } else if ('wardZ' in d) {
        const here = t => (t.p.z ?? 0) === Number(d.wardZ)
        if (here(active)) return
        active = list().find(here) ?? targets.find(here)
      } else if ('wardStep' in d) {
        const group = list()
        active = group[(group.indexOf(active) + Number(d.wardStep) + group.length) % group.length]
      } else if ('wardPin' in d) active = targets[Number(d.wardPin)]
      else if ('wardInvalid' in d) {
        const bad = valid(active) ? targets.find(t => !valid(t)) : active
        if (!bad) return
        active = bad
      }
      else return
      draw('wardType' in d || 'wardToggle' in d)
      if ('wardInvalid' in d) {
        const field = detail.querySelector('input:invalid') ?? detail.querySelector('input:enabled')
        field.focus({ preventScroll: true })
        field.scrollIntoView({ block: 'center' })
      }
    })
    draw()
  }
})()
