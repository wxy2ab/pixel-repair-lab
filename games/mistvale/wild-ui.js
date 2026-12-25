// A guardian can be inspected freely. Only the explicit meet action commits
// the selected unit, and the game engine rechecks its range and the cost.
;(() => {
  'use strict'
  const M = globalThis.MV ??= {}
  const done = p => p.phase === 'bound' || p.phase === 'fallen'
  const visible = (s, u) => u && (!u.side || M.explored?.(s, u) !== false)
  const target = (s, id) => s.units.find(u => u.id === (id === 'carrier' ? s.mission?.carrier : id))
  const phaseName = ({ T, s }, info) => info.ordered && visible(s, target(s, info.order.target))
    ? T('执行中', 'On duty') : T(
      { waiting: '守候', angry: '已激怒', bound: '已收服', fallen: '已击败' },
      { waiting: 'Watching', angry: 'Angry', bound: 'Recruited', fallen: 'Defeated' },
    )[info.phase]
  const realm = (T, u) => T(['地表', '地下', '天空'], ['Surface', 'Depths', 'Sky'])[u.z ?? 0]
  const location = (T, u) => `${realm(T, u)} · ${u.x + 1},${u.y + 1}`
  const meter = (value, max) => `<span class="wild-bar"><i style="width:${Math.min(100, Math.max(0, 100 * value / (max || 1)))}%"></i></span>`
  const readyCount = info => info.checks.filter(check => check.value >= check.required).length
  function inspect({s, selected}, i) {
    const info = s.wild?.[i] && M.wildInfo?.(s, i, selected?.id)
    return info && M.explored?.(s, info.unit) !== false ? info : null
  }
  function assignment({ s, T, L, icon }, info, compact = false) {
    if (done(info)) return ''
    const { order, ordered, aggressors = [] } = info
    const label = u => visible(s, u)
      ? T(u.side ? '敌方' : '我方', u.side ? 'Enemy' : 'Ally') + ' · ' + L(M.stats(u).name) + ' #' + u.id
      : T('尚未探明', 'Unidentified')
    const lines = []
    if (order) {
      const carrier = order.target === 'carrier'
      const unit = target(s, order.target)
      const name = carrier ? T('当前护送者', 'Current escort') + (unit ? ' · ' + L(M.stats(unit).name) + ' #' + unit.id : '') :
        unit ? label(unit) : T('目标已离场', 'Target gone')
      const n = order.value
      const trigger = carrier && order.trigger === 'round' && n === 1 ?
        T('接应后开始追击，交接或护送者阵亡时停止。','Pursues from pickup until delivery or the carrier falls.') : {
        near: T(`目标距驻地 ≤ ${n} 格`, `Target within ${n} hex${n === 1 ? '' : 'es'} of post`),
        villages: T(`我方村庄 ≥ ${n}`, `Our villages ≥ ${n}`),
        fragments: T(`我方碎片 ≥ ${n}`, `Our map pieces ≥ ${n}`),
        round: T(`第 ${n} 轮起`, `From round ${n}`),
        pact: T('高地诱敌 · 本回合', 'Hill lure · This round'),
      }[order.trigger]
      // Do not reveal whether an unseen target entered the guard's radius.
      const active = visible(s, unit) && ordered
      const title = active ? T('执行任务', 'Active order') : visible(s, unit) ? T('任务待命', 'Pending order') : T('任务目标', 'Target')
      lines.push(`<small class="wild-order${active ? ' active' : ''}">${icon('target')}<span><b>${title}</b> · ${name}<br>${trigger}</span></small>`)
    }
    if (aggressors.length) {
      lines.push(`<small class="wild-order active">${icon('blade')}<span><b>${T('锁定袭击者', 'Retaliation')}</b> · ${aggressors.map(id => label(target(s, id))).join(' / ')}</span></small>`)
    }
    if (!lines.length && !compact && !(s.pact?.den === info.unit.wild && M.pactPlan(s)?.target)) {
      lines.push(`<small class="wild-order">${icon('shield')}${T('中立待命，未受攻击时不会主动交战。', 'Neutral. Will not attack unless provoked.')}</small>`)
    }
    return lines.length ? `<span class="wild-orders">${lines.join('')}</span>` : ''
  }
  const payment = (L, checks) => checks.filter(c => c.spend).map(c => L(c.label) + ' × ' + c.required).join(' · ')
  function costLine(T, cost) {
    const label = cost ? T('收服费用', 'Recruitment cost') + ' · ' + cost :
      T('满足条件即可免费收服', 'No fee if terms are met')
    return `<small class="wild-price">${label}</small>`
  }
  const badges = new WeakMap()
  function siteIcon(site) {
    const badge = M.guardianBadge(site)
    if (!badges.has(badge)) badges.set(badge, badge.toDataURL())
    return `<img class="wild-badge" alt="" src="${badges.get(badge)}">`
  }

  // The encounter result is permanent, but another army may take a village
  // or mine later. Only those two kinds have a current owner.
  function reward(ui, info) {
    const { s, T, L, token } = ui
    const { item, site, sealed, unit } = info
    const resolved = done(info)
    const immediate = T('收服或击败后立即领取。', 'Recruit or defeat the guardian to collect immediately.')
    const abandoned = info.abandoned && T('敌军击败了守卫，物资留在原地。派兵进驻即可拾取。',
      'An enemy defeated the guard. Move here to collect what was left behind.')
    if (site) {
      const icon = siteIcon(site)
      let name = L(site.title)
      if (site.kind === 'camp') {
        const effect = resolved ? T('营地已解除威胁。', 'Camp cleared.') :
          T('可离营最多 4 格出击，失去目标后返回。可收服，无物资奖励。',
            'Can move up to 4 hexes from camp and return when safe. Recruitable. No loot.')
        if (M.explored?.(s, site) !== false) name += ' · ' + location(T, site)
        return { icon, name, effect }
      }
      if (site.kind === 'village' || site.kind === 'node') {
        const village = site.kind === 'village'
        const resource = village ? T('金币', 'Gold') : L(M.ecoResourceNames[site.resource])
        const amount = village ? 3 : site.amount ?? M.ecoInspect(s, unit).amount
        name += ` · ${resource} +${amount}${T('/回合', '/turn')}`
        let effect = T('收服后守护者在原地入队并占领。击败只解除封锁，需再派兵进驻。',
          'Recruit the guardian to hold this site. If you defeat it, move an ally here to claim it.')
        if (resolved) {
          const owner = village ? s.villages[M.villageKey(unit)] : M.ecoInspect(s, unit)?.side
          effect = owner === 0 ? T('我方控制', 'Under your control') :
            owner > 0 ? T('当前控制方', 'Held by') + ' · ' + ui.army(owner) :
            T('封锁已解除，派兵进驻即可占领。', 'Unguarded. Move an ally here to claim it.')
        }
        return { icon, name, effect }
      }
      if (site.kind === 'fragment') name += ` · ${M.fragments(s)}/3`
      else if (site.amount) name += ` × ${site.amount}`
      return { icon, name, effect: abandoned || (resolved ? T('已领取', 'Claimed') : immediate) }
    }
    const loot = M.items[item]
    const unclaimed = resolved && loot.rare && !s.opened
    const effect = sealed ? T('集齐三片藏宝图后，派兵到宝箱格取宝。', 'Complete the map and send an ally to the chest.') :
      unclaimed ? T('派兵到宝箱格领取。', 'Send an ally to the chest to claim it.') :
      abandoned || (resolved ? T('已领取。', 'Claimed.') : immediate)
    const detail = sealed && !resolved ? T('收服或击败后，集齐三片藏宝图，再派兵到宝箱格领取。',
      'Clear the guardian, collect all three map pieces and visit the chest to claim it.') :
      sealed || unclaimed ? effect : effect + T('', ' ') + L(loot.desc)
    const name = L(loot.name) + (sealed ? T(' · 封印中', ' · Sealed') : unclaimed ? T(' · 待领取', ' · Unclaimed') : '')
    return { icon: token(item), name, effect, detail }
  }

  // The chapter picker describes an unopened map. It must not look up the
  // current army's progress, guard locations or negotiation costs.
  function pactPanel(ui, mode = 'live', plan) {
    const { s, T, L, icon, btn, portrait } = ui
    const pact = mode === 'live' ? M.pactInfo?.(s) : plan
    if (!pact) return ''
    const { type, title, task, reward, phase, status, unit, den } = pact
    const guardian = { type, side: 0 }
    const label = T('可选中立支线', 'Optional pact')
    const head = mode === 'encounter' ? '' : portrait(guardian)
    const name = mode === 'encounter' ? '' : ' · ' + L(M.creatures[type].name)
    const stage = mode === 'live' ? phaseName(ui, pact.visible && !done(pact) ? M.wildInfo(s, den) : pact) + ' · ' : ''
    const links = []
    if (mode === 'preview' && unit) {
      links.push(pact.visible ? `<button class="btn pact-locate" data-atlas-pact="${unit.z ?? 0}">${icon('frame')}${T('地图定位', 'Show on map')} · ${location(T, unit)}</button>` :
        `<span>${icon('map')}${T('进入战场后侦察', 'Scout in battle · ')}${realm(T, unit)}</span>`)
    } else if (mode === 'preview' && pact.camp) {
      links.push(`<span>${icon('map')}${T('开局后查看营地位置', 'Check the camp location in battle')}</span>`)
    } else if (mode === 'live' && pact.visible) {
      links.push(btn('findPact', icon('frame') + location(T, unit), 'pact-locate'))
      if (!done(pact)) links.push(btn('wild:' + den, icon('info') + T('交涉条件', 'Terms'), 'pact-terms'))
    } else if (mode === 'live' && unit) {
      // A broad direction can guide exploration. Never include a hidden
      // guard's coordinates, location button or encounter index.
      const { w } = M.atLayer(s, unit.z ?? 0)
      const side = unit.x < w / 3 ? T('西部', 'West') : unit.x >= 2 * w / 3 ? T('东部', 'East') : T('中部', 'Center')
      links.push(`<span>${icon('map')}${T('侦察', 'Scout ')}${realm(T, unit)} · ${side}</span>`)
    }
    return `<section class="pact-panel" data-pact="${type}" data-phase="${phase ?? 'preview'}">
      <div class="pact-head">${head}<div><small>${label}${name}</small><strong>${L(title)}</strong></div></div>
      <div class="pact-task">${L(task)}</div>
      <div class="pact-reward">${icon('star')}<span>${L(reward)}</span></div>
      ${mode !== 'preview' ? `<div class="pact-status">${stage}${L(status)}</div>` : ''}
      ${links.length ? `<div class="pact-links">${links.join('')}</div>` : ''}
    </section>`
  }

  function wildList(ui) {
    const { s, T, L, icon, portrait, btn } = ui
    if (!s.wild?.length) return ''
    const records = s.wild.map((_, i) => inspect(ui, i))
    const pact = M.pactInfo?.(s)
    const cards = records.map((info, i) => {
      if (!info) return ''
      const { unit, phase, checks } = info
      const rank = M.stats(unit)
      const progress = done(info) ? icon('check') : `${readyCount(info)}/${info.checks.length}`
      const { icon: art, name, effect } = reward(ui, info)
      const fee = done(info) ? '' : costLine(T, payment(L, checks))
      return btn('wild:' + i, `${portrait(unit)}
        <span class="wild-label"><b>${L(rank.name)}</b><small class="wild-clan">${L(M.neutralClan(unit).name)}</small><small>${location(T, unit)}</small></span>
        <span class="wild-summary" data-phase="${phase}"><b>${phaseName(ui, info)}</b>
          <small>${done(info) ? progress : `HP ${unit.hp}/${rank.hp}`}</small>
          ${done(info) ? '' : `<small>${T('条件', 'Terms')} ${progress}</small>`}</span>${icon('next')}
        ${pact?.den === i ? `<small class="wild-pact"><b>${T('支线', 'Pact')} · ${L(pact.title)}</b>${L(pact.status)}</small>` : ''}
        ${assignment(ui, info, true)}
        <span class="wild-prize">${art}<span><b>${name}</b><small>${effect}</small>${fee}</span></span>`, 'wild-record')
    }).join('')
    if (!cards) return ''
    const number = records.filter(info => info && done(info)).length
    return `<section class="wild-list"><h3>${T('秘境守护者', 'Wild guardians')} <small>${number}/${records.filter(Boolean).length}</small></h3>
      <p>${T('点下方卡片查看守护地点与条件。让未行动的友军停在守护者身旁，即可尝试收服。',
        'Select a guardian for its location and terms. Move an ally with an action left beside it to recruit it.')}</p>${cards}</section>`
  }

  function showWild(ui, i, index = 0) {
    const info = inspect(ui, i)
    if (!info) return
    const { T, L, portrait, icon, btn, dialog } = ui
    const { unit, phase, checks, qualified, ready, adjacent, tamed, previews } = info
    const actor = ui.selected?.side === 0 ? ui.selected : null
    const rank = M.stats(unit), species = M.creatures[unit.type], clan = M.neutralClan(unit)
    const art = species.colors || ['#284453', '#4b7885', '#eed299']
    const resolved = done(info)
    const payments = payment(L, checks)
    const attackIcon = a => icon(a.magic ? 'star' : a.range === 'melee' ? 'blade' : 'bow')
    const reach = a => T('射程 ', 'Reach ') + (a.reach ?? 1)
    const pact = M.pactInfo?.(ui.s)
    const related = pact?.den === i
    const place = related && pact.visible ? btn('findPact', icon('frame') + location(T, pact.unit), 'wild-find') :
      btn('findWild:' + i, icon('frame') + location(T, unit), 'wild-find')
    const book = btn('wildProfile:' + i, icon('info') + T('完整资料', 'Full profile'), 'wild-find')
    const attacks = rank.attacks.map(a =>
      `<span>${attackIcon(a)}${L(a.name)} <b>${a.damage}×${a.strikes}</b> · ${reach(a)}</span>`).join('')
    const profile = `<section class="wild-profile" style="--shade:${art[0]};--accent:${art[1]};--edge:${art[2]}">
      <div class="wild-card">${portrait(unit)}
        <div class="wild-body">
          <div class="wild-head"><strong>${L(rank.name)}</strong><b class="wild-state" data-phase="${phase}">${phaseName(ui, info)}</b></div>
          <div class="wild-health">${resolved ? T('基础生命 ', 'Base HP ') + rank.hp :
            `HP ${unit.hp}/${rank.hp} ${meter(unit.hp, rank.hp)}`}</div>
          <div class="wild-attributes"><span>${L(M.roles[rank.role])}</span>
            <span>${icon('move')}${T('移动 ', 'Move ')}${rank.mp}</span>
            ${rank.heal ? `<span>${icon('heal')}${T('治疗 ', 'Heal ')}${rank.heal}</span>` : ''}
            ${rank.evade ? `<span>${icon('shield')}${T('闪避 ', 'Evade ')}+${rank.evade}%</span>` : ''}
          </div>
        </div>
      </div>
      <div class="wild-ancestry"><b>${L(clan.name)}</b> · ${L(clan.trait)}</div>
      ${M.combatLine(ui,rank)}
      ${assignment(ui, info)}
      <div class="wild-attacks">${attacks}</div>
      <p>${L(species.lore)}</p>
      <div class="wild-links">${place}${book}</div></section>` +
      (related ? pactPanel(ui, 'encounter', pact) : '')

    function terms() {
      if (resolved) return ''
      const cells = checks.map(({ label, required, value, spend }) => {
        const met = value >= required
        const fee = spend ? T('收服扣除 ', 'Pay ') + required : T('仅需达标', 'Condition')
        return `<div class="wild-check ${met ? 'met' : ''}">
          <div class="wild-head"><b>${L(label)}</b><span>${value}/${required}</span></div>
          ${meter(value, required)}
          <div class="wild-head"><small>${fee}</small><small>${met ? icon('check') + T('达成', 'Met') :
            T('还差 ', 'Need ') + (required - value)}</small></div></div>`
      }).join('')
      return `<div class="wild-head wild-sub"><b>${T('收服条件', 'Recruitment terms')} · ${readyCount(info)}/${checks.length}</b>
        <small>${adjacent ? icon('check') + T('相邻', 'Adjacent') : T('需相邻', 'Stand adjacent')}</small></div>
        <div class="wild-terms">${cells}</div>`
    }
    function spoils() {
      const { icon: art, name, effect, detail } = reward(ui, info)
      const caption = info.site ? T('守护地点', 'Guarded site') : T('战利品', 'Loot')
      return `<div class="wild-loot">${art}<div><b>${caption} · ${name}</b><small>${detail || effect}</small>
        ${resolved ? '' : costLine(T, payments)}</div></div>`
    }
    function combat(preview) {
      const ally = actor && M.stats(actor)
      const options = (ally?.attacks ?? []).map((a, n) =>
        btn('wildAttack:' + i + ':' + n, `${attackIcon(a)}<span>${L(a.name)}<small>${reach(a)}</small></span>`,
          n === index && preview ? 'chosen' : '', !previews[n])).join('')
      const hit = (a, label) => `<div><small>${label}</small>${a ?
        `<b>${a.damage} × ${a.strikes}</b><span>${L(a.name)} · ${a.chance}% ${T('命中', 'hit')}</span>` :
        `<b>${T('无法反击', 'No counter')}</b>`}</div>`
      return `<div class="wild-weapons">${options}</div>${preview ? `<div class="wild-forecast">
        ${hit(preview.attacker, T('我方攻击', 'Our attack'))}${hit(preview.defender, T('守护者反击', 'Counterattack'))}
        </div>${M.exchangeSummary(ui,actor,unit,preview)}
        <details class="battle-guide"><summary>${T('查看交战修正','Strike modifiers')}</summary>
        ${M.modifiers(ui,actor,unit,preview.attacker)}${M.modifiers(ui,unit,actor,preview.defender)}</details>` : ''}`
    }
    if (resolved) {
      ui.box('wild', T('守护者档案', 'Guardian record'), profile + spoils() + btn('close', T('关闭', 'Close')))
    } else {
      // Some weapons are out of reach. A distant encounter can open with
      // only the second weapon available, so confirm that exact forecast.
      if (!previews[index]) index = Math.max(0, previews.findIndex(Boolean))
      const canFight = ready && !!previews[index]
      const keeper = M.expeditionHero?.(ui.s,'tess')
      const instant = keeper && (keeper.z ?? 0) === (unit.z ?? 0)
      const status = tamed ? (payments ? T('支付 ', 'Pay ') + payments + T('。', '. ') : '') +
        T('确认后守护者入队，交涉者结束行动。', 'Confirm to recruit the guardian and end your envoy’s action.') +
        (instant ? T('苔丝的共鸣契约使守护者可立即行动。', ' Tess’s Pact of kin lets this guardian act immediately.')
          : T('守护者下回合可行动。', ' The guardian can act next turn.')) :
        !actor ? T('请先在地图上选择一支未行动的友军。', 'Select an ally with an action left on the map.') :
        !ready ? T('这支部队无法行动，请换一支未行动的友军。', 'Choose a different ally with an action left.') :
        !adjacent && qualified ? T('条件已满足。移到邻格即可收服。', 'Terms met. Move adjacent to recruit.') +
          (canFight ? T('在这里确认只会交战。', ' Confirming from here starts combat.') : '') :
        actor.rushed ? T('这支部队刚急行军赶到，下回合才能攻击。满足条件后，移至邻格仍可收服。',
          'This unit is winded from a forced march and can attack next round. It can still recruit from an adjacent hex once the terms are met.') :
        !canFight ? T('需要进入攻击射程。满足条件后，移至邻格可直接收服。', 'Move into attack range, or meet the terms and move adjacent to recruit.') :
        T('收服条件尚未满足。确认会发起攻击，不会扣除收服费用。',
          'The terms are unmet. Confirm to attack without paying the recruitment cost.')
      const warning = tamed ? '' : `<small class="wild-risk">${T('攻击后可能遭反击并被锁定。我方回合结束时，守护者只攻击袭击者或已触发的任务目标。失去所有目标后恢复中立，伤势保留。',
        'Attacking can draw a counter. At the end of your turn the guardian targets only attackers and active mission targets. It returns to neutrality when they are gone. Wounds persist.')}</small>`
      const current = actor ? `${portrait(actor)}<div>${L(M.stats(actor).name)} · HP ${actor.hp}/${M.stats(actor).hp}
        <small>${location(T, actor)}${adjacent ? T(' · 相邻', ' · Adjacent') :
          previews[index] ? T(' · 距离 ', ' · Distance ') + previews[index].distance : ''}</small></div>` : ''
      const label = tamed ? icon('check') + T('确认收服', 'Confirm recruitment') :
        icon('blade') + T('确认交战', 'Confirm attack')
      let consequence
      if (related && !ui.s.pact.used) {
        const stationary = M.pactPlan(ui.s).stationary
        if (stationary && tamed) consequence = T('收服后守卫离岗，无法再提供支线协助。', 'Recruiting ends the guard’s help at this post.')
        else if (!tamed && canFight) consequence = stationary && phase === 'waiting' ?
          T('开战会中断支线协助。', 'Attacking interrupts the guard’s help.') :
          T('击败守卫会失去它的支线协助。', 'Defeating the guard ends its help with this pact.')
      }
      const tradeoff = consequence ? `<small class="pact-cost">${icon('info')}${consequence}</small>` : ''
      const preview = previews[index]
      const controls = `<section class="wild-action">
        ${current ? `<div class="wild-actor">${current}</div>` : ''}
        <p class="${tamed ? 'wild-ok' : ''}">${status}</p>
        ${ready && !tamed ? combat(preview) : ''}${warning}
        </section>
        <div class="wild-footer">${tradeoff}${btn('close', T('取消', 'Cancel'))}
          ${btn('meet:' + i + ':' + index, label, tamed ? 'gold' : 'wild-fight', !tamed && !canFight)}</div>`
      ui.box('wild', T('守护者交涉', 'Guardian encounter'), profile + spoils() + terms() + controls)
    }
    dialog.querySelectorAll('.token').forEach(c => M.drawLoot(c.getContext('2d'), c.dataset.item, 32, 32, 0))
  }
  Object.assign(M, { showWild, wildList, pactPanel })
})()
