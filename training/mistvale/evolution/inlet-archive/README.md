# Inlet 搜索训练补充索引

本目录只收录 SEARCH 训练轨迹。每次封存保留旧版本，每个来源页只存一份补充数据。脚本不调用对局生成器，不写旧目录，也不发布浏览器模型。这里的胜局数量衡量训练库覆盖范围，不能作为公平对战胜率。

## 为什么需要补充索引

旧 prospect-index 在 26 张专项图完成后停止。后续 pivot-ledger 能继续接收五回合分支、配对图和复刻图，但继承的基础截面只到 57 张 gap 图、48 张 variety 图、289 次 polish 访问和 37 张 contact-series 图。直接拼接新旧汇总会多算共享的开局和历史分支。

固定基底为 `3103c7cf126a9e2032643a0870ad2ff74ef38398a4e2a233150d3e9d39828aa7`。按九个来源独立追到连续的已封存页，逐页检查父链、地图、席位、游戏收据、终局、无修复记录、完整命令哈希和行动位置。旧基底沿用原索引的摘要和补丁校验。与 contact-index 的对照按来源、页、标签、对局链接、轨迹哈希逐项核对出现次数。与 pivot-ledger 的对照额外重建其原始截面，核对增量、合并记录和统计摘要的指纹。

同一地图同一席位的相同轨迹只给第一项训练权重 1，其他记录继续保留来源，权重为 0。相同轨迹出现不同结局、旧索引记录遗漏、重复导入同一尝试、地图编号或地形冲突时都会停止发布。地图和其所有席位、走法应共同划分训练集与验证集。

## 已复核的首个快照

`d914f8ae40fe8d02fbfc81d02b12cf7ed315d1ec79be9de54b08f0e8d864240a` 于 2026 年 12 月 18 日封存。已从原始增量对局再次验证，完整包含所对照的 contact-index 26,899 项与 pivot-ledger 26,785 项。两个旧集合有交集。

|来源|旧基底已封存|补齐后已封存|
|---|---:|---:|
|variety|48|76|
|gap|57|80|
|polish 访问|289|403|
|gap-retry|56|80|
|rally|57|80|
|contact-series|37|89|
|pivot-forks|0|169|
|pivot-pairs 图对|0|5|
|prospect-replica|0|21|

共 1,159 张图，3,464 个受控席位，28,911 条尝试。同一对局可有多个席位视角。按地图与轨迹去重得到 19,619 条，按地图、席位和轨迹去重得到 21,924 条，其中 7,422 条获胜。3,056 条胜法处于轮数和损失的非支配前沿。1,093 个席位尚无胜法。旧胜局补充部分有 388 次尝试，53 个任务获得 77 次改进，其中 18 个任务多次改进。

80 张 gap 图共有 230 个席位。33 张图已覆盖所有席位，47 张图只有部分席位获胜，64 个席位尚待突破。全库 393 张图已覆盖所有席位，765 张图只覆盖部分。唯一两个受控席位都没胜过的图为 variety 第 76 页的 7611，两个席位各测 5 个方案。三个方案超时，两个方案落败。后面的新尝试以新快照为准。

## 读取和复核

从仓库根目录运行。默认命令构建一次，已有跟随进程时只用只读命令。

```powershell
node scripts/mistvale-evolution-inlet-archive-index.mjs --read
node scripts/mistvale-evolution-inlet-archive-index.mjs --verify d914f8ae40fe8d02fbfc81d02b12cf7ed315d1ec79be9de54b08f0e8d864240a
node --test tests/mistvale-evolution-inlet-archive-index.test.mjs
```

以下模块接口返回可直接使用的记录。训练时应锁定实际使用的 key，保留后续对照的可复现性。

```js
import {archive,latest} from './scripts/mistvale-evolution-inlet-archive-index.mjs'
const key=latest()
const {records,maps,credits,pending,summary}=archive({mode:'read',key})
const seats=records.filter(r=>r.i===7611)
const examples=seats.flatMap(r=>r.attempts.filter(t=>t.weight===1).map(t=>({
  i:r.i,seat:r.seat,attempt:t,outcome:r.traces.find(y=>y.hash===t.hash)
})))
```

`records` 保存全部席位、尝试、去重结局和胜法前沿。`credits` 只记录基底之后的 polish 改动，含原方案、修改前后的链接与轨迹、回合、实际命令位置、方法和采纳标志。`pending` 保存尚无胜法的地图与席位对。原始搜索标签和终局不可当作玩家在决策时已经知道的信息。

使用 `--follow` 会创建独占的 `archive.pid`，每 180 秒检查九个来源，只扩展已变化的页。创建本目录的 `STOP` 文件可停止下一轮，不会干预原训练。上游全部退出后本跟随程序结束。程序不自动重启生产者，也不自动纳入新增的其他实验目录。索引可供训练读取，原有训练器的输入选择保持不变。
