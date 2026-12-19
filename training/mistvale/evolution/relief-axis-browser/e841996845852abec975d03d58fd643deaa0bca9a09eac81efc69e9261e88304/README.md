# 早期选向实验，仅供问题复现

请使用[可见射位与选向实验](../../relief-axis-public-browser/b31070bf2c4758f5a93cd3fb35490f7e48402604b223eff637277a6eaa753c47/README.md)中的离线页面。

本目录保留旧的实现。训练图 353/3 第 8 回合，使用相同合法移动菜单，只替换未探索地形，旧集火算法给出的移动落点就会变化。它不能代表只使用可见射位的策略。请勿将该页面用于公平评测。

用 `node --test tests/mistvale-evolution-relief-public.test.mjs` 复现原问题并核对修正。
