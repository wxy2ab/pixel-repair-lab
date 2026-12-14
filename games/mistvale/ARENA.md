# 雾河战记 · 指挥试炼

[打开开发版](arena.html)。离线单文件为 `release/Mistvale-Arena.html`。在浏览器中直接打开即可，不需要网络。可用右上角的语言按钮切换中英文。

## 参与挑战

1. 请在当前浏览器的同一个窗口中完成六题。每题独立，出场单位、生命、技能点和战况不会带到下一题。
2. 你执蓝方先手。带金冠的是领主。在回合上限内击败红方领主并保住自己的领主。超时算败。
3. 点蓝方单位或队伍栏切换选择。点亮点预览移动路线和移动消耗，再点同格或确认按钮。剩余移动力允许时可以继续走。
4. 点红方单位查看可用武器、每击伤害、次数、命中率、反击风险和预计伤害。点武器才会攻击。施放技能时先点技能，再选高亮目标并确认。攻击或施法会结束该单位的行动。
5. 点“结束回合”后由普通 AI 指挥红方。回合结束前未用完的行动机会会失效。可以在“战报”中回看本次打开页面后的行动。
6. 本题结束后再显示配对结果。点“下一题”继续。全程没有读档、撤销、托管、经济建设、额外招募或资源秘技入口。

页面自动把本轮指令和已完成题目写入浏览器本地存储。刷新会重放合法指令，恢复当前进度。请保留同一文件路径和浏览器配置，不要在两个标签页同时玩。浏览器若禁止本地存储，离开页面会丢失进度。页面会提示保存失败。

## 配对和计分

每题双方使用同一张镜像地图，每侧有 2 到 4 个单位，均已晋升。玩家与超级 AI 分别在完全相同的初始局面里指挥蓝方，面对同一普通 AI。两次运行使用相同的兵种、位置、资源、先后手和随机种子。指令不同会改变对手反应和随机数的消耗顺序，因此每次出手的结果未必相同。

首次完成一题后才计算它的超级 AI 对照结果。对照走实际引擎的 `M.ai(s, {super:true, style:'balanced', focus:0, heroMode:'manual'})`。红方两次都用 `M.ai(s)`。移动、战斗和技能均由 `M.act` 结算。

- 一胜一败，获胜方领先。
- 同胜，先比所用回合数，少者领先。回合相同时，存活单位的剩余生命总和高者领先。仍相同则计平。
- 同败计平，避免奖励拖延。“存活”仅供查看。

## 导出并核对

点击“战绩”或结算框的“导出 JSON”。每次导出都包含本次记录至今**全部已完成**的配对题目。每位参与者只提交最后一次导出，重复提交会导致重复计数。文件包含试炼编号、固定种子、蓝方两次运行的游戏指令（含局内单位编号）、最终结果和计分。文件不含姓名、设备标识、时间戳或浏览器资料。页面不会自动上传。

在同一版本的项目根目录运行以下命令。可一次列出多个文件。

```sh
node scripts/package-mistvale-arena.mjs --verify Mistvale-Arena.json
```

核对程序逐题重新执行玩家指令、普通对手和超级 AI，核对合法性、成绩和配对计分。输出中的 `accepted` 和 `rejected` 是文件数，`pairedTrials.player`、`tie`、`ai` 是有效文件中双方领先及打平的题次数。有文件不可读或结果无法重现时命令返回非零状态。请保留原始 JSON 及生成测试页面时对应的源代码版本。改动规则或 AI 后，旧成绩可能不能按新程序复现。

## 评测范围

- 这是一组小队战术配对试题。玩家与超级 AI 分别挑战相同对手，没有直接交战。结果只反映这六题的表现，不能外推至经营、战役、长期成长或所有普通玩家。
- 浏览器的本地记录无法鉴别操作者、强制首次作答，或阻止修改客户端和清除存储。重放验证可核对游戏结果，无法证明真人身份。正式盲测应使用相同版本、独立空白浏览器配置，统一说明和作答机会。参与者在答题前不查看参考结果或别人的指令。若多人共用设备，给每人独立配置。
- 报告结果时请同时列出有多少位真实参与者、各题胜负、完整和未完成的记录数。六个题次来自同一位玩家时不能当作六名独立参与者。重复种子、学习效应、特定地图和玩家经验都可能影响结果。自动化操作只能验证页面和回放，不能计入真人样本。

## 开发与验证

```sh
node scripts/package-mistvale-arena.mjs
node --test tests/mistvale-arena.test.mjs
```

设置环境变量 `MISTVALE_BUNDLE=1` 后运行同一测试命令，可检查离线单文件。浏览器部分使用 Playwright，支持已安装的 Chromium、Chrome 或 Edge。

---

## Command Trials

Open `release/Mistvale-Arena.html` locally and select **EN**. You move first as blue. Select an ally, pick a dot to preview movement, then confirm. Pick a red unit to inspect attack and counter odds before choosing a weapon. A strike or spell spends one unit's action. Defeat the crowned red lord before time runs out and protect your own.

After each of six independent trials, Super AI plays blue separately from the same starting state against the same standard AI. Different actions can change which rolls are consumed. Wins outrank losses. When both win, fewer turns wins, then higher total remaining HP. Two losses tie.

Progress stays in local browser storage. Keep the same file and browser profile. Use **Results → Export JSON** once at the end. Each report contains all completed trials, game orders, public seeds and scores. No names, timestamps or device IDs are included. Nothing is uploaded automatically. The verification command above replays orders with the matching source version and checks scores. It counts trials, not people. A replay cannot establish who played or exclude retries. Use a fresh profile per participant, equal conditions and one report per player. Results only cover this small tactical set. They cannot establish general superiority over human players.
