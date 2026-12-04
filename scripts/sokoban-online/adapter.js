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
