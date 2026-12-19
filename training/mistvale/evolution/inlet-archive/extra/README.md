# 救援与补给对照

只拼接已封存的 SEARCH 记录，不启动对局或常驻进程。默认在最新基础索引上重建。旧快照保留基底编号、来源截面和校验摘要。地图与席位必须已在基底出现，走法按地图、席位和轨迹去重。

```powershell
node scripts/mistvale-evolution-inlet-archive-extra.mjs
node scripts/mistvale-evolution-inlet-archive-extra.mjs --snapshot
node scripts/mistvale-evolution-inlet-archive-extra.mjs --verify 11a7bc0d5c951a8226dd061bf41cdf5369dd8956e3fc95520baca72e86c01a9e
node --test tests/mistvale-evolution-inlet-archive-extra.test.mjs
```

第一条和第三条命令只读。第二条保存新快照。后续训练闭环可以在选择下一批目标时导入以下接口。

```js
import {project} from './scripts/mistvale-evolution-inlet-archive-extra.mjs'
const {records,pending,additions,comparisons,summary}=project()
const newExamples=additions.filter(t=>t.weight===1)
```

`records` 为合并后的席位全集，`pending` 为没有胜局的席位。`additions` 是相对基础索引的完整补充，每次重建均从同一基底开始。连续读取时避免把补充再次追加到旧结果中。`comparisons` 按窗口访问保留 long、single、adaptive，持续补给封存后增加 cover、reserve 及其来源，`played` 标出真正多跑的对局。尚未完成整张图的救援按连续 trial 页核验，不能把已完成部分当作全体方案的胜率。训练与验证按整图划分。

首个已复核快照含 1,167 张图，至少一席有胜法的图为 1,167 张，全部席位有胜法的为 395 张，尚有 1,105 个席位没有胜法。下表新增轨迹以席位为单位，胜局只统计新增轨迹。

|来源|补充实战|新增轨迹|胜局|备注|
|---|---:|---:|---:|---|
|unwon|4|4|3|7611 双方都找到胜法|
|supply-window|94|42|12|47 次访问，18 次尚无持续补给对照|
|supply-duration|15|13|1|20 张图，43 个复用方案只保留对照关系|
