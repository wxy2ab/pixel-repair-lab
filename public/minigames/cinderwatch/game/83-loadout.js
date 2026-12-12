// Keep an editable copy until confirmation. The HUD, shortcuts, builds and
// commander all read the same four slots, in the order shown here.
const WatchLoadout = (() => {
  const key = 'pixel-repair-lab:cinderwatch:loadout';
  const defaults = TOWER_KINDS.slice(), catalogue = Object.keys(TOWER);
  const valid = list => Array.isArray(list) && list.length === defaults.length &&
    new Set(list).size === list.length && list.every(k => catalogue.includes(k)) &&
    list.some(k => TOWER[k].air);
  let temporary = false;
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (valid(saved)) TOWER_KINDS.splice(0, defaults.length, ...saved);
  } catch { /* Missing storage or an unreadable save leaves the original team in place. */ }

  const get = id => document.getElementById(id);
  const brief = get('watch').querySelector('.brief');
  const trigger = get('watch-loadout'), panel = get('loadout-panel');
  const back = get('loadout-close'), reset = get('loadout-reset'), save = get('loadout-save');
  const slots = get('loadout-slots'), options = get('loadout-options');
  const scroll = panel.querySelector('.loadout-scroll'), jump = get('loadout-jump');
  const t = (zh, en) => CinderText.zh() ? zh : en;
  const name = k => CinderText.label(TOWER[k].name);
  const open = () => !panel.hidden;
  let draft, selected;

  function icon(kind) {
    const id = TOWER[kind].icon, canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = PX.iconSize(id);
    canvas.setAttribute('aria-hidden', 'true');
    PX.icon(canvas.getContext('2d'), id, 0, 0, 1);
    return canvas;
  }
  function summary() {
    const title = t('防御塔阵容', 'Loadout');
    trigger.title = title + ' · ' + TOWER_KINDS.map(name).join(t('、', ', '));
    trigger.setAttribute('aria-label', trigger.title);
    const icons = document.createElement('span');
    icons.append(...TOWER_KINDS.map(icon));
    trigger.replaceChildren(title + ' ›', icons);
    get('loadout-storage').textContent = temporary ? t('无法保存，阵容仅本次有效。', 'Storage unavailable. Lineup for this visit only.') : '';
  }

  for (let i = 0; i < defaults.length; i++) {
    const slot = document.createElement('button');
    slot.dataset.slot = i + 1;
    slot.innerHTML = '<b></b><span></span>';
    slot.querySelector('b').textContent = i + 1;
    slot.onclick = () => { selected = i; draw(); };
    slots.appendChild(slot);
  }
  for (const kind of catalogue) {
    const button = document.createElement('button');
    button.dataset.tower = kind;
    button.append(icon(kind), document.createElement('span'), document.createElement('b'));
    button.onclick = () => {
      const other = draft.indexOf(kind);
      if (other >= 0) draft[other] = draft[selected];
      draft[selected] = kind;
      draw();
    };
    options.appendChild(button);
  }

  function guide(kind) {
    const def = TOWER[kind], route = get('loadout-route');
    panel.querySelector('.loadout-summary strong').textContent = name(kind);
    panel.querySelector('.loadout-summary span').textContent =
      (def.air ? t('对空对地', 'Air + ground') : t('仅对地', 'Ground only')) +
      ' · ' + def.cost[0] + t(' 金币', ' gold');
    get('loadout-description').textContent = def.desc.map(CinderText.label).join(t('，', ' '));
    const stages = TowerPath.guide(kind);
    route.replaceChildren();
    function section(title, upgrades) {
      const heading = document.createElement('b');
      heading.textContent = title;
      route.appendChild(heading);
      for (const step of upgrades) {
        const line = document.createElement('div'), label = document.createElement('strong');
        label.textContent = step.name;
        line.append(label, ' · ' + step.detail);
        route.appendChild(line);
      }
    }
    section(t('基础升级 3 次 → 分支二选一', '3 base upgrades → Choose a branch'), stages.slice(0, 2));
    section((kind === 'guard' ? t('加快攻击与增援', 'Faster attacks and reinforcements') : t('提高攻速', 'Faster attacks')) +
      t(' → 依次进化', ' → Evolve twice'), stages.slice(2));
  }

  function draw() {
    get('loadout-title').textContent = t('防御塔阵容', 'Tower loadout');
    get('loadout-shared').textContent = t('与 AI 共用', 'Shared with AI');
    back.setAttribute('aria-label', t('取消编辑', 'Cancel changes'));
    reset.textContent = t('恢复默认', 'Defaults');
    get('loadout-help').textContent = t('先点阵位，再点塔替换。选已上阵的塔可交换位置。',
      'Pick a slot, then a tower. Pick a deployed tower to swap slots.');
    slots.setAttribute('aria-label', t('上阵顺序', 'Deployment order'));
    options.setAttribute('aria-label', t('可选防御塔', 'Available towers'));
    for (const [i, slot] of [...slots.children].entries()) {
      slot.setAttribute('aria-pressed', i === selected);
      slot.querySelector('span').textContent = name(draft[i]);
    }
    for (const button of options.children) {
      const kind = button.dataset.tower, position = draft.indexOf(kind);
      button.setAttribute('aria-pressed', position === selected);
      button.querySelector('span').textContent = name(kind);
      button.querySelector('b').textContent = position < 0 ? '' : position + 1;
    }
    guide(draft[selected]);
    save.disabled = !valid(draft);
    save.textContent = t('确定阵容', 'Apply');
    const hint = get('loadout-hint');
    if (save.disabled) hint.textContent = t('至少保留一座能对空的塔。', 'Keep a tower that can hit flyers.');
    else if (temporary) hint.textContent = t('无法保存，仅本次有效。', 'Storage unavailable. This visit only.');
    else if (matchMedia('(pointer: coarse)').matches) hint.textContent = t('战斗中轻点旗帜选塔。', 'Tap a flag to pick a tower in battle.');
    else hint.textContent = t('战斗中可按 1–4 选塔。', 'Press 1–4 to select a tower in battle.');
    updateJump();
  }
  // Small game frames can only show part of the upgrade tree at a time.
  function updateJump() {
    if (!open()) return;
    jump.hidden = temporary || save.disabled || scroll.scrollHeight <= scroll.clientHeight;
    get('loadout-hint').hidden = !jump.hidden;
    jump.textContent = scroll.scrollTop > 0 ? t('↑ 返回选塔', '↑ Towers') : t('查看升级路线 ↓', 'Upgrades ↓');
  }
  scroll.onscroll = updateJump;
  window.addEventListener('resize', updateJump);
  jump.onclick = () => { scroll.scrollTop = scroll.scrollTop > 0 ? 0 : scroll.scrollHeight; };
  function close() {
    panel.hidden = true;
    brief.hidden = false;
    trigger.setAttribute('aria-expanded', 'false');
    if (!trigger.hidden) trigger.focus({ preventScroll: true });
  }
  function update(ready) {
    trigger.hidden = !ready;
    if (!ready) {
      if (open()) close();
      return;
    }
    summary();
    if (open()) draw();
  }
  trigger.onclick = () => {
    if (trigger.hidden || brief.hidden || get('watch').hidden) return;
    draft = TOWER_KINDS.slice();
    selected = 0;
    brief.hidden = true;
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    draw();
    scroll.scrollTop = 0;
    back.focus({ preventScroll: true });
  };
  back.onclick = close;
  reset.onclick = () => { draft = defaults.slice(); selected = 0; draw(); };
  function apply() {
    if (!open() || !valid(draft)) return false;
    TOWER_KINDS.splice(0, defaults.length, ...draft);
    try { localStorage.setItem(key, JSON.stringify(draft)); temporary = false; }
    catch { temporary = true; }
    summary();
    close();
    return true;
  }
  save.onclick = apply;
  return { update, open, close, apply };
})();
