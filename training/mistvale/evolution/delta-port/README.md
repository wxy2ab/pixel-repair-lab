# Delta 浏览器离线实验

这两个固定参数的候选用来核对移植，游戏默认 AI 保持原样。每个目录都带有可以直接离线打开的 `Mistvale-Delta.html`，另有独立策略脚本、参数、清单和复核记录。

| 选择器 | 二人图 1566 席 0 | 三人图 1567 席 1 | 四人图 1562 席 3 | 选择次数 | 复核记录 |
| --- | ---: | ---: | ---: | ---: | --- |
| [spear](./241c107c62108982a50d538a9377890430df0e8e09c4f33044cbb370c44fae71/Mistvale-Delta.html) | 127 | 178 | 279 | 14 | [浏览器记录](./241c107c62108982a50d538a9377890430df0e8e09c4f33044cbb370c44fae71/browser-935e95fd546adb1468728e7532ccd3f3a102eb3c6c6673ab34539daebadbcef9.json) |
| [ward](./b63a64ebe46134b101d74c24e4deb6ba6cd8dc6e48d7b0f9dfc10a23b786a454/Mistvale-Delta.html) | 145 | 137 | 105 | 11 | [浏览器记录](./b63a64ebe46134b101d74c24e4deb6ba6cd8dc6e48d7b0f9dfc10a23b786a454/browser-8c12d6924a1bd2542b4d8ec334c95a640c382441a7b60b3a42dcbeea6e263807.json) |

表中数字按该席实际指令计数。第 43 批的六个训练样例、971 条指令及 25 次选择在无 Node 依赖的 JS 和断网浏览器中逐步对齐。独立 JS 分别使用内置模型和外部回调。浏览器两个独立环境分别使用真实地形和将未知格填成中性地形的公开地图，均沿用浏览器原生投影移动，不镜像旧竞技场的空菜单。两次复核都没有外部请求。这些样例不测胜率，也无法证明任意地图都会对齐。

## 接入学习模型

在仓库 `scripts/` 下的 ESM 脚本中可使用以下接口。调用者提供已经冻结的 JSON 模型 `model` 和对应的版本标识 `key`。选择函数源码需要自包含，不能依赖宿主全局变量、Node API 或外部文件。

```js
import {readFileSync} from 'node:fs'
import {parameters} from './mistvale-evolution-detach-port.mjs'
import {exportTrial} from './mistvale-evolution-delta-port-core.mjs'

export function pack(model,key,verify=false){
  const selector=readFileSync(new URL('./mistvale-evolution-delta-select.mjs',import.meta.url),'utf8')
    .replace(/^export /gm,'')
  return exportTrial({
    weights:{...parameters(),model},selector,factory:'makeSelect',source:{key}
  },verify)
}
```

- 不传 `factory` 时定义 `select(x, model)`。指定 `factory:'makeSelect'` 后，由 `makeSelect(model)` 在每局每席创建一个 `x => name` 闭包。闭包跨行动轮保留历史，避免把可变记忆写入共享模型。
- `x` 是当前公开局面的特征。第 4 至 13 轮有合适目标时才调用选择器，可返回 `spear`、`pair`、`funded`、`bulwark`、`veil`、`ward` 或 `base`。其他值会报错。没有可选目标时继续原局。
- 独立 `delta.js` 需要游戏引擎和当前席位的 Shared 后备控制器。调用 `MistvaleDelta.driver(M,ctx,model,record,select)` 得到本局该席的起始函数。每个行动轮调用一次 `start(live)`，之后调用 `turn.next(v)`。第三个参数传 `undefined` 时使用脚本内置模型，可选第五个参数是已为本局初始化的 `select(x)`。上下文提供 `ctx.fallback(v)` 与 `ctx.notify(event)`。完整 HTML 已包含这些组件。
- `check(pack,trials,makeSelect,verify=false)` 从 `mistvale-evolution-delta-port-browser.mjs` 导出。`trials` 中每项为 `{map,seat,game,key,link}`，其中 `game` 包含已核实的 `data`、`orders` 和 `observations`。两个浏览器分支分别保存相同前缀长度 `matched` 和首次差异 `first`。调用方需检查 `native.first` 与 `neutral.first` 均为空。
- 本导出以已有 FFA 对照为核验基础。双方使用统一公开地图和独立模拟移动的 [Delta 公平性审计](../delta-parity/2a607991cbb3cbc48a6af13bb231115db7167cd2cb98e7d1a5a9b82cf1207734/summary.json)另存，未替换原有训练协议。

## 复核命令

```powershell
node --test --test-concurrency=1 tests/mistvale-evolution-delta-port-core.test.mjs
node scripts/mistvale-evolution-delta-port-browser.mjs --verify
```
