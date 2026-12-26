# 王国塔防的配乐 · Music of Kingdom Towers

这七首配乐由 AI 生成（Mureka 纯音乐接口），录音选自仓库的 `music-library/`。`scripts/build-kingdom-towers-music.mjs` 把它们剪成可以无缝循环的片段并统一响度。原录音结尾的 AI 语音提示没有收入循环，生成标识保留在每个文件的标签里（`AIGC`、`MUREKA_ID`）。

These seven pieces are AI-generated music (Mureka), taken from `music-library/` in this repository. `scripts/build-kingdom-towers-music.mjs` cuts them into loops and evens out their loudness. The spoken AI notice at the end of the recordings is not part of the loops; the AI label stays in the tags of every file (`AIGC`, `MUREKA_ID`).

| 文件 File | 曲名 Title | 用途 Used for | 录音 Recording | 模型与编号 Model and ID |
| --- | --- | --- | --- | --- |
| `title.ogg` | 晨钟与白鹿 · The Stag and the Belfry | 标题页、成就殿、图鉴、存档页、序章和终章 · Title, hall, codex, saves, prologue and epilogue | `music-library/kingdom-towers/01-menu.mp3` | mureka-7.6, 179452424224769 |
| `plan.ogg` | 羊皮纸上的群山 · Mountains in Ink | 大地图、无尽设置，以及战斗的布防阶段和结算 · World map, endless setup, and battles before the first wave and after the last | `music-library/kingdom-towers/05-atlas.mp3` | mureka-9, 179475151257601 |
| `early.ogg` | 橡木门外 · Beyond the Oaken Gate | 第 1–56 关和无尽模式，第一个首领之前 · Levels 1–56 and endless play, up to the first boss | `music-library/kingdom-towers/02-frontier.mp3` | mureka-7.6, 179453431054337 |
| `middle.ogg` | 石垒上的长影 · Shadows on the Rampart | 首领倒下以后的路上；第 57 关起也是开场 · On the road after a boss; from level 57 on also the opening | `music-library/kingdom-towers/03-battlements.mp3` | mureka-7.6, 179453508452353 |
| `siege.ogg` | 外城的第七面旗 · Seventh Banner on the Wall | 第 21 关起的后段 · The late part of battles from level 21 on | `music-library/kingdom-towers/06-siege.mp3` | mureka-9, 179475304349697 |
| `boss.ogg` | 铁冠出阵 · The Iron Crown Rides Out | 首领波，吹响号角到首领倒下 · Boss waves, from the horn until the boss falls | `music-library/kingdom-towers/07-champion.mp3` | mureka-9, 179475459342337 |
| `last.ogg` | 王冠下的最后一座桥 · The Last Bridge of the Crown | 最后一波；无尽模式里轮流出现 · The last wave; one of the themes in endless play | `music-library/kingdom-towers/04-coronation.mp3` | mureka-7.6, 179453644767233 |
