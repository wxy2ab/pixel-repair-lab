// Kept self-contained so the userscript can run this function in a dedicated Worker.
function solveSokoban(rows, options = {}) {
  const started = performance.now();
  const deadline = started + (options.maxMs ?? 20000);
  const maxStates = options.maxStates ?? 200000;
  let expanded = 0;
  const finish = (status, fields = {}) => ({
    status, moves: "", expanded, elapsedMs: Math.round(performance.now() - started), ...fields,
  });

  if (!Array.isArray(rows) || !rows.length || rows.some(row => typeof row !== "string")) {
    return finish("invalid", { reason: "rows" });
  }
  const stride = rows.reduce((width, row) => Math.max(width, row.length), 0) + 2;
  const size = stride * (rows.length + 2);
  if (size > 1000000) return finish("limit", { reason: "memory" });
  // A border of walls also pads missing cells in ragged XSB rows.
  const floor = new Uint8Array(size);
  const goalAt = new Uint8Array(size);
  const boxes = [];
  const goals = [];
  let player = -1;
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const cell = (y + 1) * stride + x + 1;
      const tile = rows[y][x];
      if (tile === "#") continue;
      if (!" -_@$.*+".includes(tile)) return finish("invalid", { reason: "tile" });
      floor[cell] = 1;
      if (tile === "." || tile === "*" || tile === "+") {
        goals.push(cell);
        goalAt[cell] = 1;
      }
      if (tile === "$" || tile === "*") boxes.push(cell);
      if (tile === "@" || tile === "+") {
        if (player !== -1) return finish("invalid", { reason: "player" });
        player = cell;
      }
    }
  }
  if (player === -1) return finish("invalid", { reason: "player" });
  if (!boxes.length || boxes.length !== goals.length) return finish("invalid", { reason: "counts" });
  if (boxes.every(box => goalAt[box])) return finish("solved", { pushes: 0 });
  if (size * (goals.length + 8) > 24000000) return finish("limit", { reason: "memory" });

  const offsets = [-stride, stride, -1, 1];
  const letters = "UDLR";
  const queue = new Int32Array(size);
  const liveBoxCell = new Uint8Array(size);
  const distanceTo = [];
  for (const goal of goals) {
    if (performance.now() >= deadline) return finish("limit", { reason: "time" });
    // Reverse a push only if there was also room for the player behind the box.
    const distances = new Int32Array(size).fill(-1);
    distances[goal] = 0;
    queue[0] = goal;
    let tail = 1;
    for (let head = 0; head < tail; head++) {
      const here = queue[head];
      liveBoxCell[here] = 1;
      for (const offset of offsets) {
        const from = here - offset;
        if (floor[from] && floor[from - offset] && distances[from] === -1) {
          distances[from] = distances[here] + 1;
          queue[tail++] = from;
        }
      }
    }
    distanceTo.push(distances);
  }

  // Minimum-cost box-to-goal matching (Hungarian algorithm). An unreachable
  // perfect matching rules out the layout even if every box can reach some goal.
  const count = boxes.length;
  const boxPotential = new Float64Array(count + 1);
  const goalPotential = new Float64Array(count + 1);
  const assignedBox = new Int32Array(count + 1);
  const previousGoal = new Int32Array(count + 1);
  const slack = new Float64Array(count + 1);
  const used = new Uint8Array(count + 1);
  function matchingCost(layout) {
    boxPotential.fill(0);
    goalPotential.fill(0);
    assignedBox.fill(0);
    for (let box = 1; box <= count; box++) {
      if (count > 32 && performance.now() >= deadline) return NaN;
      assignedBox[0] = box;
      slack.fill(Infinity);
      used.fill(0);
      let goal = 0;
      do {
        used[goal] = 1;
        const activeBox = assignedBox[goal];
        let delta = Infinity, nextGoal = 0;
        for (let j = 1; j <= count; j++) {
          if (used[j]) continue;
          const distance = distanceTo[j - 1][layout[activeBox - 1]];
          if (distance !== -1) {
            const cost = distance - boxPotential[activeBox] - goalPotential[j];
            if (cost < slack[j]) {
              slack[j] = cost;
              previousGoal[j] = goal;
            }
          }
          if (slack[j] < delta) { delta = slack[j]; nextGoal = j; }
        }
        if (delta === Infinity) return Infinity;
        for (let j = 0; j <= count; j++) {
          if (used[j]) {
            boxPotential[assignedBox[j]] += delta;
            goalPotential[j] -= delta;
          } else {
            slack[j] -= delta;
          }
        }
        goal = nextGoal;
      } while (assignedBox[goal]);
      while (goal !== 0) {
        const last = previousGoal[goal];
        assignedBox[goal] = assignedBox[last];
        goal = last;
      }
    }
    return -goalPotential[0];
  }

  const occupied = new Uint8Array(size);
  const hereRegion = new Uint8Array(size);
  const nextRegion = new Uint8Array(size);
  const walkDirection = new Int8Array(size);
  function markRegion(start, region, recordWalk = false) {
    region.fill(0);
    region[start] = 1;
    queue[0] = start;
    let tail = 1, lowest = start;
    for (let head = 0; head < tail; head++) {
      const cell = queue[head];
      for (let dir = 0; dir < offsets.length; dir++) {
        const next = cell + offsets[dir];
        if (!floor[next] || occupied[next] || region[next]) continue;
        region[next] = 1;
        if (recordWalk) walkDirection[next] = dir;
        lowest = Math.min(lowest, next);
        queue[tail++] = next;
      }
    }
    return lowest;
  }
  function solution(last) {
    const pushes = [];
    for (let push = last; push; push = push.previous) pushes.push(push);
    occupied.fill(0);
    for (const box of boxes) occupied[box] = 1;
    let walker = player;
    const moves = [];
    for (const { from, dir } of pushes.reverse()) {
      markRegion(walker, hereRegion, true);
      const walk = [];
      for (let at = from - offsets[dir]; at !== walker;) {
        const step = walkDirection[at];
        walk.push(letters[step]);
        at -= offsets[step];
      }
      moves.push(walk.reverse().join(""), letters[dir]);
      occupied[from] = 0;
      occupied[from + offsets[dir]] = 1;
      walker = from;
    }
    return finish("solved", { moves: moves.join(""), pushes: pushes.length });
  }
  function frozenSquare(box) {
    // No member of a filled 2×2 square can be the first to move.
    for (const side of [-1, 1]) {
      for (const vertical of [-stride, stride]) {
        const cells = [box, box + side, box + vertical, box + side + vertical];
        if (cells.every(p => !floor[p] || occupied[p]) &&
            cells.some(p => occupied[p] && !goalAt[p])) return true;
      }
    }
    return false;
  }

  const cost = matchingCost(boxes);
  if (Number.isNaN(cost)) return finish("limit", { reason: "time" });
  if (cost === Infinity) return finish("unsolvable");
  for (const box of boxes) occupied[box] = 1;
  if (boxes.some(frozenSquare)) return finish("unsolvable");
  const region = markRegion(player, hereRegion);
  const seen = new Set([boxes.join(",") + ":" + region]);
  const costs = new Map();
  // Integer buckets favor pushes that reduce the matching distance.
  const buckets = [];
  let priority = cost * 3;
  buckets[priority] = [{ layout: boxes, player, depth: 0, push: null }];
  let lastReport = started;
  while (priority < buckets.length) {
    const state = buckets[priority]?.pop();
    if (!state) { priority++; continue; }
    const now = performance.now();
    if (now >= deadline) return finish("limit", { reason: "time" });
    if (maxStates < 1) return finish("limit", { reason: "states" });
    if (options.onProgress && now - lastReport >= 250) {
      options.onProgress({ expanded, visited: seen.size, elapsedMs: Math.round(now - started) });
      lastReport = now;
    }
    expanded++;
    occupied.fill(0);
    for (const box of state.layout) occupied[box] = 1;
    markRegion(state.player, hereRegion);
    for (let i = 0; i < count; i++) {
      const from = state.layout[i];
      for (let dir = 0; dir < offsets.length; dir++) {
        const to = from + offsets[dir];
        if (!hereRegion[from - offsets[dir]] || !liveBoxCell[to] || occupied[to]) continue;
        occupied[from] = 0;
        occupied[to] = 1;
        const frozen = frozenSquare(to);
        const nextAnchor = frozen ? -1 : markRegion(from, nextRegion);
        occupied[to] = 0;
        occupied[from] = 1;
        if (frozen) continue;
        const layout = state.layout.slice();
        layout[i] = to;
        layout.sort((a, b) => a - b);
        const layoutKey = layout.join(",");
        const key = layoutKey + ":" + nextAnchor;
        if (seen.has(key)) continue;
        let remaining = costs.get(layoutKey);
        if (remaining === undefined) {
          remaining = matchingCost(layout);
          if (Number.isNaN(remaining)) return finish("limit", { reason: "time" });
          if (costs.size >= 50000) costs.clear();
          costs.set(layoutKey, remaining);
        }
        if (remaining === Infinity) continue;
        const push = { from, dir, previous: state.push };
        if (remaining === 0) return solution(push);
        if (seen.size >= maxStates) return finish("limit", { reason: "states" });
        seen.add(key);
        const depth = state.depth + 1;
        const score = depth + 3 * remaining;
        (buckets[score] ??= []).push({ layout, player: from, depth, push });
        priority = Math.min(priority, score);
      }
    }
  }
  return finish("unsolvable");
}
