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
