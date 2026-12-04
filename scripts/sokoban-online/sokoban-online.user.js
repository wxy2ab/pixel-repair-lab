// ==UserScript==
// @name         Sokoban Online 推箱子求解器
// @namespace    local.sokoban-online.solver
// @version      1.0.10
// @description  从当前棋盘求解，支持逐步查看或自动回放。
// @match        https://www.sokobanonline.com/*
// @match        https://sokobanonline.com/*
// @grant        none
// @sandbox      raw
// @noframes
// @run-at       document-idle
// ==/UserScript==

(() => {
'use strict';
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

// Search only a detached copy of the website's game engine.
async function solveModernSokoban(board, options = {}) {
  const started = performance.now();
  const { engine, snapshot } = board;
  const requestedStates = options.maxStates ?? 90000;
  const maxMs = options.maxMs ?? 20000;
  let expanded = 0;
  const result = (status, moves = '', reason = '') => ({
    status, moves, expanded, elapsedMs: Math.round(performance.now() - started), reason,
  });
  if (!engine || !snapshot) return result('invalid', '', '缺少网站棋盘快照。');

  // One character represents one input to the game's controls.
  function advance(action) {
    let ok;
    if (action === 'S') ok = engine.playStep(action);
    else if (action === action.toLowerCase()) {
      ok = engine.playStep('n') && engine.playStep(action.toUpperCase());
    } else {
      ok = engine.canStep(action) && engine.playStep(action);
    }
    return ok && !engine.fallen && !engine.capped;
  }

  engine.restore(snapshot);
  try {
    if (engine.fallen || engine.pos < 0 || !engine.goals.length) {
      return result('invalid', '', '当前局面没有可操作的角色或目标。');
    }
    if (engine.isSolved()) return result('solved');
    const directions = 'UDLR';
    // Looking backwards from a destination, these are the previous box
    // position's offset, the forward push, and its reverse.
    const reversePushes = [[0, -1, 'D', 'U'], [0, 1, 'U', 'D'], [-1, 0, 'R', 'L'], [1, 0, 'L', 'R']];
    const rails = new Set(['--', '||', 'v>', '<v', '<^', '^>', '-^', '-v', '<|', '|>']);
    const ordinaryPushes = !engine.hasFrost &&
      snapshot.tiles.every(t => !t || /^(?:__|##|OO|00|\.[SCHDA])$/.test(t) ||
        (rails.has(t) && typeof engine.canReceiveObject === 'function')) &&
      snapshot.objs.every(o => !o || /^(?:@[12]|\$[SCHDAX])$/.test(o));
    const magnetSwitchRoom = !engine.hasFrost && snapshot.tiles.some(t => /^c[<>^v]$/.test(t)) &&
      snapshot.objs.some(o => /^p[<>^v]$/.test(o)) &&
      // These rails are fixed: a valve or other terrain-changing mechanism
      // would send the board to the general search instead.
      snapshot.tiles.every(t => !t || /^(?:__|##|c[<>^v]|\.[SCHDA])$/.test(t) ||
        (rails.has(t) && typeof engine.canReceiveObject === 'function')) &&
      snapshot.objs.every(o => !o || /^(?:@[12]|\$[SCHDAX]|p[<>^v])$/.test(o));
    const gate = /^[de][SCHDA]$/;
    const plate = /^b[SCHDA]$/;
    const pressureRoom = !engine.hasFrost && snapshot.tiles.some(t => gate.test(t)) &&
      snapshot.tiles.some(t => plate.test(t)) &&
      snapshot.tiles.every(t => !t || /^(?:__|##|[bde.][SCHDA])$/.test(t)) &&
      snapshot.objs.every(o => !o || /^(?:@[12]|\$[SCHDAX])$/.test(o));
    const portalRoom = !engine.hasFrost && snapshot.tiles.some(t => /^t[RGBPT]$/.test(t)) &&
      snapshot.tiles.every(t => !t || /^(?:__|##|\.[SCHDA]|t[RGBPT])$/.test(t)) &&
      snapshot.objs.every(o => !o || /^(?:@[12]|\$[SCHDAX])$/.test(o));
    const hasFragile = ordinaryPushes && snapshot.tiles.includes('00');
    const pitCells = ordinaryPushes ? snapshot.tiles.flatMap((t, i) => t === 'OO' || t === '00' ? [i] : []) : [];
    const hasNudges = !ordinaryPushes && (snapshot.tiles.some(t => t === 'q0' || t === 'q1' || t === 'x0') ||
      snapshot.objs.some(o => o && /^p[<>^v]$/.test(o)));
    const hasSwap = snapshot.pos1 >= 0 && snapshot.pos2 >= 0;
    // Both players obey the same push and fall rules. While both survive,
    // a free handoff lets either take the next step.
    const dualWalk = (ordinaryPushes || magnetSwitchRoom) && hasSwap;
    const dualMagnet = magnetSwitchRoom && hasSwap;
    const scoreSteps = magnetSwitchRoom || pressureRoom || portalRoom || dualWalk || hasFragile;
    const usePushes = ordinaryPushes && !hasSwap && !hasFragile && snapshot.tiles.some(t => rails.has(t));
    const actions = dualWalk ? [...directions, ...Array.from(directions, d => 'S' + d)] :
      directions + (hasSwap ? 'S' : '') + (hasNudges ? 'udlr' : '');
    const lastFrost = engine.frost ? Math.max(0, ...engine.frost.keys()) : 0;
    // A large board costs more memory per pending state than a small room.
    const maxStates = Math.min(requestedStates, Math.max(1, Math.floor(8000000 / snapshot.tiles.length)));
    // On a dual-player route, prefer fewer handoffs at equal walking cost.
    // Each search edge contains at most one handoff, so even the longest
    // path inside this budget cannot trade one game step for extra swaps.
    const stepUnit = dualWalk ? maxStates + 1 : 1;

    // Treat pits as already filled when deriving a lower bound. An actual
    // solution still has to fill each pit it uses, using an expendable box.
    // Magnets rotate in place. Ignore their attraction here: that field
    // can change, while the solid cell holding the magnet never opens.
    const fixedWalls = ordinaryPushes || magnetSwitchRoom || pressureRoom;
    // One input can move several objects through a chain of portals, so use
    // a zero lower bound when ranking solely by steps on a portal board.
    const distanceGoals = portalRoom ? [] : engine.goals;
    const goalTables = fixedWalls ? distanceGoals.map(goal => {
      const distances = new Int32Array(snapshot.tiles.length).fill(-1);
      const queue = [goal];
      distances[goal] = 0;
      // A gate may open later. Only exclude pushes blocked even when every
      // gate is open; the real engine checks every plate and gate en route.
      const walkable = at => at >= 0 && snapshot.tiles[at] &&
        (!engine.isSolid(snapshot.tiles[at]) || (pressureRoom && gate.test(snapshot.tiles[at])));
      for (let index = 0; index < queue.length; index++) {
        const at = queue[index];
        const x = at % engine.width;
        const y = Math.floor(at / engine.width);
        for (const [dx, dy, forward, reverse] of reversePushes) {
          const box = engine.square(x + dx, y + dy);
          const pusher = engine.square(x + 2 * dx, y + 2 * dy);
          if (!walkable(box) || !walkable(pusher) || distances[box] !== -1) continue;
          // Native rail ports are reciprocal: leaving a side requires that
          // the same side admits a box in the reverse direction. A player
          // can stand anywhere on a rail, including behind a closed side.
          if ((rails.has(snapshot.tiles[at]) && !engine.canReceiveObject(at, '$H', forward)) ||
              (rails.has(snapshot.tiles[box]) && !engine.canReceiveObject(box, '$H', reverse))) continue;
          distances[box] = distances[at] + 1;
          queue.push(box);
        }
      }
      return { box: '$' + snapshot.tiles[goal][1], distances };
    }) : distanceGoals.map(goal => {
      // Portals and other mechanisms may shorten these distances. They only
      // influence search order and must never be used to eliminate a state.
      const gx = goal % engine.width;
      const gy = Math.floor(goal / engine.width);
      const distances = snapshot.tiles.map((_, at) =>
        Math.abs(at % engine.width - gx) + Math.abs(Math.floor(at / engine.width) - gy));
      return { box: '$' + snapshot.tiles[goal][1], distances };
    });

    // A small relaxed puzzle gives a walking-cost bound for narrow passages
    // where considering each box separately misses the need to move both.
    // Keep both people and two uniquely matched boxes. Ignore magnetic locks
    // and other objects; every actual walking/pushing step is still possible
    // in this easier puzzle. Handoffs and switch turns require no walking.
    async function buildWalkingBound() {
      if (engine.goals.length < 2 || maxStates < 1 || options.signal?.aborted ||
          performance.now() - started >= maxMs) return null;
      const cells = [];
      const index = new Int32Array(snapshot.tiles.length).fill(-1);
      function addCell(cell) {
        if (cell < 0 || index[cell] >= 0 || !snapshot.tiles[cell] || engine.isSolid(snapshot.tiles[cell])) return;
        index[cell] = cells.length;
        cells.push(cell);
      }
      addCell(snapshot.pos1);
      addCell(snapshot.pos2);
      const adjacent = [];
      for (let i = 0; i < cells.length; i++) {
        // Two 32-bit tables with at most 512K entries apiece.
        if (cells.length ** 4 > 524288) return null;
        const [x, y] = engine.xy(cells[i]);
        const neighbors = reversePushes.map(([dx, dy]) => engine.square(x + dx, y + dy));
        neighbors.forEach(addCell);
        adjacent.push(neighbors.map(cell => cell < 0 ? -1 : index[cell]));
      }
      const size = cells.length;
      const goals = [], boxes = [];
      for (const cell of cells) {
        const tile = snapshot.tiles[cell];
        if (!tile.startsWith('.') || snapshot.tiles.indexOf(tile) !== snapshot.tiles.lastIndexOf(tile)) continue;
        const box = '$' + tile[1];
        const start = snapshot.objs.indexOf(box);
        if (start < 0 || start !== snapshot.objs.lastIndexOf(box) || index[start] < 0) continue;
        goals.push(index[cell]);
        boxes.push(box);
        if (goals.length === 2) break;
      }
      if (goals.length < 2) return null;
      const pushAllowed = adjacent.map((row, from) => row.map((to, dir) => to >= 0 &&
        (!rails.has(snapshot.tiles[cells[to]]) || engine.canReceiveObject(cells[to], '$H', directions[dir])) &&
        (!rails.has(snapshot.tiles[cells[from]]) || engine.canReceiveObject(cells[from], '$H', directions[dir ^ 1]))));
      const count = size ** 4;
      const distances = new Int32Array(count).fill(-1);
      const queue = new Uint32Array(count);
      let tail = 0;
      function key(p, q, a, b) {
        return ((Math.min(p, q) * size + Math.max(p, q)) * size + a) * size + b;
      }
      function add(p, q, a, b, distance) {
        const entry = key(p, q, a, b);
        if (distances[entry] !== -1) return;
        distances[entry] = distance;
        queue[tail++] = entry;
      }
      for (let p = 0; p < size; p++) {
        for (let q = p + 1; q < size; q++) {
          if (!goals.includes(p) && !goals.includes(q)) add(p, q, goals[0], goals[1], 0);
        }
      }
      let nextYield = performance.now() + 12;
      for (let head = 0; head < tail; head++) {
        if (tail > maxStates) return null;
        if (head % 512 === 0 && performance.now() >= nextYield) {
          if (options.signal?.aborted || performance.now() - started >= maxMs) return null;
          await new Promise(resolve => setTimeout(resolve, 0));
          nextYield = performance.now() + 12;
        }
        let entry = queue[head];
        const distance = distances[entry] + 1;
        const b = entry % size;
        entry = Math.floor(entry / size);
        const a = entry % size;
        entry = Math.floor(entry / size);
        const q = entry % size;
        const p = Math.floor(entry / size);
        for (const actor of [p, q]) {
          const other = actor === p ? q : p;
          for (let dir = 0; dir < directions.length; dir++) {
            const prev = adjacent[actor][dir ^ 1], next = adjacent[actor][dir];
            if (prev < 0 || prev === other || prev === a || prev === b) continue;
            add(prev, other, a, b, distance);
            if (pushAllowed[actor][dir] && (next === a || next === b)) {
              add(prev, other, next === a ? actor : a, next === b ? actor : b, distance);
            }
          }
        }
      }
      return () => {
        const entry = key(index[engine.pos1], index[engine.pos2],
          index[engine.objs.indexOf(boxes[0])], index[engine.objs.indexOf(boxes[1])]);
        return distances[entry] < 0 ? Infinity : distances[entry];
      };
    }
    const walkingBound = dualMagnet ? await buildWalkingBound() : null;

    function estimate() {
      let pushes = 0;
      for (const goal of goalTables) {
        let best = Infinity;
        for (let at = 0; at < engine.objs.length; at++) {
          if (engine.objs[at] === goal.box && goal.distances[at] >= 0) {
            best = Math.min(best, goal.distances[at]);
          }
        }
        pushes += !fixedWalls && !Number.isFinite(best) ? 0 : best;
      }
      return walkingBound ? Math.max(pushes, walkingBound()) : pushes;
    }

    // Walking on a static rail board changes only the player's position. A
    // flood fill gives every push the player can reach before moving a box.
    const neighbors = usePushes || magnetSwitchRoom ? snapshot.tiles.map((_, cell) => {
      const x = cell % engine.width;
      const y = Math.floor(cell / engine.width);
      return [engine.square(x, y - 1), engine.square(x, y + 1), engine.square(x - 1, y), engine.square(x + 1, y)];
    }) : [];
    function walkRegion(collectPushes) {
      const paths = new Array(snapshot.tiles.length);
      const queue = [engine.pos];
      const moves = [];
      let first = engine.pos;
      paths[first] = '';
      for (let i = 0; i < queue.length; i++) {
        const at = queue[i];
        for (let d = 0; d < directions.length; d++) {
          const next = neighbors[at][d];
          if (next < 0 || paths[next] !== undefined || !engine.tiles[next] || engine.tiles[next] === '##') continue;
          if (engine.objs[next]) {
            if (collectPushes && engine.objs[next].startsWith('$')) {
              const dest = neighbors[next][d];
              if (dest >= 0 && (!engine.objs[dest] || dest === engine.pos) &&
                  engine.tiles[dest] && engine.tiles[dest] !== '##') {
                moves.push(paths[at] + directions[d]);
              }
            }
            continue;
          }
          if (engine.tiles[next] === 'OO' && !engine.states[next]) continue;
          paths[next] = collectPushes ? paths[at] + directions[d] : '';
          queue.push(next);
          first = Math.min(first, next);
        }
      }
      return { first, moves };
    }

    const magnetCells = magnetSwitchRoom ? snapshot.tiles.flatMap((t, i) => /^c[<>^v]$/.test(t) ? [i] : []) : [];
    const controlCells = pressureRoom ? snapshot.tiles.flatMap((t, i) => gate.test(t) || plate.test(t) ? [i] : []) : [];
    function stateKey() {
      if (portalRoom) {
        // This board's portals never change. restore() keeps their original
        // pairing order. Occupants (including any waiting to teleport) and
        // both players' positions distinguish the live configurations.
        return [engine.pos, engine.pos1, engine.pos2, engine.currentCharacter, ...engine.objs].join('|');
      }
      if (magnetSwitchRoom || pressureRoom) {
        // In these rooms the mechanism update does not depend on the order
        // of the native registry. Portals still use the full key below.
        const objects = engine.objs.map(o => dualMagnet && o?.startsWith('@') ? '@@' : o || '__').join('');
        const controls = pressureRoom
          // Keep actual tile and native latch separately: a gate may start
          // open, or stay open after release while a box is in its doorway.
          ? controlCells.map(i => engine.tiles[i] + Number(engine.states[i])).join('')
          : magnetCells.map(i => engine.tiles[i]).join('');
        // The two labels are interchangeable here, but the active position
        // matters when comparing how many handoffs remain.
        return (dualMagnet ? engine.pos : engine.currentCharacter) + ':' + objects + controls;
      }
      if (ordinaryPushes) {
        const objects = engine.objs.map(o => {
          if (dualWalk && o?.startsWith('@')) return '@@';
          if (usePushes && o?.startsWith('@')) return '__';
          return o || '__';
        }).join('');
        // A 00 cell may be intact or armed under a player. An OO cell
        // may be empty or filled. Walking alone can change either state.
        const terrain = pitCells.map(at => engine.tiles[at] + (engine.states[at] || '')).join('/');
        // With free handoffs, the occupied player cells suffice. In the
        // single-player push search, use the connected walking region.
        const region = usePushes ? walkRegion(false).first : '';
        return objects + ':' + terrain + ':' + region;
      }
      // The order of tracked tiles can affect movement through portals. Steps
      // matter only while a timed frost event can still change the board.
      const changed = [];
      for (let at = 0; at < engine.tiles.length; at++) {
        if (engine.tiles[at] !== snapshot.tiles[at] || engine.objs[at] !== snapshot.objs[at] ||
            engine.states[at] !== snapshot.states[at]) {
          changed.push(at, engine.tiles[at], engine.objs[at], engine.states[at]);
        }
      }
      return JSON.stringify([changed, [...engine.other],
        engine.pos, engine.pos1, engine.pos2, engine.currentCharacter, engine.nudge,
        engine.boxesOnGoals, Math.min(engine.walked, lastFrost)]);
    }

    const initialEstimate = estimate();
    if (!Number.isFinite(initialEstimate)) return result('unsolvable');
    // Keep only the frontier's snapshots. On static boards the unchanged
    // layers can all refer to the originals because restore() copies them.
    function capture() {
      const state = engine.snapshot();
      if ((ordinaryPushes && !hasFragile) || portalRoom) {
        state.tiles = snapshot.tiles;
        if (!pitCells.length) state.states = snapshot.states;
        state.other = snapshot.other;
      }
      return state;
    }
    // Priority buckets avoid repeatedly sorting the frontier.
    const buckets = new Map();
    let firstPriority = Infinity;
    const parents = [];
    const incoming = [];
    const weight = scoreSteps ? 1 : usePushes ? 2 : 3;
    function enqueue(parent, move, depth, distance) {
      const index = parents.push(parent) - 1;
      incoming.push(move);
      const priority = depth + stepUnit * weight * distance;
      let bucket = buckets.get(priority);
      if (!bucket) {
        bucket = [];
        buckets.set(priority, bucket);
      }
      bucket.push({ index, depth, state: capture() });
      firstPriority = Math.min(firstPriority, priority);
    }

    function solvedPath(index, lastAction = '') {
      const path = [lastAction];
      for (; parents[index] >= 0; index = parents[index]) path.push(incoming[index]);
      const moves = path.reverse().join('');
      engine.restore(snapshot);
      return [...moves].every(advance) && engine.isSolved() ? result('solved', moves) :
        result('invalid', '', '游戏引擎未能复现这条路线。');
    }

    const seen = new Map([[stateKey(), 0]]);
    enqueue(-1, '', 0, initialEstimate);
    let cappedMove = false;
    let nextYield = started + 12;
    let nextProgress = started;
    while (buckets.size) {
      if (options.signal?.aborted) return result('cancelled');
      const now = performance.now();
      if (now - started >= maxMs) return result('limit', '', '达到搜索时间上限。');
      if (now >= nextYield) {
        if (now >= nextProgress) {
          options.onProgress?.({ expanded, discovered: seen.size, elapsedMs: Math.round(now - started) });
          nextProgress = now + 200;
        }
        await new Promise(resolve => setTimeout(resolve, 0));
        nextYield = performance.now() + 12;
        continue;
      }
      if (!buckets.has(firstPriority)) {
        firstPriority = Infinity;
        for (const priority of buckets.keys()) firstPriority = Math.min(firstPriority, priority);
      }
      const bucket = buckets.get(firstPriority);
      const node = bucket.pop();
      if (!bucket.length) buckets.delete(firstPriority);
      expanded++;
      engine.restore(node.state);
      if (scoreSteps) {
        if (node.depth > seen.get(stateKey())) continue;
        if (engine.isSolved()) return solvedPath(node.index);
      }
      let candidates = usePushes ? walkRegion(true).moves : actions;
      if (dualWalk && (engine.pos1 < 0 || engine.pos2 < 0)) candidates = directions;
      if (magnetSwitchRoom) {
        candidates = dualMagnet ? [...actions] : [...directions];
        const actors = dualMagnet ? [engine.pos, engine.currentCharacter === 1 ? engine.pos2 : engine.pos1] : [engine.pos];
        for (const actor of actors) {
          for (let d = 0; d < directions.length; d++) {
            const next = neighbors[actor][d];
            if (next >= 0 && /^p[<>^v]$/.test(engine.objs[next])) {
              const nudge = directions[d].toLowerCase();
              candidates.push(actor === engine.pos ? nudge : 'S' + nudge);
            }
          }
        }
      }
      for (const action of candidates) {
        engine.restore(node.state);
        if (![...action].every(advance)) {
          cappedMove ||= engine.capped;
          continue;
        }
        if (!scoreSteps && engine.isSolved()) return solvedPath(node.index, action);
        // Reading lastStep after a successful native action gives the game's
        // score: pushing a movable switch costs a step, turning a blocked
        // switch with a nudge (or swapping characters) costs none.
        const travel = scoreSteps ? Number(engine.lastStep) * stepUnit : action.length;
        const handoff = dualWalk && action[0] === 'S' ? 1 : 0;
        const depth = node.depth + travel + handoff;
        const key = stateKey();
        const previous = seen.get(key);
        if (previous !== undefined && (!scoreSteps || previous <= depth)) continue;
        const distance = estimate();
        if (!Number.isFinite(distance)) continue;
        if (parents.length >= maxStates) return result('limit', '', '达到搜索局面数上限。');
        seen.set(key, depth);
        enqueue(node.index, action, depth, distance);
      }
    }
    return cappedMove ? result('limit', '', '机关连锁触发超过游戏引擎的模拟上限。') : result('unsolvable');
  } finally {
    engine.restore(snapshot);
  }
}

function createSokobanAdapter() {
  const canvasSelector = 'canvas[data-test="board"]';
  const gameIds = new WeakMap();
  let nextGameId = 1;
  let Game, engineUrl, active;

  function puzzleId() {
    if (!location.pathname.startsWith("/play/")) return null;
    const leaf = location.pathname.replace(/\/+$/, "").split("/").pop();
    return /^(\d{1,10})_[\w-]*$/.exec(leaf)?.[1] ??
      (/^\/play\/go\/(\d{1,10})\/?$/.exec(location.pathname)?.[1] || null);
  }

  async function loadPlayer() {
    if (Game) return;
    const imports = Array.from(document.querySelectorAll('link[rel="modulepreload"]'), el => el.href);
    const candidates = imports.concat(performance.getEntriesByType("resource").map(entry => entry.name));
    engineUrl = candidates.find(url => {
      const asset = new URL(url, location.href);
      return asset.origin === location.origin && /\/PixelLoader-[^/]+\.js$/.test(asset.pathname);
    });
    if (engineUrl) {
      const exports = await import(engineUrl);
      Game = Object.values(exports).find(type => typeof type === "function" &&
        typeof type.prototype?.nudge === "function" && typeof type.prototype?.pathTo === "function" &&
        typeof type.prototype?.swap === "function" && typeof type.prototype?.restart === "function" &&
        Object.getOwnPropertyDescriptor(type.prototype, "board")?.get);
    }
    if (!Game) throw Error("未识别网站的棋盘引擎，可能是网站已更新。");
  }

  function gameOn(canvas) {
    // The board's wheel handler reads its game before checking for zoom/pan.
    // Limit the observation to this synchronous, zero-delta event on this canvas.
    const proto = Game.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "board");
    let game;
    Object.defineProperty(proto, "board", {
      ...descriptor,
      get() {
        game ??= this;
        return descriptor.get.call(this);
      }
    });
    try {
      canvas.dispatchEvent(new WheelEvent("wheel", { cancelable: true }));
    } finally {
      Object.defineProperty(proto, "board", descriptor);
    }
    return game;
  }

  function boardKey(prefix, moves) {
    // For the same live game, replaying the same complete history is deterministic.
    return prefix + moves;
  }

  function currentKey() {
    if (!active || puzzleId() !== active.id || document.querySelector(canvasSelector) !== active.canvas ||
        gameOn(active.canvas) !== active.game) return null;
    return boardKey(active.prefix, active.game.moves);
  }

  function classicRows(board) {
    const rows = [];
    const shapes = new Set();
    let boxes = 0, targets = 0;
    for (let y = 0; y < board.height; y++) {
      let row = "";
      for (let x = 0; x < board.width; x++) {
        const i = y * board.width + x, tile = board.tiles[i], obj = board.objs[i];
        const wall = !tile || tile === "#" || tile === "##";
        const goal = tile === "." || /^\.[SCHDA]$/.test(tile);
        if (!wall && !goal && tile !== "_" && tile !== "__") return null;
        if (obj && obj !== "@" && obj !== "@1" && obj !== "$" && !/^\$[SCHDA]$/.test(obj)) return null;
        const box = obj?.startsWith("$"), player = obj === "@" || obj === "@1";
        if (wall && (box || player)) return null;
        if (goal) { targets++; shapes.add(tile.slice(1)); }
        if (box) { boxes++; shapes.add(obj.slice(1)); }
        row += wall ? "#" : box ? (goal ? "*" : "$") : player ? (goal ? "+" : "@") : goal ? "." : " ";
      }
      rows.push(row);
    }
    return boxes === targets && shapes.size === 1 ? rows : null;
  }

  async function read() {
    const id = puzzleId();
    const canvas = document.querySelector(canvasSelector);
    if (!id || !canvas) throw Error("请先打开一个可玩的 Sokoban Online 关卡。");
    if (document.querySelector('[data-test="puzzle-locked"]')) throw Error("这一关尚未解锁。");
    await loadPlayer();
    if (puzzleId() !== id || document.querySelector(canvasSelector) !== canvas) throw Error("关卡已切换，请重新求解。");
    const game = gameOn(canvas);
    if (!game) throw Error("没有读到正在游玩的棋盘。请等关卡加载完成后重试。");
    if (game.fallen || game.looping) throw Error("这局已陷入机关或循环。请先在游戏中撤销一步或重新开始。");
    const query = new URLSearchParams(location.search);
    if (game.board.frost || query.get("advent") === "1" || query.get("haunt") === "1" ||
        document.querySelector('[data-test="haunt-note"], [data-test="spirit-overlay"]')) {
      throw Error("当前是带额外事件规则的关卡，请打开普通玩法。");
    }
    if (!gameIds.has(game)) gameIds.set(game, nextGameId++);
    const prefix = id + "/" + gameIds.get(game) + "/";
    active = { id, canvas, game, prefix };
    const snapshot = game.board.snapshot();
    const engine = new game.board.constructor(game.isModern, game.design, { strict: true });
    engine.restore(snapshot);
    return { id, title: document.querySelector('[data-test="puzzle-name"]')?.textContent?.trim() || id,
      rows: classicRows(engine), engine, engineUrl, design: game.design, snapshot, modern: game.isModern,
      history: game.moves, prefix, key: boardKey(prefix, game.moves), solved: game.solved };
  }

  function applyAction(game, action) {
    if (action === "S") return game.swap();
    if (/^[udlr]$/.test(action)) return game.nudge(action.toUpperCase());
    if (/^[UDLR]$/.test(action)) return game.move(action);
    throw Error("路线中有无法识别的动作。");
  }

  function pressureChange(event, board) {
    if (event.kind === "state") {
      const plate = board.tiles[event.cell];
      if (/^b[SCHDA]$/.test(plate)) return { suit: plate[1], type: event.to ? "pressed" : "released" };
    }
    // Read the gate's own event. It may start open, or wait for its occupant to leave.
    if (event.kind === "tile" && /^[de][SCHDA]$/.test(event.from)) {
      const suit = event.from[1];
      if (event.from === "d" + suit && event.to === "e" + suit) return { suit, type: "opened" };
      if (event.from === "e" + suit && event.to === "d" + suit) return { suit, type: "closed" };
    }
    return null;
  }

  function plan(start, moves) {
    if (currentKey() !== start.key) throw Error("棋盘已改变，请从当前位置重新求解。");
    const game = new Game(start.modern ? "modern" : "classic", start.design, { strict: true });
    // Rebuild from game history so the site's own undo checkpoints and modern rules agree.
    for (const unit of start.history.match(/n[UDLR]|[UDLRS]/g) || []) {
      const action = unit.length === 2 ? unit[1].toLowerCase() : unit;
      if (!applyAction(game, action).ok) throw Error("无法复现当前进度，请重新读取棋盘。");
    }
    if (game.moves !== start.history || game.board.serializeState() !== active.game.board.serializeState()) {
      throw Error("当前棋盘与游戏历史不同，请重新读取棋盘。");
    }
    const keys = [start.key];
    const initialSteps = game.steps;
    const players = start.snapshot.pos1 >= 0 && start.snapshot.pos2 >= 0 ? [game.board.currentCharacter] : null;
    const magnetTurns = new Set();
    const effectsByStep = new Map();
    for (const action of moves) {
      if (game.solved) throw Error("求解路线在通关后还有多余动作。");
      const result = applyAction(game, action);
      if (!result.ok || result.fallen || result.looping) throw Error("游戏引擎无法执行这条路线。");
      const index = keys.length - 1;
      const effects = [];
      for (const event of game.lastEvents ?? []) {
        if (event.kind === "switch" && /^p[<>^v]$/.test(event.to)) magnetTurns.add(index);
        // The engine emits an exit only after it has found a free or pushable
        // way out. Entry direction and exit direction can differ.
        if (event.kind === "move" && event.via === "exit") {
          const [x, y] = game.board.xy(event.from);
          const [nextX, nextY] = game.board.xy(event.to);
          const side = nextX < x ? "L" : nextX > x ? "R" : nextY < y ? "U" : "D";
          const portal = start.snapshot.tiles[event.from];
          effects.push({ type: "portal", object: event.obj, color: portal?.[1], side });
          continue;
        }
        const change = pressureChange(event, game.board);
        if (!change) continue;
        const previous = effects.at(-1);
        // Neighboring segments of one gate often switch together in the same move.
        if (!previous || previous.suit !== change.suit || previous.type !== change.type) effects.push(change);
      }
      if (effects.length) effectsByStep.set(index, effects);
      keys.push(boardKey(start.prefix, game.moves));
      // A fall can also transfer control, without consuming a manual swap.
      if (players) players.push(game.board.currentCharacter);
    }
    if (!game.solved) throw Error("游戏引擎回放后未通关。");
    return { keys, players, magnetTurns, effectsByStep, steps: game.steps - initialSteps };
  }

  function visibleDialog() {
    return Array.from(document.querySelectorAll('[role="dialog"]')).some(el => el.getClientRects().length);
  }

  function swipe(canvas, direction) {
    const rect = canvas.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    const dx = direction === "R" ? 64 : direction === "L" ? -64 : 0;
    const dy = direction === "D" ? 64 : direction === "U" ? -64 : 0;
    const send = (type, px, py, down) => canvas.dispatchEvent(new PointerEvent(type, {
      pointerId: 7431, pointerType: "touch", isPrimary: true, button: 0, buttons: down ? 1 : 0,
      clientX: px, clientY: py, bubbles: true, cancelable: true
    }));
    send("pointerdown", x, y, true);
    send("pointermove", x + dx, y + dy, true);
    send("pointerup", x + dx, y + dy, false);
  }

  function control(action) {
    if (action === "S") {
      const button = document.querySelector('button[data-test="swap"]');
      if (!button || button.disabled) throw Error("当前无法切换角色。");
      button.click();
      return;
    }
    // A swipe toward a blocked switch, valve or detonator invokes the site's
    // nudge action, including when the player has no keyboard shortcut for it.
    swipe(active.canvas, action.toUpperCase());
  }

  async function move(action, before, after, signal) {
    if (!/^[UDLRSudlr]$/.test(action)) throw Error("动作无效。");
    const now = performance.now();
    for (;;) {
      if (typeof signal === "function" ? !signal() : signal?.aborted) throw Error("已停止播放。");
      if (currentKey() !== before) throw Error("关卡或棋盘已改变，请重新求解。");
      if (document.hidden || visibleDialog() || active.canvas.getClientRects().length === 0 ||
          new URLSearchParams(location.search).has("info")) throw Error("请先返回正在游玩的棋盘并关闭游戏弹窗。");
      if (active.canvas.dataset.animating !== "1") break;
      if (performance.now() - now > 15000) throw Error("棋盘动画尚未结束，播放已停止。");
      await new Promise(resolve => setTimeout(resolve, 25));
    }
    control(action);
    // The site's gesture handler commits a step synchronously, before the victory overlay can open.
    if (currentKey() !== after) throw Error("网站没有执行预期动作，播放已停止。请从当前位置重新求解。");
  }

  return { read, currentKey, plan, move };
}

function mountSokobanPanel(version) {
  if (!/^(www\.)?sokobanonline\.com$/.test(location.hostname)) return;
  const hostId = "sokoban-online-solver";
  const previous = document.getElementById(hostId);
  if (previous?.dataset.version === version) {
    previous.shadowRoot?.querySelector("details")?.setAttribute("open", "");
    return;
  }
  if (previous) {
    // A bookmark may be updated while a puzzle is in progress.
    previous.shadowRoot?.querySelector('[data-action="stop"]:not([hidden])')?.click();
    previous.dispatchEvent(new Event("sokoban-solver-dispose"));
    previous.remove();
  }

  const adapter = createSokobanAdapter();
  const host = document.createElement("div");
  host.id = hostId;
  host.dataset.version = version;
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      :host { all: initial; position: fixed; right: 58px; bottom: 16px; z-index: 9990;
        color: #272727; font: 14px/1.45 system-ui, "Microsoft YaHei", sans-serif; }
      :host([hidden]), [hidden] { display: none !important; }
      * { box-sizing: border-box; }
      details { width: min(272px, calc(100vw - 72px)); background: #fffdf7; border: 1px solid #605a53;
        border-radius: 8px; box-shadow: 0 3px 15px #0002; }
      details:not([open]) { width: max-content; margin-left: auto; }
      summary { padding: 7px 12px; cursor: pointer; font-weight: 700; color: #562b25; }
      main { padding: 0 12px 12px; }
      p { margin: 0 0 9px; overflow-wrap: anywhere; }
      .actions { display: flex; flex-wrap: wrap; gap: 6px; }
      button { font: inherit; font-weight: 600; border-radius: 5px; padding: 5px 10px; cursor: pointer;
        border: 1px solid #b4aaa0; background: #fff; color: #302d29; }
      button.primary { color: white; background: #973b32; border-color: #84332b; }
      button:focus-visible, summary:focus-visible { outline: 2px solid #226ca4; outline-offset: 2px; }
      output { display: block; margin-top: 8px; padding: 6px 8px; border-radius: 4px; background: #f2eee6;
        font: 13px/1.5 ui-monospace, Consolas, monospace; max-height: 5em; overflow: auto;
        overflow-wrap: anywhere; user-select: all; }
      @media (max-width: 600px) { :host { right: 8px; bottom: 6px; } details { max-width: calc(100vw - 16px); } }
    </style>
    <details open><summary>推箱子求解器</summary><main>
      <p role="status" aria-live="polite"></p>
      <div class="actions">
        <button type="button" data-action="solve" class="primary">求解</button>
        <button type="button" data-action="play" class="primary">自动走完</button>
        <button type="button" data-action="step">走一步</button>
        <button type="button" data-action="stop">停止</button>
      </div>
      <output hidden aria-label="走法"></output>
    </main></details>`;
  const status = root.querySelector("p");
  const output = root.querySelector("output");
  const buttons = Object.fromEntries([...root.querySelectorAll("button")].map(b => [b.dataset.action, b]));
  const pretty = { U: "↑", D: "↓", L: "←", R: "→", S: "换人", u: "轻推↑", d: "轻推↓", l: "轻推←", r: "轻推→" };
  const suitColors = { H: "红色", C: "绿色", D: "蓝色", S: "紫色", A: "青色" };
  const effectLabels = { pressed: "压板按下", released: "压板松开", opened: "栅栏收起", closed: "栅栏升起" };
  const portalColors = { R: "红色", G: "绿色", B: "蓝色", P: "紫色", T: "青色" };
  const exitSides = { U: "上方", D: "下方", L: "左侧", R: "右侧" };
  const pieces = { "@1": "角色", "@2": "二号角色", "$X": "灰箱", ob: "炸弹" };
  const playerName = id => id === 1 ? "一号角色" : "二号角色";
  function describeEffect(effect, twoPlayers) {
    if (effect.type !== "portal") return suitColors[effect.suit] + effectLabels[effect.type];
    const object = effect.object;
    let piece = pieces[object] || "物体";
    if (object.startsWith("$") && suitColors[object[1]]) piece = suitColors[object[1]] + "箱子";
    if (object === "@1" && twoPlayers) piece = playerName(1);
    return piece + "从" + (portalColors[effect.color] || "") + "传送门" + exitSides[effect.side] + "出来";
  }
  let route = null;
  let cursor = 0;
  let task = null;
  let phase = "idle";
  let page = "";
  function show(message) {
    status.textContent = message;
    const busy = phase === "search" || phase === "play";
    const ready = !!route && cursor < route.moves.length;
    buttons.solve.hidden = busy;
    buttons.solve.textContent = ready ? "重新求解" : "求解";
    buttons.solve.classList.toggle("primary", !ready);
    buttons.play.hidden = busy || !ready;
    buttons.step.hidden = busy || !ready;
    buttons.stop.hidden = !busy;
    buttons.stop.textContent = phase === "play" ? "暂停" : "停止";
    output.hidden = !ready;
    if (ready) {
      const rest = route.moves.slice(cursor);
      const actions = [...rest.slice(0, 48)].map((move, i) => {
        const index = cursor + i;
        let arrow = route.magnetTurns.has(index) ? "拨磁铁开关" + pretty[move.toUpperCase()] : pretty[move];
        const notes = (route.effectsByStep.get(index) || []).map(effect => describeEffect(effect, !!route.players));
        if (route.players) {
          const before = route.players[index], after = route.players[index + 1];
          if (move === "S") arrow = "换到" + playerName(after);
          else {
            if (i === 0) arrow = playerName(before) + " " + arrow;
            if (after !== before) notes.push(playerName(after) + "接手");
          }
        }
        return notes.length ? arrow + "（" + notes.join("，") + "）" : arrow;
      });
      output.textContent = actions.join(" ") + (rest.length > 48 ? " …" : "");
      output.title = rest;
    } else {
      output.textContent = "";
      output.removeAttribute("title");
    }
  }
  function reset() {
    task?.abort();
    task = null;
    phase = "idle";
    route = null;
    cursor = 0;
  }
  function syncPage() {
    if (page === location.pathname) return;
    page = location.pathname;
    reset();
    host.hidden = !/^\/play\/(?:[^/]+\/)*\d+(?:[_-][^/]*)?\/?$/.test(page);
    show("从棋盘的当前位置开始。");
  }
  function searchClassic(rows, options, signal, onProgress) {
    return new Promise((resolve, reject) => {
      const source = "const solve = (" + solveSokoban.toString() + ");\nonmessage = ({data}) => {\n" +
        " const result = solve(data.rows, {...data.options, onProgress: progress => postMessage({progress})});\n" +
        " postMessage({result});\n};";
      const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
      let worker;
      try { worker = new Worker(url); }
      catch (error) { URL.revokeObjectURL(url); reject(error); return; }
      function clean() {
        worker.terminate();
        URL.revokeObjectURL(url);
        signal.removeEventListener("abort", cancel);
      }
      function cancel() { clean(); reject(new DOMException("搜索已停止", "AbortError")); }
      if (signal.aborted) { cancel(); return; }
      signal.addEventListener("abort", cancel, { once: true });
      worker.onmessage = ({ data }) => {
        if (data.progress) { onProgress(data.progress); return; }
        clean();
        resolve(data.result);
      };
      worker.onerror = event => { clean(); reject(new Error(event.message || "后台搜索启动失败")); };
      worker.postMessage({ rows, options });
    });
  }
  async function solve() {
    reset();
    const job = new AbortController();
    task = job;
    phase = "search";
    const active = () => task === job && !job.signal.aborted && page === location.pathname;
    show("正在读取棋盘…");
    try {
      const board = await adapter.read();
      if (!active()) return;
      if (board.solved) { phase = "idle"; show("这个局面已经完成。"); return; }
      const onProgress = progress => {
        if (active()) status.textContent = "正在求解 · 已搜索 " + progress.expanded.toLocaleString() + " 个局面";
      };
      show("正在求解…");
      const limits = { maxMs: 30000, maxStates: board.rows ? 240000 : 160000 };
      const result = board.rows ? await searchClassic(board.rows, limits, job.signal, onProgress)
        : await solveModernSokoban(board, { ...limits, signal: job.signal, onProgress });
      if (!active()) return;
      phase = "idle";
      if (adapter.currentKey() !== board.key) throw new Error("棋盘已经改变，请从现在的位置重新求解。");
      if (result.status !== "solved") {
        show(result.status === "unsolvable" ? "当前局面无解。可以撤销或重开后再试。"
          : result.status === "limit" ? "已达到搜索上限，尚未找到解法。"
          : (result.reason || "无法读取此棋盘。"));
        return;
      }
      const plan = adapter.plan(board, result.moves);
      route = { ...plan, moves: result.moves, unit: /[Sudlr]/.test(result.moves) ? " 个操作" : " 步" };
      const counts = [];
      if (plan.players) counts.push(`换人 ${[...route.moves].filter(move => move === "S").length} 次`);
      if (plan.magnetTurns.size) counts.push(`拨磁铁开关 ${plan.magnetTurns.size} 次`);
      show(counts.length
        ? `找到解法，共 ${route.moves.length} 个操作（游戏计 ${plan.steps} 步，${counts.join("，")}）。`
        : "找到解法，共 " + route.moves.length + route.unit + "。");
    } catch (error) {
      if (active()) { phase = "idle"; show(error.message || "求解失败，请重试。"); }
    } finally { if (task === job) task = null; }
  }
  async function play(single) {
    if (!route || phase !== "idle") return;
    const run = route;
    const job = new AbortController();
    task = job;
    phase = "play";
    try {
      do {
        if (page !== location.pathname || route !== run || job.signal.aborted) break;
        show("正在回放 · " + cursor + " / " + run.moves.length + run.unit);
        await adapter.move(run.moves[cursor], run.keys[cursor], run.keys[cursor + 1],
          () => !job.signal.aborted && route === run && page === location.pathname);
        if (route !== run || page !== location.pathname) return;
        cursor++;
        if (single || job.signal.aborted || cursor === run.moves.length) break;
        await new Promise(done => setTimeout(done, 85));
      } while (!job.signal.aborted);
      if (route === run && page === location.pathname) {
        phase = "idle";
        show(cursor === run.moves.length ? "回放完成，共 " + cursor + run.unit + "。"
          : "已执行 " + cursor + " / " + run.moves.length + run.unit + "，可以继续。");
      }
    } catch (error) {
      if (route === run && job.signal.aborted && adapter.currentKey() === run.keys[cursor]) {
        phase = "idle";
        show("已暂停 · " + cursor + " / " + run.moves.length + run.unit + "，可以继续。");
      } else if (route === run) { reset(); show(error.message || "棋盘已改变，请重新求解。"); }
    } finally { if (task === job) task = null; }
  }
  buttons.solve.onclick = solve;
  buttons.play.onclick = () => play(false);
  buttons.step.onclick = () => play(true);
  buttons.stop.onclick = () => {
    if (phase === "search") { reset(); show("已停止搜索。"); }
    else { task?.abort(); buttons.stop.hidden = true; status.textContent = "正在暂停…"; }
  };
  // Keep panel keyboard controls separate from the game's movement shortcuts.
  for (const type of ["keydown", "keyup"]) root.addEventListener(type, event => {
    if (event.isTrusted && [" ", "Enter"].includes(event.key)) event.stopPropagation();
  });
  host.hidden = true;
  document.body.append(host);
  syncPage();
  window.addEventListener("popstate", syncPage);
  const pageTimer = window.setInterval(syncPage, 400);
  host.addEventListener("sokoban-solver-dispose", () => {
    reset();
    window.clearInterval(pageTimer);
    window.removeEventListener("popstate", syncPage);
  }, { once: true });
}

mountSokobanPanel("1.0.10");
})();
