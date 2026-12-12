// Adapter for the local arcade player. Simulation, controls and rendering stay
// in Cinderwatch. Numbered runs end at the first boss, free runs keep travelling.
const watchStation = (() => {
  const panel = document.getElementById('watch');
  const primary = document.getElementById('primary');
  const secondary = document.getElementById('secondary');
  const saveKey = 'pixel-repair-lab:cinderwatch:pass';
  let phase = 'loading', confirming = false, wasPlaying = false;
  let checkpoint, currentBoard = 0, dirty = true, reward = 0;
  const t = (zh, en) => document.documentElement.lang === 'zh' ? zh : en;

  // Each new battlefield replaces the old one, and starts with fresh towers,
  // lives and gold. Save at that boundary rather than serializing Three meshes.
  if (!watchLevel) {
    try {
      const data = JSON.parse(localStorage.getItem(saveKey));
      if (data && Number.isInteger(data.level) && data.level >= 1 && data.level < 1000 &&
          Number.isInteger(data.seed) && data.seed > 0 && data.seed < 20000 &&
          BIOMES.some(b => b.key === data.biome)) {
        Object.assign(HASH, { seed: data.seed, level: data.level, board: data.level, biome: data.biome });
        checkpoint = data;
      }
    } catch { /* A new free run works without storage. */ }
  }
  function savePass(clear) {
    try {
      if (clear) localStorage.removeItem(saveKey);
      else localStorage.setItem(saveKey, JSON.stringify({
        level: G.level, seed: G.boardSeed - 1, biome: G.B.bio.key, slain: G.slain, pressure: G.press,
      }));
    } catch { /* Storage may be unavailable. */ }
  }

  function show() {
    const ready = phase === 'ready', won = phase === 'won';
    panel.hidden = !(ready || confirming || won || phase === 'lost');
    WatchLoadout.update(ready && !confirming);
    WatchHall.update(phase, confirming, reward);
    if (panel.hidden) return;
    const place = CinderText.label(G.B.bio.name);
    const stage = watchLevel ? t('第 ' + watchLevel + ' 关', 'Level ' + watchLevel) : t('无尽模式', 'Endless');
    panel.dataset.screen = confirming ? 'confirm' : phase;
    panel.querySelector('.eyebrow').textContent = stage + '  ·  ' + place;
    const title = panel.querySelector('h1'), desc = panel.querySelector('p');
    const siege = document.getElementById('watch-siege');
    siege.textContent = ready && !confirming ? Siege.brief() : '';
    siege.hidden = !siege.textContent;
    secondary.hidden = false;
    if (confirming) {
      title.textContent = t('放弃本局？', 'Start over?');
      desc.textContent = watchLevel ? t('本关将从第一波重新开始。', 'Restart this level from wave one.')
        : t('本次远征的存档将清除，从第一波重新开始。', 'This clears the checkpoint and starts a new run at wave one.');
      primary.textContent = t('保留本局', 'Keep playing');
      secondary.textContent = t('确认重开', 'Restart');
    } else if (ready) {
      const boss = MON[bossType()];
      title.textContent = checkpoint ? t('从第 ' + waveNumber() + ' 波接着守', 'Resume from wave ' + waveNumber())
        : watchLevel ? t('第 5 波首领 · ', 'Wave 5 boss · ') + CinderText.label(boss.name) : t('烽火长明', 'Endless watch');
      desc.textContent = watchLevel
        ? CinderText.label(boss.tip) + t('首领突破防线即失败。点旗帜建塔，再点塔升级。', ' If the boss gets through, you lose. Tap a flag to build and a tower to upgrade.')
        : t('每五波转战新地貌。点旗帜随时接管，抵达新战场自动存档。', 'Travel every five waves. Tap a flag to take over. Each new battlefield is a checkpoint.');
      primary.textContent = watchLevel ? t('亲自指挥', 'Take command') : t('AI 指挥', 'AI command');
      secondary.textContent = watchLevel ? t('AI 指挥', 'AI command') : t('亲自指挥', 'Take command');
    } else {
      title.textContent = won ? t('烽火守住了', 'The beacon stands') : G.lives > 0
        ? t('首领突破了防线', 'The boss broke through') : t('烽火熄灭', 'The beacon fell');
      const score = won ? t('剩余生命 ' + G.lives, G.lives + ' lives left') : t('战至第 ' + waveNumber() + ' 波', 'Reached wave ' + waveNumber());
      desc.textContent = score + t('  ·  击退 ' + G.slain + ' 个敌人', '  ·  ' + G.slain + ' foes stopped');
      primary.textContent = t('再来一局', 'Play again');
      secondary.hidden = true;
    }
  }

  function report(next) {
    if (phase === next) return;
    phase = next;
    show();
    window.frameElement?.dispatchEvent(new Event('station-game-phase'));
  }
  function sync() {
    if (phase !== 'playing' && phase !== 'paused') return;
    if (!watchLevel && G.level > currentBoard && G.phase === 'play') {
      currentBoard = G.level;
      savePass(false);
    }
    const next = G.paused ? 'paused' : 'playing';
    if (next !== phase) {
      AU.setPaused(G.paused);
      report(next);
    }
  }
  function launch(manual) {
    if (phase !== 'ready' || confirming) return;
    // The arcade shell's Start button is outside this frame.
    if (WatchLoadout.open() && !WatchLoadout.apply()) return;
    UI.setManual(manual);
    UI.titleT = 7;
    // In manual play the opening patrol waits for the countdown, including
    // when the player calls the first wave ahead of time.
    if (manual) G.vanguard = G.mons.splice(0);
    G.openingTime = G.nextIn = manual ? 14 : 2;
    AU.unlock();
    report('playing');
    window.focus();
  }
  function pause() {
    if (phase !== 'playing') return;
    UI.cancelSkill();
    G.paused = true;
    sync();
  }
  function resume() {
    if (phase !== 'paused') return;
    if (confirming) cancel();
    G.paused = false;
    sync();
  }
  function reset() {
    if (!watchLevel) savePass(true);
    report('loading');
    location.reload();
  }
  function restart() {
    if (phase === 'won' || phase === 'lost') return reset();
    if (confirming || phase === 'loading') return;
    wasPlaying = phase === 'playing';
    pause();
    confirming = true;
    show();
    primary.focus();
  }
  function cancel() {
    confirming = false;
    show();
    if (wasPlaying) resume();
  }
  function finish() {
    if (phase === 'won' || phase === 'lost') return true;
    if (G.phase !== 'defeat' && !(watchLevel && G.phase === 'clear')) return false;
    const won = G.phase === 'clear' && G.lives > 0 && G.bossDown;
    if (won && watchLevel) reward = WatchUpgrades.award(watchLevel, G.lives, G.maxLives);
    if (!watchLevel) savePass(true);
    UI.closeMenu();
    AU.setPaused(true);
    report(won ? 'won' : 'lost');
    return true;
  }
  function visibility() {
    if (document.hidden) pause();
    AU.setPaused(document.hidden || phase !== 'playing');
  }

  // Canvas input is registered on window. Keep pointer and key events on
  // the HTML controls out of the game's selection, speed and wave shortcuts.
  const canvas = document.getElementById('gl');
  canvas.addEventListener('pointerdown', () => canvas.focus({ preventScroll: true }));
  for (const type of ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchend', 'wheel']) {
    panel.addEventListener(type, event => event.stopPropagation());
  }
  document.addEventListener('keydown', event => {
    if (panel.hidden) return;
    event.stopPropagation();
    if (WatchLoadout.open()) {
      if (event.key === 'Escape') WatchLoadout.close();
    } else if (WatchHall.open()) {
      if (event.key === 'Escape') WatchHall.close();
    } else if (event.key === 'Escape' && confirming) cancel();
    else if (event.key === 'Enter' && event.target.tagName !== 'BUTTON') primary.click();
  });
  primary.onclick = () => confirming ? cancel() : phase === 'ready' ? launch(!!watchLevel) : reset();
  secondary.onclick = () => confirming ? reset() : launch(!watchLevel);
  window.addEventListener('resize', () => { dirty = true; });

  function idle() {
    if (phase === 'playing' || (phase === 'paused' && !confirming)) return false;
    if (dirty) {
      applyCamera();
      renderFrame();
      dirty = false;
    }
    return true;
  }
  function init() {
    currentBoard = G.level;
    if (Number.isSafeInteger(checkpoint?.slain) && checkpoint.slain >= 0) G.slain = checkpoint.slain;
    if (Number.isFinite(checkpoint?.pressure)) G.press = clamp(checkpoint.pressure, .6, 2.2);
    UI.setManual(true);
    step(.001);
    R.fade = 1;
    idle();
    document.getElementById('load').remove();
    phase = 'ready';
    show();
    window.stationGame = {
      phase: () => phase, start: () => launch(!!watchLevel), pause, resume, restart,
      cancelAction() {
        if (WatchLoadout.open()) WatchLoadout.close();
        else if (WatchHall.open()) WatchHall.close();
        else if (confirming) cancel();
        else if (UI.skill || UI.menu || UI.armed) UI.closeMenu();
        else return false;
        return true;
      },
      recordValue: () => watchLevel ? G.lives : waveNumber(),
      setMuted: muted => {
        AU.stationMuted = muted;
        AU.setMuted(localMute());
      },
      setLocale: locale => {
        document.documentElement.lang = locale === 'zh' ? 'zh' : 'en';
        show();
      },
    };
  }
  function localMute() {
    try { return localStorage.getItem('cinderwatch.muted') === '1'; }
    catch { return false; }
  }
  return { init, idle, sync, visibility, finish };
})();
