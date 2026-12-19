# 3860/2 的 9 条不同胜局凭据

本档从[10 条首杀后准备试验](../5d6c88135ae9fac9be2d6192f842e7633ad4b27362d959230be418c12a99bb75/rows.json)按完整动作轨迹哈希 result.hash 分组，仅保留获胜的每组第一条。共 9 组，5,433 条指令，排除未胜项 cache-flex。原单项 stock 凭据保持不变。

[rows.json](rows.json) 每行对应一份按原 observer 从开局重决策并原生校验的游戏。逐条与保护视野的来源凭据比较，sameTrace 和 identical 均为真，无修复动作。每行 prior 是来源 link，full 是原 observer 下完整 one 的摘要。台账只应将本档作为一份输入，新增一个已解席位和九条不同轨迹。

```js
['inlet-tandem-stock', '27957256ff765a73a874f49b6c454470d050656d80859634fd08f1601208945d', 'rows',
 'f182136249b711ad8866e5b62c4982bf3fafc5948bda05f18ccbd65041d9e0e4']
```

```powershell
node scripts/mistvale-evolution-inlet-tandem-stock-wins.mjs --verify
node scripts/mistvale-evolution-inlet-tandem-stock-check.mjs
```

第二条命令在内存中把本档合入指定的 538 席历史版本，检查胜席和实际归档路径，只读原台账。
