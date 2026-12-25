// Hero management and field study share one picker. Every offer, price and
// restriction comes from the live game so a refresh also reflects spent stock.
;(() => {
  'use strict'
  const M = globalThis.MV
  const button = (key, label, style = '', disabled = false, selected) =>
    `<button type="button" data-academy="${key}" class="${style}"${disabled ? ' disabled' : ''}
      ${selected == null ? '' : `aria-pressed="${selected}"`}>${label}</button>`
  const marks = (n, max) => `<span class="ac-pips" aria-hidden="true">${Array.from({ length: max },
    (_, i) => `<i class="${i < n ? 'lit' : ''}"></i>`).join('')}</span>`
  const pathColors = ['#eaa575', '#7ce1c1', '#bca6fa', '#f3cc81']
  const pathway = ['blade', 'move', 'star', 'crown']
  const roleColors = { blade: '#e49a74', armor: '#72cbd7', line: '#81c7e5', rider: '#efa66d', wing: '#8db5ef', mend: '#6ad9bc', bow: '#92c783', spell: '#d4a5f5' }

  function grade(ui, hero) {
    const q = hero?.quality
    if (q == null) return ''
    return `<span class="ac-grade" data-quality="${q}">${ui.icon(q === 4 ? 'crown' : 'star')}${ui.L(M.heroQualities[q].name)}</span>`
  }
  function birthTraits({ T, L }, hero) {
    if (hero?.quality == null) return ''
    const changes = Object.entries(hero.variation).map(([key, n]) =>
      `<span class="${n < 0 ? 'loss' : 'gain'}">${key === 'evade' ? T('闪避','Evade') : L(M.heroFields[key])} ${n < 0 ? '−' : '+'}${Math.abs(n)}${key === 'evade' ? '%' : ''}</span>`).join('')
    const traits = hero.perks.map(p => `<div class="ac-perk" data-quality="${p.quality}">
      <b>${L(p.name)}</b><span>${L(p.description)}</span></div>`).join('')
    return `<div class="ac-traits"><div class="ac-variation">${T('天资','Roll')}${changes}</div>${traits}</div>`
  }
  const specialties = {
    field: { zh:'阵地战术', en:'Field tactics' }, active: { zh:'主动绝技', en:'Signature arts' },
    expedition: { zh:'远征专长', en:'Expedition' },
  }
  function tacticLine({ L }, hero) {
    const tactic = M.heroTactic(hero?.id)
    const cost = tactic?.kind === 'active' ? ' · ' + M.skillCost('art_' + hero.id) + ' SP' : ''
    return tactic ? `<div class="ac-tactic" data-kind="${tactic.kind}"><b>${L(specialties[tactic.kind])} · ${L(tactic.name)}${cost}</b><span>${L(tactic.description)}</span></div>` : ''
  }
  function showAcademy(ui, tab = 'growth', id = ui.selected?.id, filter = 'all', hireView = {}) {
    const { s, T, L, icon, portrait, dialog } = ui
    const tabs = {
      hire: ['recruit', T('招募', 'Hire')], growth: ['crown', T('成长', 'Growth')],
      bond: ['blade', T('组合', 'Bond')], study: ['book', T('研习', 'Study')],
    }
    const troops = s.units.filter(u => u.side === 0)
    const heroes = troops.filter(u => M.heroInfo(u))
    const roster = tab === 'study' ? troops : heroes
    const unit = roster.find(u => u.id === id) || roster[0]
    const hero = unit && M.heroInfo(unit)
    const rank = unit && M.stats(unit)
    const orders = new Map()
    const keywords = new Map()
    const stock = { gold: s.gold[0], ...(s.eco ? M.ecoStock(s, 0) : {}) }
    const resources = { gold: { zh: '金币', en: 'Gold' }, ...M.ecoResourceNames }
    const place = p => T(['地表', '地下', '天空'], ['Surface', 'Depths', 'Sky'])[p.z ?? 0] + ' · ' + (p.x + 1) + ',' + (p.y + 1)
    const where = p => button('locate', icon('frame') + place(p), 'ac-locate')
    const role = u => roleColors[M.formation(u)] || '#e5bc75'
    const reach = n => n + T(' 格', n === 1 ? ' hex' : ' hexes')
    const command = (key, action, caption, reason, style = '') => {
      orders.set(key, action)
      return button(key, caption, 'btn ac-run ' + style, !!reason || s.side !== 0 || s.phase !== 'playing')
    }
    const note = text => `<p class="ac-note">${icon('info')}<span>${text}</span></p>`
    const warning = reason => reason ? `<small class="ac-reason">${L(reason)}</small>` : ''
    function materials(cost) {
      if (typeof cost === 'number') cost = { gold: cost }
      return Object.entries(cost || {}).filter(([, n]) => n > 0 || cost === stock).map(([key, value]) => {
        const title = L(resources[key])
        const glyph = key === 'gold' ? icon('gold') : `<canvas data-material="${key}" width="24" height="24"></canvas>`
        return `<span class="ac-item ${value > (stock[key] ?? 0) ? 'short' : ''}" title="${title}" aria-label="${title} ${value}">${glyph}${value}</span>`
      }).join('')
    }
    function attacks(lines) {
      return `<div class="ac-attacks">${lines.map(a => `<span>${icon(a.magic ? 'star' : a.range === 'melee' ? 'blade' : 'bow')}
        ${L(a.name)} <b>${a.damage}×${a.strikes}</b> · ${M.damageName(T,a)} · ${reach(a.reach ?? 1)}</span>`).join('')}</div>`
    }
    function picker() {
      if (roster.length < 2) return ''
      const hint = roster.length > 2 ? `<small class="ac-swipe">${T('左右滑动切换', 'Swipe to browse')} · ${roster.indexOf(unit)+1}/${roster.length}</small>` : ''
      return hint + `<div class="ac-roster">${roster.map(u => {
        const h = M.heroInfo(u)
        const name = L(h?.name ?? M.stats(u).name)
        const level = h ? `<span>${h.quality != null ? L(M.heroQualities[h.quality].name) + ' · ' : ''}Lv. ${h.level}</span>` : ''
        return button('unit:' + u.id, portrait(u) + `<span><b>${name}</b><small>${level}<span>${place(u)}</span></small></span>`,
          'ac-choice', false, unit === u)
      }).join('')}</div>`
    }
    function profile() {
      const a = M.affinities(unit)
      const title = L(hero?.title ?? M.roles[M.formation(unit)])
      const power = [['blade', T('力量', 'Might'), a.might], ['move', T('敏捷', 'Agility'), a.agility], ['star', T('精神', 'Spirit'), a.spirit]]
      return `<section class="ac-profile" style="--accent:${role(unit)}">
        <div class="ac-nameplate">${portrait(unit)}
          <div><div class="ac-line"><small>${hero ? icon('crown') : ''}${title}</small>${where(unit)}</div>
            <div class="ac-identity"><strong>${L(hero?.name ?? rank.name)}</strong>${grade(ui,hero)}${hero ? `<b>Lv. ${hero.level}</b>` : ''}</div>
            <div class="ac-vitals"><span>HP ${unit.hp}/${rank.hp}</span><span>SP ${M.skillPoints(unit)}/${M.skillCap(unit)}</span><span>${icon('move')} ${rank.mp}</span>
              ${hero ? `<span>${icon('book')} ${T('研习', 'Study')} ${unit.learned?.length ?? 0}/${hero.slots}</span>` : ''}
            </div></div></div>
        <div class="ac-values">${power.map(([symbol, label, value]) =>
          `<span>${icon(symbol)}${label}<b>${value}</b></span>`).join('')}</div>
        <div class="ac-base-combat"><small>${T('自身属性 · 含装备','Base stats with gear')}</small>${M.combatLine(ui,rank)}</div>
        ${tab === 'growth' ? birthTraits(ui,hero) : ''}
        ${tab !== 'study' ? tacticLine(ui,hero) : ''}
        ${tab === 'study' ? '' : attacks(rank.attacks)}
      </section>`
    }
    function hire() {
      const offers = M.heroOffers(s)
      const ready = M.economy.has(s, 0, 'hall')
      const saving = offers[0].discount
      const hall = !s.eco ? '' : ready
        ? `<div class="ac-section"><b class="ac-positive">${icon('check')} ${T('已控制英雄会馆', 'Heroes’ hall held')}</b>${saving ? T(`每人已减 ${saving} 金`, `Save ${saving} gold per hire`) : ''}</div>`
        : `<div class="ac-line ac-note"><span>${icon('town')} ${T('招募需要英雄会馆', 'Hiring requires a Heroes’ hall')}</span>${button('town:hall', T('前往建设', 'Open town') + icon('next'), 'btn gold')}</div>`
      const { quality = 'all', role = 'all', order = 'quality', kind = 'all', troop = 'all' } = hireView
      const groups = {
        all: T('全部定位','All roles'), front: T('前排','Front'), ranged: T('远攻','Ranged'),
        spell: T('法术','Magic'), heal: T('治疗','Healing'), mobile: T('机动','Mobile'),
      }
      const matches = o => {
        const r = o.rank
        if (kind !== 'all' && M.heroTactic(o.id).kind !== kind) return false
        if (troop !== 'all' && o.type !== troop) return false
        if (quality !== 'all' && o.quality !== Number(quality)) return false
        if (order === 'ready' && o.reason) return false
        if (role === 'front') return ['armor','blade','line'].includes(r.role)
        if (role === 'ranged') return r.reach > 1
        if (role === 'spell') return r.attacks.some(a => a.magic)
        if (role === 'heal') return r.heal > 0
        if (role === 'mobile') return r.mp >= 7
        return true
      }
      const available = offers.filter(o => !o.reason).length
      const sorts = { quality: T('品质优先','Quality first'), cost: T('低价优先','Lowest cost'),
        ready: T(`可招募 ${available}`, `Ready ${available}`) }
      const byQuality = (a,b) => (b.quality ?? -1) - (a.quality ?? -1)
      const byPrice = (a,b) => a.cost.gold - b.cost.gold
      const list = offers.filter(matches).sort((a,b) => Number(a.hired) - Number(b.hired) ||
        (order === 'cost' ? byPrice(a,b) || byQuality(a,b) : byQuality(a,b) || byPrice(a,b)))
      const selector = (key, name, values, current) =>
        `<select data-candidates="${key}" aria-label="${name}">${Object.entries(values).map(([k,label]) =>
          `<option value="${k}" ${k === current ? 'selected' : ''}>${label}</option>`).join('')}</select>`
      const tiers = { all:T('全部品质','All tiers') }
      for (const [i, q] of M.heroQualities.entries()) tiers['tier'+i] = L(q.name)+' · '+offers.filter(o=>o.quality===i).length
      const types = { all:T('全部兵种','All troops') }
      for (const type of M.unitTypes) {
        const n=offers.filter(o=>o.type===type).length
        if (n) types[type]=L(M.baseRank(M.twilightUnit(s,{type,side:0,branch:0})).name)+' · '+n
      }
      const kinds = { all:T('全部专长','All specialties') }
      for (const [key,name] of Object.entries(specialties)) {
        kinds[key]=L(name)+' · '+offers.filter(o=>M.heroTactic(o.id).kind===key).length
      }
      const placeholder=T('英雄、特质或效果','Hero, trait or effect')
      const tools = `<div class="ac-finder">
        <div class="ac-search"><input type="search" maxlength="64" placeholder="${placeholder}" aria-label="${T('搜英雄、特质或效果','Find a hero, trait or effect')}" data-hero-query>
          <output aria-live="polite"></output>${button('reset',T('重置','Reset'),'ac-reset')}</div>
        ${selector('kind',T('筛选专长','Specialty'),kinds,kind)}
        ${selector('troop',T('筛选兵种','Troop type'),types,troop)}
        ${selector('quality',T('筛选品质','Filter quality'),tiers,quality === 'all' ? 'all' : 'tier'+quality)}
        ${selector('role',T('筛选定位','Filter role'),groups,role)}
        ${selector('order',T('排序与招募','Sort or filter'),sorts,order)}
      </div>`
      const odds = `<details class="ac-odds"><summary>${T('本章候选','Candidates')} · ${offers.length}　${T('品质概率与特质','Odds and traits')}</summary>
        <div>${M.heroQualities.map((q,i)=>`<span data-quality="${i}">${L(q.name)} <b>${q.chance}%</b></span>`).join('')}</div>
        <p>${T('每章每个模板生成一位候选，独立决定品质。普通英雄的属性有增有减。稀有及以上只增加属性，每升一档多一个对应品质的特质。重试或读档不会重抽，随行英雄保留原品质与特质。',
          'Each template rolls once per chapter. Common heroes trade stats. Higher tiers gain stats and one trait from each tier up to their own. Reloading or retrying keeps the same rolls. Returning veterans retain their original traits.')}</p>
        <p>${T('每位英雄都有一项固定专长。阵地战术在普攻和反击时各取最强的一项。绝技无需研习，每次施放消耗 3 SP 和一次行动。远征专长随站位或任务生效。展开卡片可比较 25 级与 45 级的专属天赋。',
          'Each hero has one specialty. Strikes and counters each use the strongest field tactic. Signature arts cost 3 SP and an action and need no study. Expedition effects depend on position or mission. Expand cards to compare unique talents at levels 25 and 45.')}</p>
        <p>${T('领主须驻守主堡，旁边留一格空城墙。每人每章限招一次，新英雄下回合行动。','Keep your lord on a keep and leave a rampart open. Heroes join once per chapter and act next turn.')}</p></details>`
      return hall + odds + tools + `<div class="ac-grid ac-offers">${list.map(o => {
          const u = M.twilightUnit(s,{ type: o.type, branch: 0, side: 0 })
          const r = o.rank
          const tactic = M.heroTactic(o.id)
          keywords.set(o.id,[o.name,o.title,o.description,M.baseRank(u).name,tactic.name,tactic.description,
            ...[...o.talents,...o.perks].flatMap(t=>[t.name,t.description])].flatMap(t=>[t.zh,t.en]).join(' ').toLowerCase())
          return `<article class="ac-card ac-offer" data-template="${o.id}" data-quality="${o.quality ?? 'legacy'}">
            <div class="ac-line ac-candidate">${portrait(u,o.id)}<div><small>${icon('star')}${L(o.title)}</small>
              <strong>${L(o.name)}</strong></div>${grade(ui,o)}</div>
            <div class="ac-vitals"><span>HP ${r.hp}</span><span>${icon('move')}${r.mp}</span>
              <span>${icon('bow')}${reach(r.reach)}</span>${r.heal ? `<span>${icon('heal')}${r.heal}</span>` : ''}</div>
            <div class="ac-vitals"><span>${icon('blade')}${T('力量','Might')} ${o.traits.might}</span>
              <span>${icon('move')}${T('敏捷','Agility')} ${o.traits.agility}</span>
              <span>${icon('star')}${T('精神','Spirit')} ${o.traits.spirit}</span></div>
            ${M.combatLine(ui,r)}
            ${birthTraits(ui,o)}
            ${tacticLine(ui,o)}
            <details class="ac-origin"><summary>${L(M.baseRank(u).name)} · ${T('招式与专属天赋','Attacks & talents')}</summary>
              <p>${L(o.description)}</p>${attacks(r.attacks)}
              ${o.talents.map(n=>`<p class="ac-future"><b>Lv.${n.level}　${L(n.name)}</b>${L(n.description)}</p>`).join('')}</details>
            <div class="ac-footer">${o.reason ? warning(o.reason) : o.cell ? `<small>${icon('flag')} ${T('部署', 'Deploy')} · ${place(o.cell)}</small>` : ''}
              <div class="ac-line"><span class="ac-cost">${materials(o.cost)}</span>
              ${command('hire:' + o.id, { kind: 'hireHero', hero: o.id }, T('招募', 'Hire'), o.reason, 'gold')}</div>
            </div></article>`
        }).join('')}</div><div class="ac-filter-empty" hidden>${note(T('没有匹配的英雄。请更改筛选条件。','No matching heroes. Try changing a filter.'))}</div>` + note(s.eco ? T('占领村庄可增加金币收入。也可以在城建的交易页出售多余材料。', 'Claim villages for gold or sell surplus materials in Town.') :
          T('纯解谜章节没有城建物资，可在此查阅英雄资料。', 'Puzzle chapters have no town supplies. You can still inspect the heroes.'))
    }
    function promotion() {
      const next = M.heroUpgrade(s, unit)
      if (next.level > 60) return `<div class="ac-section ac-positive">${icon('crown')} ${T('已达最高等级', 'Maximum level reached')} · Lv. 60</div>`
      const progress = Math.min(100, 100 * hero.xp / next.xp)
      const growth = [[5,T('物防与魔防','Both defenses')],[10,T('物暴','Physical crit')],[20,T('法暴','Magic crit')]]
        .map(([every,name]) => `<span>Lv.${Math.ceil(next.level/every)*every} · ${name} +1%</span>`).join('')
      const xp = `<span class="ac-xp">${next.xp} XP</span>`
      const offers = next.methods.map(method => {
        const price = (method.id === 'resources' ? '' : xp) + (method.id === 'xp' ? '' : materials(next.cost))
        const labels = { xp: T('经验升级', 'Spend XP'), resources: T('资源升级', 'Spend resources'), both: T('升级', 'Level up') }
        return `<div class="ac-method"><div class="ac-line"><span class="ac-cost">${price}</span>
          ${command('level:' + method.id, { kind: 'levelHero', id: unit.id, method: method.id }, labels[method.id], method.reason, 'gold')}</div>
          ${warning(method.reason)}</div>`
      }).join('')
      return `<section class="ac-upgrade">
        <div class="ac-line"><b>${T('下一级', 'Next level')} · Lv. ${next.level}</b><b class="ac-xp">${hero.xp}/${next.xp} XP</b></div>
        <div class="ac-progress"><i style="width:${progress}%"></i></div>
        <p>${L(next.bonus)}</p>
        <div class="combat-growth"><b>${T('下一次属性成长','Next stat increases')}</b>${growth}</div>
        <div class="ac-methods">${offers}</div>
        <small>${T('参战、击杀、施法和夺点可获英雄经验，和晋升经验分开累计。从 25 级起，升级需要经验和资源。',
          'Combat, kills, casting and captures earn hero XP separately from promotion XP. From level 25, upgrades cost both XP and resources.')}</small>
      </section>`
    }
    function growth() {
      const branches = new Map()
      for (const node of M.heroTree(s, unit)) {
        const path = L(node.path)
        if (!branches.has(path)) branches.set(path, [])
        branches.get(path).push(node)
      }
      const tree = [...branches].map(([path, nodes], i) => {
        const levels = nodes.map(n => {
          const full = n.rank >= n.max
          const title = full ? icon('check') + T('已满', 'Max') : icon('plus') + T('投入 1 点', '1 point')
          return `<article class="ac-node ${n.rank ? 'active' : ''} ${n.reason ? 'locked' : ''}">
            <small>Lv. ${n.level}</small><strong>${L(n.name)}</strong>
            <p>${L(n.description)}${n.id==='insight'?T(' 首级起，偶数轮开始时多回 1 点技能点，与静心不叠加。',' From rank 1, gain 1 extra SP at the start of even rounds. Does not stack with an adjacent channeler.'):''}</p>
            <div class="ac-footer">${full ? '' : warning(n.reason)}
              <div class="ac-line"><span class="ac-ranks">${marks(n.rank, n.max)}${n.rank}/${n.max}</span>
              ${command('talent:' + n.id, { kind: 'talent', id: unit.id, talent: n.id }, title, full || n.reason)}</div>
            </div></article>`
        }).join('')
        return `<section class="ac-path ${i === 3 ? 'ac-signature' : ''}" style="--accent:${pathColors[i]}"><h4>${icon(pathway[i])} ${path}</h4>${levels}</section>`
      }).join('')
      return promotion() + `<div class="ac-section"><b>${T('天赋树', 'Talent tree')}</b>
        <b class="ac-positive">${T('可用天赋点', 'Available points')} · ${hero.points}</b></div>
        <p class="ac-caption">${T('从 3 级开始，每 5 级获得 1 点，最多 12 点。25 级和 45 级可学习职业专属天赋。',
          'Gain 1 point every 5 levels from level 3, up to 12. Class talents become available at levels 25 and 45.')}</p>
        <div class="ac-tree">${tree}</div>` +
        note(T('过关时将英雄选为随行老兵，可把等级、天赋和已学技能带入下一章。', 'Choose a hero as a veteran to keep their level, talents and learned skills in the next chapter.'))
    }
    function bond() {
      const list = M.heroBonds(s, unit)
      const cards = list.map(b => {
        const base = !b.type
        const preview = base ? unit : { ...b.candidate.hero.bond, side: 0 }
        const style = M.stats(b.candidate)
        const label = b.active ? icon('check') + T('使用中', 'Active') : base ? T('解除组合', 'Unbind') : T('组合', 'Bond')
        return `<article class="ac-card ac-template ${b.active ? 'ac-owned' : ''}">
          <div class="ac-line ac-candidate">${portrait(preview)}<div>
            <small>${base ? L(hero.title) : b.active ? T('当前组合', 'Current bond') : T('在场兵种', 'Deployed type')}</small>
            <strong>${L(b.name)}</strong></div></div>${attacks(b.attacks)}
          ${M.combatLine(ui,style)}
          <div class="ac-line ac-footer">${b.active ? '' : warning(b.reason)}
            ${command('bond:' + (b.type || 'base') + ':' + b.branch,
              { kind: 'bond', id: unit.id, type: b.type, branch: b.branch }, label, b.active || b.reason, b.active ? '' : 'gold')}
          </div></article>`
      }).join('')
      return note(T('每回合在英雄行动前可更换一次。组合借用兵种招式和基础暴击率，保留英雄的双防、装备与成长。不消耗士兵或材料。选原生攻击可解除。',
        'Change once per turn before acting. Borrow attacks and base crit chances. Keep the hero’s defenses, gear and growth. No troops or materials are spent. Choose native attacks to unbind.')) +
        `<div class="ac-grid">${cards}</div>`
    }
    function study() {
      const catalog = M.studyList(s, unit, { includeLocked: true })
      const learned = catalog.filter(a => a.learned)
      const advanced = catalog.filter(a => a.sanctum)
      const unlocked = advanced.filter(a => a.unlocked).length
      const slots = M.studySlots(unit)
      const remote = s.supply && M.supplyReason(s, { kind: 'learn', id: unit.id })
      const attrs = M.affinities(unit)
      const categories = {
        all: T('全部', 'All'), ready: T('可研习', 'Ready'),
        'magic-buff': T('辅助魔法', 'Support magic'), 'magic-debuff': T('减益魔法', 'Magic debuff'),
        'magic-attack': T('攻击魔法', 'Magic attack'), 'skill-buff': T('增益技能', 'Skill buff'),
        'skill-debuff': T('减益技能', 'Skill debuff'), 'skill-attack': T('攻击技能', 'Skill attack'),
      }
      const key = a => a.school + '-' + (['restore','heal'].includes(a.kind) ? 'buff' : a.kind)
      const eligible = a => !a.learned && !a.reason
      const matches = a => filter === 'all' || (filter === 'ready' ? eligible(a) : filter === 'sanctum' ? a.sanctum : filter === key(a))
      const filters = Object.entries(categories).map(([k, title]) =>
        button('filter:' + k, title + (k === 'ready' ? ' ' + catalog.filter(eligible).length : ''), '', false, filter === k)).join('') +
        button('filter:sanctum', T('圣堂高阶魔法 · 已解锁 ', 'Sanctum spells · Unlocked ') + unlocked + '/' + advanced.length,
          'ac-sanctum', false, filter === 'sanctum')
      const cards = catalog.filter(matches).map(a => {
        const enough = Object.entries(a.need ?? {}).every(([k, n]) => attrs[k] >= n)
        const symbol = { heal: 'heal', restore: 'star', buff: 'sun', debuff: 'moon', attack: a.school === 'magic' ? 'star' : 'blade' }[a.kind]
        const category = a.kind === 'heal' ? T('治疗魔法', 'Healing magic') :
          a.kind === 'restore' ? T('回能魔法', 'SP recovery') : categories[key(a)]
        const action = a.learned ? icon('check') + T('已学会', 'Learned') : T('研习', 'Learn')
        return `<article class="ac-card ac-study ${a.learned ? 'ac-owned' : ''}" data-effect="${a.kind}">
          <div class="ac-line ac-study-title"><span>${icon(symbol)}<b>${L(a.name)}</b></span>
            <small>${category} · ${reach(a.reach)} · ${a.spCost} SP</small></div>
          ${a.damageType?`<span class="study-damage" data-damage="${a.damageType}">${M.damageName(T,a)}${T('伤害',' damage')}</span>`:''}
          <p>${L(a.description)}</p>
          <div class="ac-footer">
            ${a.building && a.unlocked ? `<small class="ac-positive">${icon('check')} ${a.learned ?
              T('随行保留，无需重建圣堂', 'Kept by veterans without rebuilding') : L(a.building)}</small>` : ''}
            <small class="${enough ? 'ac-positive' : 'ac-reason'}">${enough ? icon('check') : icon('info')} ${L(a.requirement)}</small>
            ${a.learned ? '' : warning(a.reason)}
            <div class="ac-line"><span class="ac-cost">${a.learned ? '' : materials(a.cost)}</span>
              ${command('learn:' + a.id, { kind: 'learn', id: unit.id, skill: a.id }, action, !eligible(a), 'gold')}</div>
          </div></article>`
      }).join('')
      return `<div class="ac-section"><b>${T('已研习', 'Learned')} · ${learned.length}/${slots}</b>${marks(learned.length, slots)}</div>
        <p class="ac-caption">${learned.length ? learned.map(a => `<span class="ac-learned">${L(a.name)}</span>`).join(' ') :
          hero ? T('英雄初始有 4 个槽位，每 10 级增加 1 个。冥想天赋也能增加槽位。', 'Heroes start with 4 slots. Gain one every 10 levels or invest in Meditation.') :
          T('先选部队，再核对属性和费用。每项研习占用一个槽位。', 'Choose a unit and check its stats and costs. Each learned ability fills one slot.')}</p>
        ${remote ? note(L(remote)) : ''}
        <div class="ac-filters">${filters}</div>
        ${filter === 'sanctum' ? note(T('圣堂只限制研习。携带已学法术进入下一章，未重建圣堂也能施放。',
          'You only need the Sanctum to learn. Returning veterans can cast these spells before you rebuild.')) : ''}
        <div class="ac-grid">${cards || note(T('没有符合条件的项目。选择「全部」查看要求。', 'No matches. Choose All to inspect the requirements.'))}</div>`
    }

    const panel = tab === 'hire' ? hire() : !unit ? button('tab:hire', T('招募英雄', 'Hire heroes'), 'btn gold') :
      picker() + profile() + ({ growth, bond, study })[tab]()
    const tabsHTML = Object.entries(tabs).map(([key, [symbol, name]]) =>
      button('tab:' + key, icon(symbol) + name, '', false, key === tab)).join('')
    const counts = M.townCounts(s), limits = M.townLimits(s)
    const allowance = s.eco && (tab === 'study' || tab === 'growth') ? ['actions', 'train'].filter(k => limits[k] > 0)
      .map(k => `<span>${k === 'actions' ? T('经营剩余', 'Actions left') : T('特训剩余', 'Training left')} ${limits[k] - counts[k]}/${limits[k]}</span>`).join('') : ''
    const quota = allowance ? note(T('消耗资源升级或研习各占一次特训，纯经验升级不限次。',
      'A level paid with resources or a learned ability uses one training action. XP-only levels are unlimited.')) : ''
    ui.box('academy', T('英雄与研习', 'Heroes & study'),
      `<nav class="ac-tabs">${tabsHTML}</nav>${tab === 'bond' ? '' :
        `<div class="ac-stock">${materials(stock)}${allowance}</div>`}${quota}${panel}`)
    const search=dialog.querySelector('[data-hero-query]')
    dialog.classList.toggle('hiring',!!search)
    if(search){
      // Keep the input mounted during composition and never interpolate a query into markup.
      search.value=hireView.query??''
      const cards=dialog.querySelectorAll('.ac-offer')
      const update=()=>{
        hireView.query=search.value
        const words=search.value.trim().toLowerCase().split(/\s+/)
        let count=0
        for(const card of cards){
          card.hidden=!words.every(w=>keywords.get(card.dataset.template).includes(w))
          if(!card.hidden)count++
        }
        dialog.querySelector('.ac-filter-empty').hidden=count>0
        dialog.querySelector('.ac-search output').textContent=count+' / '+M.heroCount
      }
      search.oninput=()=>{ update(); dialog.scrollTop=0 }
      update()
    }
    for (const select of dialog.querySelectorAll('[data-candidates]')) {
      select.onchange = () => {
        const key = select.dataset.candidates
        showAcademy(ui, 'hire', id, 'all', { ...hireView, [key]: select.value.replace(/^tier/, '') })
        dialog.scrollTop = 0
        dialog.querySelector(`[data-candidates="${key}"]`)?.focus({preventScroll:true})
      }
    }
    dialog.querySelectorAll('[data-material]').forEach(c => c.getContext('2d').drawImage(M.stamp(c.dataset.material), 0, 0))
    const strip = dialog.querySelector('.ac-roster')
    const chosen = strip?.querySelector('[aria-pressed=true]')
    if (chosen) strip.scrollLeft = chosen.offsetLeft - (strip.clientWidth - chosen.offsetWidth) / 2

    let busy = false
    ui.bind(e => {
      const target = e.target.closest('[data-academy]')
      if (!target || target.disabled || busy) return
      e.stopPropagation()
      const key = target.dataset.academy, [op, arg] = key.split(':')
      if(op==='reset'){
        showAcademy(ui,'hire',id)
        dialog.scrollTop=0
        return
      }
      if (op === 'town') return M.showEconomy(ui, 'city')
      if (op === 'locate') return ui.locate(unit)
      if (op === 'tab' || op === 'unit' || op === 'filter') {
        showAcademy(ui, op === 'tab' ? arg : tab, op === 'unit' ? +arg : unit?.id,
          op === 'filter' ? arg : op === 'tab' ? 'all' : filter)
        if (op !== 'filter') dialog.scrollTop = 0
        return
      }
      const action = orders.get(key)
      if (!action) return
      busy = true
      const scroll = dialog.scrollTop
      ui.act(action, fresh => {
        const hired = op === 'hire' && fresh.s.units.find(u => !u.side && M.heroInfo(u)?.id === action.hero)
        showAcademy(fresh, hired ? 'growth' : tab, hired ? hired.id : unit.id, filter)
        fresh.dialog.scrollTop = hired ? 0 : scroll
      })
    })
  }
  M.showAcademy = showAcademy
  M.heroBadge = grade
  M.tacticLine = tacticLine
  M.birthTraits = birthTraits
})()
