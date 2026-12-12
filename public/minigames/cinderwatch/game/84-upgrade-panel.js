// A shared loadout for numbered battles and endless expeditions. Purchases
// are only available before deployment or after combat has stopped.
const WatchHall = (() => {
  const menu = document.getElementById('watch');
  const brief = menu.querySelector('.brief');
  const shop = document.getElementById('upgrade-panel');
  const trigger = document.getElementById('watch-upgrades');
  const result = document.getElementById('watch-reward');
  const back = document.getElementById('upgrade-close');
  const refund = document.getElementById('upgrade-refund');
  const wallet = WatchUpgrades;
  const t = (zh, en) => CinderText.zh() ? zh : en;
  const branches = {
    building: ['建筑', 'Buildings'],
    lightning: ['闪电', 'Lightning'],
    reinforce: ['援军', 'Reinforcements'],
  };
  const rows = new Map();
  let confirming = false, phase = '', reward = 0;
  const open = () => !shop.hidden;
  const stars = n => '★'.repeat(n) + '☆'.repeat(3 - n);

  function preview(kind, rank) {
    if (kind === 'building') return '+' + rank * 10 + '%';
    const s = WatchSkills.config(kind, rank);
    if (kind === 'lightning') return t('秒伤 ', 'DPS ') + s.dps + t(' · 半径 ', ' · Radius ') + s.radius.toFixed(1);
    return t('生命 ', 'HP ') + s.hp + t(' · 攻击 ', ' · ATK ') + s.damage + ' · ' + s.duration + t(' 秒', 's');
  }
  function notes(kind) {
    if (kind === 'building') return t('所有建筑的伤害和卫兵生命', 'All building damage and guard health');
    const s = WatchSkills.config(kind);
    const effect = kind === 'lightning' ? t('对空对地，持续 ' + s.duration + ' 秒', 'Air and ground for ' + s.duration + 's')
      : t('召唤 ' + s.count + ' 人拦截地面敌人', s.count + ' guards block the road');
    return effect + t(' · 冷却 ' + s.cooldown + ' 秒', ' · ' + s.cooldown + 's cooldown');
  }

  for (const kind of Object.keys(branches)) {
    const row = document.createElement('div');
    row.className = 'upgrade-row';
    row.dataset.branch = kind;
    row.innerHTML = '<i aria-hidden="true"></i><div class="upgrade-copy"><div><strong></strong><span class="rank"></span></div>' +
      '<small></small><div class="upgrade-values"></div></div><button></button>';
    const buy = row.querySelector('button');
    buy.dataset.upgrade = kind;
    buy.onclick = () => {
      if (!open()) return;
      confirming = false;
      wallet.buy(kind);
      draw();
    };
    rows.set(kind, row);
    shop.querySelector('.upgrade-rows').appendChild(row);
  }

  function draw() {
    const available = wallet.balance();
    const best = watchLevel && wallet.best(watchLevel);
    trigger.textContent = t('星星升级', 'Star upgrades') + '  ★ ' + available + ' ›';
    if (best && phase !== 'won') {
      const record = document.createElement('span');
      record.textContent = t('本关 ', 'Best ') + stars(best);
      trigger.appendChild(record);
    }
    result.hidden = phase !== 'won';
    if (!result.hidden) {
      const score = wallet.rating(G.lives, G.maxLives);
      result.textContent = stars(score) + (reward ? t('   获得 ', '   Earned ') + '+' + reward + ' ★'
        : t('   已领过本档奖励', '   Already earned'));
    }
    if (!open()) return;
    document.getElementById('upgrade-title').textContent = t('星星升级', 'Star upgrades');
    document.getElementById('star-balance').textContent = t('可用 ', 'Available ') + '★ ' + available;
    back.setAttribute('aria-label', t('返回', 'Back'));
    for (const [kind, row] of rows) {
      const name = t(...branches[kind]);
      const rank = wallet.rank(kind), cost = wallet.price(kind);
      row.querySelector('strong').textContent = name;
      row.querySelector('.rank').textContent = 'Lv. ' + rank + ' / ' + wallet.maxRank;
      row.querySelector('small').textContent = notes(kind);
      const values = row.querySelector('.upgrade-values');
      values.textContent = preview(kind, rank);
      if (cost) {
        const after = document.createElement('b');
        after.textContent = ' → ' + preview(kind, rank + 1);
        values.appendChild(after);
      }
      const buy = row.querySelector('button');
      buy.disabled = !cost || available < cost;
      buy.textContent = cost ? t('升级', 'Upgrade') + '  ★ ' + cost : t('已满级', 'Maxed');
      buy.setAttribute('aria-label', name + ' · ' + buy.textContent);
    }
    const spent = wallet.spent();
    refund.hidden = !spent;
    refund.textContent = confirming ? t('确认重置', 'Confirm') : t('重置', 'Reset');
    document.getElementById('upgrade-hint').textContent = confirming
      ? t('重置全部等级，退回 ' + spent + ' 颗星。', 'Refund all ' + spent + ' spent stars and reset all ranks?')
      : wallet.localOnly() ? t('本机存储不可用，升级仅本次有效。', 'Storage unavailable. Upgrades last for this visit.')
      : t('通关 1 星，保留至少一半生命 2 星，满生命 3 星。重玩只补差额，无尽每张地图首次守住得 1 星。',
        'Clear for 1 star, keep half your lives for 2, or all for 3. Replays pay the difference. Each new endless map cleared earns 1.');
  }

  function close() {
    confirming = false;
    shop.hidden = true;
    brief.hidden = false;
    trigger.setAttribute('aria-expanded', 'false');
    if (!menu.hidden) trigger.focus({ preventScroll: true });
  }
  function update(next, restarting, earned) {
    phase = next;
    reward = earned;
    trigger.hidden = restarting || !['ready', 'won', 'lost'].includes(phase);
    if (trigger.hidden && open()) close();
    if (!menu.hidden) draw();
  }
  trigger.onclick = () => {
    if (trigger.hidden || menu.hidden || brief.hidden) return;
    wallet.init(G.maxLives);
    brief.hidden = true;
    shop.hidden = false;
    shop.scrollTop = 0;
    trigger.setAttribute('aria-expanded', 'true');
    draw();
    back.focus({ preventScroll: true });
  };
  back.onclick = close;
  refund.onclick = () => {
    if (confirming) wallet.refund();
    confirming = !confirming;
    draw();
  };
  return { update, open, close };
})();
