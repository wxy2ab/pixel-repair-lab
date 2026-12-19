# Mistvale 训练脚本的可选启动加速

在项目根目录运行，使用与本次实测相同的 Node 24.14.1 或已通过下方测试的兼容版本。只在需要加速的命令前加 `--import`，无需更改项目配置或设置全局环境变量。下面的示例只导入 Bourse 并打印版本目录。

```powershell
node --import ./scripts/mistvale-evolution-input-cache.mjs --input-type=module -e "console.log((await import('./scripts/mistvale-evolution-inlet-bourse.mjs')).root)"
```

## 范围与限制

训练脚本在模块顶层多次调用 [sources](./mistvale-evolution-toll-eval-control.mjs) 递归解析重叠依赖，再由 [version](./mistvale-evolution-jobs.mjs) 按顺序读取源码计算版本。Node 的模块缓存不会消除这些显式读取。

[预加载模块](./mistvale-evolution-input-cache.mjs) 用同步 ESM 解析钩子，仅为这两个模块的 `node:fs` 导入提供专用读取函数。只复用脚本目录下 `mistvale-*.mjs` 的 UTF-8 文件 URL。引擎文件、普通路径、二进制读取、权重、历史对局和归档均走原始接口。全局文件系统接口、脚本执行内容、源码扫描顺序和散列计算保持原样。

每次读取都核对文件标识、长度、权限和纳秒时间戳。首次读取前后还要核对一次。创建、写入或状态变更时间距读取器启动不足 3 秒的文件及之后变动的文件直接重读，避免同一时钟刻度内的连续改写命中旧文本。软链接、多硬链接、无可靠文件标识、大于 1 MiB 的文件和超过 768 项的部分也直接读取。没有长期打开的文件句柄。文本在下一次事件循环的清理回调中释放，进程之间不共享。

仅建议在本机时间和文件状态变更时间可信的本地文件系统上使用。若文件系统会返回陈旧属性，或工作区可能回滚时钟、还原元数据快照，应省略该参数。源码发生变更时应重新启动任务，Node 已执行的模块没有热更新。工作线程若继承启动参数会独立加载该模块，本次只测单进程。

## 复核

```powershell
node tests/mistvale-evolution-input-cache.test.mjs
node --import ./scripts/mistvale-evolution-input-cache.mjs scripts/mistvale-evolution-input-cache-bench.mjs --replay
node --input-type=module -e "const s=performance.now(); const {root}=await import('./scripts/mistvale-evolution-inlet-bourse.mjs');console.log('native ms',Math.round(performance.now()-s),root)"
```

基准在单进程中独立重读 Bourse 依赖，逐项核对原始顺序和版本，再按原生、复用、复用、原生顺序分别对同一批 32 个脚本计算 8 次指纹。每段开始先清空池。可选的 `--replay` 只读第 194 批已封存的训练图 6985/0，使用原生引擎复放商队路线，核对完整回执和终局。最后一行用于另起一次原生导入，分开运行即可。

本机实测四项测试通过，覆盖同长度且恢复修改时间的覆盖写入、原子替换、删除重建、读取旁路、清理和指纹。Bourse 启动时 31,625 次目标读取中实际加载 600 次，复用 31,025 次。完整依赖树 588 项，原生及复用后的版本均为 `22eb1966c30d6e0c917a59d0f7c2390be7baded9ccb71bcf0decadc4909a65f9`。1,049 条指令的回放哈希为 `b8e8b48de040c8d6fa456dc71cf713d274a19277f66c337080d80052a17d0c9d`。

同进程小样本两段合计原生 116.97 毫秒、复用 52.18 毫秒。相邻两次完整导入分别为原生 11.304 秒、复用 7.881 秒。启动仍需解析模块、计算散列和装载引擎，耗时受磁盘及系统负载影响。这里没有测量并发训练速度。
