import { readFile, writeFile } from "node:fs/promises";
import { transform } from "esbuild";

const here = name => new URL(name, import.meta.url);
const version = "1.0.10";
const parts = await Promise.all(["solver.js", "modern.js", "adapter.js", "panel.js"]
  .map(name => readFile(here(name), "utf8")));
const program = "(() => {\n'use strict';\n" + parts.join("\n") + `\nmountSokobanPanel("${version}");\n})();`;
const metadata = `// ==UserScript==
// @name         Sokoban Online 推箱子求解器
// @namespace    local.sokoban-online.solver
// @version      ${version}
// @description  从当前棋盘求解，支持逐步查看或自动回放。
// @match        https://www.sokobanonline.com/*
// @match        https://sokobanonline.com/*
// @grant        none
// @sandbox      raw
// @noframes
// @run-at       document-idle
// ==/UserScript==`;
await writeFile(here("sokoban-online.user.js"), metadata + "\n\n" + program + "\n");

// Bookmarklets run in the page and can share the same native game instance.
const { code } = await transform(program, { minify: true, target: "es2022", charset: "ascii" });
const bookmark = "javascript:" + encodeURIComponent(code).replaceAll("'", "%27");
const installer = `<!doctype html>
<html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>安装推箱子求解器</title>
<style>
  *{box-sizing:border-box} body{max-width:580px;margin:12vh auto;padding:0 24px;color:#312d29;background:#faf8f3;font:16px/1.7 system-ui,"Microsoft YaHei",sans-serif}
  h1{font-size:27px}a{color:#853b32}#bookmark{display:inline-block;background:#8f3930;color:white;font-weight:700;padding:8px 16px;border-radius:6px;text-decoration:none}
  button{margin:0 8px;border:1px solid #9a8c7b;background:transparent;padding:8px 12px;border-radius:6px;color:inherit;font:inherit;cursor:pointer}
  li{margin-bottom:.6em}textarea{width:100%;font:12px monospace}
</style>
<main><h1>安装推箱子求解器</h1>
<ol><li>按 <kbd>Ctrl + Shift + B</kbd> 可以显示浏览器的收藏夹栏。</li>
<li>把下面的红色「推箱子求解器」拖到收藏夹栏。</li>
<li>打开 Sokoban Online 的一个关卡，点击刚收藏的「推箱子求解器」。在棋盘旁点击「求解」，然后选择「自动走完」或「走一步」。</li></ol>
<p><a id="bookmark" href="${bookmark}">推箱子求解器</a><button id="copy" type="button">复制书签地址</button></p>
<p id="status" role="status"></p><textarea hidden aria-label="书签地址" readonly></textarea>
<p>也可以在篡改猴中导入 <a href="sokoban-online.user.js">用户脚本</a>，让面板随关卡自动出现。</p>
</main><script>
  const link = document.querySelector("#bookmark");
  const status = document.querySelector("#status");
  link.addEventListener("click", event => { event.preventDefault(); status.textContent = "把红色按钮拖到收藏夹栏，然后在游戏页面点击收藏。"; });
  document.querySelector("#copy").onclick = async () => {
    try { await navigator.clipboard.writeText(link.getAttribute("href")); status.textContent = "已复制。可以将它粘贴到新收藏的「网址」栏。"; }
    catch { const field = document.querySelector("textarea"); field.hidden = false; field.value = link.getAttribute("href"); field.select(); status.textContent = "按 Ctrl + C 复制已选中的书签地址。"; }
  };
</script></html>\n`;
await writeFile(here("install.html"), installer);
