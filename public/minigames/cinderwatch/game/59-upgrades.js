// The wallet is derived from personal bests and purchased ranks. Replaying a
// victory or reloading a checkpoint cannot credit or spend the same stars twice.
const WatchUpgrades = (() => {
  const key = 'pixel-repair-lab:cinderwatch:upgrades';
  const kinds = ['building', 'lightning', 'reinforce'];
  const prices = [1, 3, 6, 10, 15];
  const stages = 50;
  const frontierLimit = Number.MAX_SAFE_INTEGER - stages * 3;
  const rating = (lives, max) => lives >= max ? 3 : lives >= max / 2 ? 2 : lives > 0 ? 1 : 0;
  const valid = (n, max) => Number.isInteger(n) && n >= 0 && n <= max ? n : 0;
  let data = { stars: {}, frontier: 0, ranks: {} };
  let localOnly = false;

  function earned() {
    return Object.values(data.stars).reduce((sum, stars) => sum + stars, data.frontier);
  }
  function rank(kind) { return data.ranks[kind] || 0; }
  function best(level) { return data.stars[level] || 0; }
  function price(kind) { return prices[rank(kind)] || 0; }
  function spent() {
    return kinds.reduce((sum, kind) => sum + prices.slice(0, rank(kind)).reduce((a, b) => a + b, 0), 0);
  }
  function balance() { return earned() - spent(); }
  function save() {
    try { localStorage.setItem(key, JSON.stringify(data)); }
    catch { localOnly = true; }
  }
  function load() {
    if (localOnly) return;
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); }
    catch { return; }
    if (!saved) return;
    data = { stars: {}, frontier: valid(saved.frontier, frontierLimit), ranks: {} };
    for (let i = 1; i <= stages; i++) {
      const stars = valid(saved.stars?.[i], 3);
      if (stars) data.stars[i] = stars;
    }
    for (const kind of kinds) data.ranks[kind] = valid(saved.ranks?.[kind], prices.length);
    if (balance() < 0) data.ranks = {};
  }
  function init(maxLives) {
    load();
    // Earlier versions of the arcade kept the highest life total for each win.
    let changed = false;
    try {
      for (let i = 1; i <= stages; i++) {
        const id = 'mini-cinderwatch-' + String(i).padStart(2, '0');
        const lives = valid(Number(localStorage.getItem('pixel-repair-lab:mini-best:' + id)), maxLives);
        const stars = lives ? rating(lives, maxLives) : localStorage.getItem('pixel-repair-lab:mini-campaign:won:' + id) ? 1 : 0;
        if (stars > best(i)) { data.stars[i] = stars; changed = true; }
      }
    } catch { localOnly = true; }
    if (changed) save();
  }
  function award(level, lives, maxLives) {
    if (!valid(level, stages) || !valid(lives, maxLives)) return 0;
    load();
    const stars = rating(lives, maxLives), extra = stars - best(level);
    if (extra <= 0) return 0;
    data.stars[level] = stars;
    save();
    return extra;
  }
  function advance(frontier) {
    load();
    if (!valid(frontier, frontierLimit) || frontier <= data.frontier) return false;
    data.frontier = frontier;
    save();
    return true;
  }
  function buy(kind) {
    if (!kinds.includes(kind)) return false;
    load();
    const cost = price(kind);
    if (!cost || balance() < cost) return false;
    data.ranks[kind] = rank(kind) + 1;
    save();
    return true;
  }
  function refund() {
    load();
    data.ranks = {};
    save();
  }
  return { init, award, advance, rating, best, buy, refund, balance, spent, price, rank,
    maxRank: prices.length, localOnly: () => localOnly };
})();
