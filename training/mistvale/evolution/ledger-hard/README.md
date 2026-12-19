# 两路共用补动的定点复盘

固定训练库从 1019/1024 增至 **1021/1024**。这轮共 103 次完整尝试，101 条不同终局轨迹，新增 1-53 和 1-20 两个获胜席位。七条胜局均以相同开局、相同对手和相同战斗流从头移除排序缓存后重跑，核对完整指令和事件散列。余下 1-119、2-103、4-65。没有对开发图或独立评测作推断。

[固定索引](../duties/d63582cdde3fa4be85b468d848d332d676b9b21248b40faaecdcfd77b21a73e4/recovery/4a13949e085fad3839aac99d3e855832367e60fc5a29372c5c6014abaf6dfd99/summary.json) · [增量回执与全部来源](recovery/4a13949e085fad3839aac99d3e855832367e60fc5a29372c5c6014abaf6dfd99/receipt.json) · [结果对照](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/rows.json) · [合计](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/summary.json)

## 1-53 的分叉

先复用 R11 击杀附近领主的 muster，转向远方。R12 最近队员仍距远处主帅 31 格，直接派队没有翻胜。后来改为 R10 开始预留风行香和号令，R13 集中远征，rush-4、rush-5 能消灭远方主帅，却输给近方。保留其 R13 的战果，再到 R14 改组的 12 条后续分支仍未胜。

关键变化是把两路推进放在**同一次补动之前**。风行香惠及同层尚可行动的友军。两边各走一段，再用一份香，下一次补动前继续分头推进。主路优先选择远方可见主帅或公开城址，副路朝另一方推进。每次动作后重新按可见敌军、真实剩余移动、可用射位和伤害预估选人。能出手时也考虑奋进号令、连击与锐眼药剂。未用到的资源与后续战斗交还给普通指挥。

|主路先行人数上限|两组偏向组合合计|胜局|
|---|---:|---:|
|8|4|0|
|9|4|3|
|10|4|3|

胜局 dawn-0 的前两次补动前，主、副路均各有 10 个不同单位移动。第三次为 9 和 8，第四次为 6 和 8。最后一次由主路记录 10 个，副路没有单独记录。这里统计每次补动前的实际移动单位，不能把不同批次直接相加当作独立人数。

## 迁移范围

1-20 的旧方案在 R13 连续攻击一名敌主后，对方剩 4 血。[局部出手顺序](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/window.json)从第三份香刚用完的真实局面展开，以每个单位的首选射位构造候选。局部展开 239 个节点、87 条末端序列，仅一条完成击杀。按可行射手排名依次取 0、3、1、0、0 可以击杀，但仅改这个顺序和后续进军的 5 条分支都失败。沿用两路共用补动，stone-0 在 R14 前两次补动前分别有 9+7、6+7 名队员移动，最终 R27 胜出，剩 11 人、440 血。

1-53 这 12 条同攻分支中，6 条在 R13 直接击杀两名领主的分支全部胜出，其余 6 条在 R13 只击杀一名，全部落败。其中 [twin-0](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/twin-0.json) 和 [twin-1](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/twin-1.json) 的两队每批实际移动人数完全一致，最终都向领主出手 12 次。前者只能杀死一名，后者当轮连杀两名。1-20 的成功方式又有不同，[stone-0](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/stone-0.json) 在 R14 和 R17 先后击杀两名领主，直至 R27 才清完对方剩余部队。

1-119、2-103、4-65 各 8 条同机制试验均未胜。1-119 的 forest-0 前四次补动都有两路推进，但整局只直接攻击两名主将共 3 次。2-103 的 rain-0 首轮集中用 3 份香，只攻击到一名主将。4-65 的 thicket-0 首次补动前仅有两名主路队员推进，副路为零。4-65 另有较早的先杀一主再转向与提前分兵试验，也没有取胜。

## 适用边界

适合继续搜索的信号包括两个可追踪目标、当前库存与未来短期可制作数量、两路各自能同时抵达的射手人数、主帅在准备期内的安全余量。主路人数分配有明显机会成本。用于估算射位的目标若只是未探明的城址，应为侦察失败保留后备方案。这些起始轮次和人数上限来自同一固定训练库的事后寻优，未检验独立地图和替换随机流。6/12 是一张图上 12 个相关分支的结果，不能作为整体对战胜率。

## 胜局证据

|席位|完整轨迹|终局及战损|我方余兵|复核|
|---|---|---|---:|---|
|1-53|[dawn-0](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/dawn-0/1-53.json.gz)|[R20](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/dawn-0.json)|9|[原生复验](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/proof-dawn-0-1-53.json)|
|1-53|[dawn-1](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/dawn-1/1-53.json.gz)|[R23](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/dawn-1.json)|13|[原生复验](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/proof-dawn-1-1-53.json)|
|1-53|[dawn-4](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/dawn-4/1-53.json.gz)|[R22](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/dawn-4.json)|12|[原生复验](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/proof-dawn-4-1-53.json)|
|1-53|[dawn-5](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/dawn-5/1-53.json.gz)|[R23](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/dawn-5.json)|17|[原生复验](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/proof-dawn-5-1-53.json)|
|1-53|[twin-1](6a510007a26da5563e20f2834b96c52aa3c8ab5a5cfb22524486e7729e94f800/twin-1/1-53.json.gz)|[R21](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/twin-1.json)|13|[原生复验](6a510007a26da5563e20f2834b96c52aa3c8ab5a5cfb22524486e7729e94f800/proof-twin-1-1-53.json)|
|1-53|[twin-5](6a510007a26da5563e20f2834b96c52aa3c8ab5a5cfb22524486e7729e94f800/twin-5/1-53.json.gz)|[R22](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/twin-5.json)|12|[原生复验](6a510007a26da5563e20f2834b96c52aa3c8ab5a5cfb22524486e7729e94f800/proof-twin-5-1-53.json)|
|1-20|[stone-0](ef123c0e22b86e3e6c08329e02ae33bf11406112b9371c624176679157eea405/stone-0/1-20.json.gz)|[R27](review/0a52c4a8e9b06b11e828efd4a474a2665c0ae96aa8b19b97c239272f03c35dc5/stone-0.json)|11|[原生复验](ef123c0e22b86e3e6c08329e02ae33bf11406112b9371c624176679157eea405/proof-stone-0-1-20.json)|

## 分组与复核

全部从固定开局重新执行控制器，敌方与原局相同，实时决策只使用当前公开视野和公开城址。每个组的 plan.json 记录参数，rows.json 记录终局及分叉，组内每个分支均有完整命令和决策记录。旧失败轨迹只用于离线选取时机和对照前缀。没有使用开发或盲测地图。

|组名与原始结果|战法|
|---|---|
|[opening](8c0fd9faa9a21914b51e4a958bf00d357800efae18c504d47b145b94f89a84e9/rows.json)|1-53 先击杀近主再转向|
|[captain](c51c5929e06a066faa32533b82d04c75185e933ebb448d2fc9a8f4021eb83239/rows.json)|4-65 先击杀再转向或提前分兵|
|[immediate](8d3ad5d7883e98bd451a826eb20b239809d67f51a4b40abf78da56f2ea8dfd09/rows.json)|1-53 改变第一主攻方向|
|[stock](5c62d5091b23d2fca9bb8ff870930f234199193cca568b8f38c81c38674fdfe9/rows.json)|1-53 首杀后积蓄补动|
|[outer](7779401a64f6018d7aa4b3572b9b9bc7928a7f8b0d1052d7a5cee3e8d31b0ead/rows.json)|4-65 首战前提前积蓄|
|[rush](2ee810eacff7eddaab0ee5179f9219837b9025ab2b279a13deb2e7a2a6ecbab3/rows.json)|1-53 先积蓄再远征|
|[follow](57b948ec116260a896c9ea7db682ff31ace345fab6ecd4a323a0676d59523e54/rows.json)|1-20 第一次集火改序及向另一侧转进|
|[spring](e9b53e55c7fb8b295fbd420c8c4b6502f33628a742c56a89dcad716b2aafca0a/rows.json)|1-53 保留 rush-5 后再集中补动|
|[bolt](f29205162538f5d778db41e56f31f3e759b21413684033e9f3f6898ae0d3e905/rows.json)|1-53 保留 rush-4 后再集中补动|
|[twin](6a510007a26da5563e20f2834b96c52aa3c8ab5a5cfb22524486e7729e94f800/rows.json)|1-53 负向主路和两种副路|
|[dawn](869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080/rows.json)|1-53 正向主路和两种副路|
|[stone](ef123c0e22b86e3e6c08329e02ae33bf11406112b9371c624176679157eea405/rows.json)|1-20 主路限 9 人|
|[forest](95be76597c15853f4f808d532281a954f2cd3190cbcd03660d92a1dc6d966b5f/rows.json)|1-119 主路限 9 人|
|[rain](92abd5a2a05eafb11519e48a2d2b7ca066cf554fe2859c07baa7b7bd509f03d3/rows.json)|2-103 主路限 9 人|
|[thicket](c0761c8bc3b0fae39bd9bfaa67b0c8f8fe9b0404fac82995c764ef334e86f5a0/rows.json)|4-65 从开局改用筹备补给的指挥，主路限 7 人|

在仓库根目录使用以下 PowerShell 命令。首次构建各组时去掉 --verify，胜局会自动撤销排序缓存并从开局独立重算。已有归档可使用 --repeat 再次重算胜局。所有组的胜负轨迹均由索引脚本校验。复盘脚本的 --replay 选项会在实际引擎按存档命令重放代表分支。

```powershell
node --test tests/mistvale-evolution-ledger-hard-planner.test.mjs
$groups = @{
  raid = 'opening','immediate','captain'
  wave = 'stock','outer','rush'
  'break' = 'follow'
  second = 'spring','bolt'
  duo = 'dawn','twin'
  transfer = 'stone','forest','rain'
  other = 'thicket'
}
foreach ($name in $groups.Keys) {
  foreach ($g in $groups[$name]) {
    node "scripts/mistvale-evolution-ledger-hard-$name.mjs" --group $g --verify
  }
}
$keys = @(
  '--key', '8c0fd9faa9a21914b51e4a958bf00d357800efae18c504d47b145b94f89a84e9'
  '--key', 'c51c5929e06a066faa32533b82d04c75185e933ebb448d2fc9a8f4021eb83239'
  '--key', '8d3ad5d7883e98bd451a826eb20b239809d67f51a4b40abf78da56f2ea8dfd09'
  '--key', '5c62d5091b23d2fca9bb8ff870930f234199193cca568b8f38c81c38674fdfe9'
  '--key', '7779401a64f6018d7aa4b3572b9b9bc7928a7f8b0d1052d7a5cee3e8d31b0ead'
  '--key', '2ee810eacff7eddaab0ee5179f9219837b9025ab2b279a13deb2e7a2a6ecbab3'
  '--key', '57b948ec116260a896c9ea7db682ff31ace345fab6ecd4a323a0676d59523e54'
  '--key', 'e9b53e55c7fb8b295fbd420c8c4b6502f33628a742c56a89dcad716b2aafca0a'
  '--key', 'f29205162538f5d778db41e56f31f3e759b21413684033e9f3f6898ae0d3e905'
  '--key', '6a510007a26da5563e20f2834b96c52aa3c8ab5a5cfb22524486e7729e94f800'
  '--key', '869c172a6b2c5f71dd497a8f4a9b99b10d86bd4f59fdbc1fc51d000bf26d8080'
  '--key', 'ef123c0e22b86e3e6c08329e02ae33bf11406112b9371c624176679157eea405'
  '--key', '95be76597c15853f4f808d532281a954f2cd3190cbcd03660d92a1dc6d966b5f'
  '--key', '92abd5a2a05eafb11519e48a2d2b7ca066cf554fe2859c07baa7b7bd509f03d3'
  '--key', 'c0761c8bc3b0fae39bd9bfaa67b0c8f8fe9b0404fac82995c764ef334e86f5a0'
)
node scripts/mistvale-evolution-ledger-hard-seal.mjs --verify @keys
node scripts/mistvale-evolution-ledger-hard-review.mjs --verify --replay @keys
```
