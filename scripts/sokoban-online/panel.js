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
