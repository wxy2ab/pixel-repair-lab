# 雾河战记 · AI 编剧接入指南

[English instructions](#mistvale-ai-writer-setup)

单文件版和源码版都能离线游玩。AI 托管在游戏内运算。只有使用「AI 编剧」向模型生成或修改设计时，才需要可访问的模型服务。请先确认服务支持 OpenAI 兼容的 Chat Completions 接口。

**调整难度**　生成或导入故事后，在预览里选择「本章难度」。若要统一所有章节，点「应用到全战役」。可先统一为标准，再把序章调到轻松，终章调到困难。预览只显示任务所需的层。若要玩家走访地下或天空，请把剧情地标放在对应层，或设置需要跨层的机关。导出时会一并保存设置。这些操作在本地完成。

**设计城建节奏**　故事战役默认每回合经营不限次。可在创作要求里写「只把第二章的买卖限制为每回合一笔」，或在剧本 JSON 的第二章加入 `"townLimits":{"trade":1}`。建设、特训、制作和工程仍可按资源和前置条件连续进行。详见[每回合经营次数](README.md#每回合经营次数)。

| 使用场景 | 建议方式 |
| --- | --- |
| 双击 `Mistvale.html` 或 `index.html`，模型允许浏览器跨域请求 | 浏览器直连 |
| 模型需要保密的 API 密钥，或直连被浏览器拦截 | 本机服务，需要含 `author-server.mjs` 的完整游戏目录 |

**战场地标**　可在创作要求中写「第二章让领主去小屋升桥，第三章开放船坞和飞行坞」。每章可分别指定 `frontier`。模型可选预设，由引擎安放地标。想让地震精确影响某段城墙，可在本地按[配置说明](WORLD.md)填写 `world`，并核对每条剧情分支的地图。

**设计侦察路线**　可以要求编剧「第一章全景介绍渡口，第二章让对岸有雾，第三章从营地探索全图。每章在故事里说明目标方向」。在预览的「本章迷雾」中可分别调整，导出剧本会保留各章设置。剧本每章的 `fog` 可分别填 `off`、`partial` 或 `all`。需要提前标出地标时，可按[探索迷雾](README.md#探索迷雾)配置 `clear`。藏在雾中的任务地标先给出方位，探索后才可定位。

## 浏览器直连

打开「AI 编剧」并展开「模型连接」。如果已经检测到本机服务，可切换到「浏览器直连」。填写服务商提供的 API 根地址和模型 ID，按需填写密钥。确认目标地址后再点「生成剧本」或「AI 改稿」。

- 例如，本机模型已在 11434 端口运行、接口前缀为 `/v1` 时，填写 `http://127.0.0.1:11434/v1`。游戏会补全 `/chat/completions`，也可填写完整端点。地址中不能包含用户名、密码、查询参数或片段。
- 允许使用 HTTP 或留空密钥的主机仅有 `127.0.0.1`、`localhost` 和 `[::1]`。其他地址须使用 HTTPS 和密钥。
- 浏览器直接向指定服务发送请求。密钥会出现在该请求的授权头中，只在当前页面内存中保留。点「清除连接信息」可移除。共用电脑或不希望在浏览器中输入密钥时，建议使用下方的本机服务。
- 若只使用聊天网页，可点「复制提示词」，自行发送给模型，再将返回的 JSON 粘贴回游戏。这种方式无需在游戏内配置密钥。

## 本机服务

推荐使用 Node.js 22.12 或更高版本，无需安装依赖。服务负责托管游戏页面，并按指定配置转发请求。它不会安装或启动模型。

在 Windows 中，打开游戏目录，也就是同时放有 `index.html` 和 `author-server.mjs` 的文件夹。在地址栏输入 `powershell` 后按回车。下列示例使用已启动的免密本机模型，请替换端口和模型 ID。若当前终端已有其他服务的密钥，请先清除该终端中的 `AI_API_KEY`，以免把它传给本机模型。

```powershell
node --version
$env:AI_API_BASE_URL = 'http://127.0.0.1:11434/v1'
$env:AI_API_MODEL = 'your-local-model-id'
node .\author-server.mjs
```

使用远程服务时，在单独的 PowerShell 窗口中运行以下命令。把示例地址和模型名换成服务商给出的值。等到出现输入提示再粘贴密钥，避免将它写进命令历史。

```powershell
$env:AI_API_BASE_URL = 'https://models.example/v1'
$env:AI_API_MODEL = 'your-model-id'
$secret = Read-Host 'API key' -AsSecureString
try {
  $env:AI_API_KEY = [System.Net.NetworkCredential]::new('', $secret).Password
  node .\author-server.mjs
} finally {
  Remove-Item -LiteralPath Env:AI_API_KEY -ErrorAction SilentlyContinue
  $secret.Dispose()
}
```

1. 保持终端运行，在浏览器打开终端显示的地址，默认是 [http://127.0.0.1:8787/](http://127.0.0.1:8787/)。请使用地址里的 `127.0.0.1`，以便通过同源检查。
2. 在这个页面打开「AI 编剧」，选择本机服务。页面可查看配置是否可用以及模型名，密钥保留在服务器进程中。
3. 结束时在终端按 `Ctrl+C`。如需换端口，启动时运行 `node .\author-server.mjs 8790`。浏览器按来源分别保存进度，换端口或从文件版切换到服务版前，请先导出要保留的进度。

在仓库根目录可运行 `node games/mistvale/author-server.mjs`。macOS 和 Linux 可用终端配置同名环境变量，再运行相同的 Node 命令。

### 配置来源和隐私

命令行启动时仅读取 `AI_API_BASE_URL`、`AI_API_MODEL`、`AI_API_KEY`。按字段优先使用进程环境，其次是启动命令所在目录的 `.env`，最后是游戏目录的 `.env`。高优先级配置更改接口地址时，旧地址的密钥会被丢弃。修改配置后重启服务。

本机服务仅监听 `127.0.0.1`。浏览器向同源服务提交系统指令和设计要求。模型实际收到模型 ID、这两条消息以及非流式请求标志。消息可能包含你要求修改的原设计。不要在设计内容里填写密钥或个人隐私。使用远程模型时，这些内容会发送给该服务商，可能按其规则计费或留存。

游戏的传输模块和本机服务不会把密钥写入日志、存档或配置文件。已有的 `.env` 是明文文件，请勿随源码分享。本机服务无法阻止同一台电脑上其他程序调用接口，用完请关闭。

### 常见问题

| 现象 | 处理方法 |
| --- | --- |
| 看不到本机服务或模型未配置 | 使用终端给出的页面。打开同一地址下的 `/api/author/status` 查看 `available` 和 `model`。状态只检查配置格式，实际生成才能验证模型可用性。 |
| 连接失败 | 确认模型服务已运行。浏览器直连还需服务端允许跨域请求和预检。部分服务不接受文件页面的来源，可改用本机服务。 |
| 密钥、模型或接口错误 | 检查密钥权限、准确的模型 ID、`/v1` 路径和最终端点。适配器拒绝重定向。 |
| 等待超时或输出被截断 | 单次上限 180 秒，响应体最多 2 MiB。可减少章节数、缩短要求，或调整模型端的输出上限。 |
| 服务繁忙或额度不足 | 本机服务一次处理一份设计。等前一份结束，或检查服务商的限流与余额。 |

# Mistvale AI Writer setup

Both the single HTML file and the source edition support offline play. Autoplay runs inside the game. To generate or revise designs with **AI Writer**, use a model service that supports OpenAI-compatible Chat Completions.

**Difficulty**　After generating or importing a story, select **Difficulty** in the chapter preview. Choose **Apply to all** to set a baseline, then set the opening chapter to Easy and the finale to Hard. Preview shows only the layers required by the chapter. Place a story site in the Depths or Sky or add a multi-layer puzzle to take the party there. You can export your settings offline.

**Setting the pace of a town**　Town actions are unlimited by default. Ask the writer to “allow only one purchase or sale per turn in chapter 2” or add `"townLimits":{"trade":1}` to the second chapter in your story JSON. Building, training, crafting and project work can continue while resources and prerequisites allow. See [Town action limits](README.md#town-action-limits).

**Field sites**　Ask the writer for a bridge-raising bell house in chapter 2 and docks in chapter 3. Each chapter can specify a `frontier` preset. For exact coordinates, edit `world` locally as described in the [field guide](WORLD.md#field-guide) and check both story branches.

**Scouting routes**　Ask the writer to introduce a clear ferry crossing, conceal the opposite shore in chapter two, and explore from camp in chapter three. Adjust Chapter fog in the preview before exporting. Each chapter accepts a `fog` setting of `off`, `partial` or `all`. The journal gives a direction until a site is discovered. To leave specific landmarks visible, use [custom clearings](README.md#exploration).

## Direct connection

Open `Mistvale.html` or `index.html`. In **AI Writer**, expand **Model connection**. If a local bridge is available, switch to **Browser direct**. Enter the provider’s API base URL, model ID and key. Check the destination before choosing **Generate story** or **Revise with AI**.

- For a model already listening locally on port 11434 with a `/v1` prefix, enter `http://127.0.0.1:11434/v1`. The adapter appends `/chat/completions` unless already present. Omit URL credentials, query parameters and fragments.
- HTTP or a blank key is allowed only on `127.0.0.1`, `localhost` and `[::1]`. Other hosts require HTTPS and a key.
- The browser sends the authorization header directly to your provider. Use **Clear connection** to remove the key from page memory. Use the local server below to keep credentials out of the browser or to avoid browser cross-origin restrictions.
- If you use a chat website, select **Copy prompt**, send the text to your model and paste the resulting JSON into the game. This works without configuring a key in the game.

## Local server

Use the full game folder with `author-server.mjs`. Node.js 22.12 or later is recommended. No packages are required. The server hosts the game and forwards design requests. You supply a running local model or a remote provider. For a keyless model, check that your terminal has no `AI_API_KEY` left over from another service.

On Windows, open the game folder containing `index.html`, type `powershell` in Explorer’s address bar and press Enter. Use the [PowerShell examples above](#本机服务). The first connects to a running local model. The second prompts privately for a remote API key. Substitute your actual URL and model ID. On macOS or Linux, set the same environment variables in your terminal and run `node author-server.mjs` in the game folder. From the repository root use `node games/mistvale/author-server.mjs`.

1. Keep the terminal open. Browse to the printed address, normally [http://127.0.0.1:8787/](http://127.0.0.1:8787/). Use the literal IP address so the page and server share the expected origin.
2. Open **AI Writer** on this page and choose the local server. The browser sees availability and the model name. The server holds the key.
3. Press `Ctrl+C` to stop. To change the port, run `node author-server.mjs 8790`. Browser saves belong to each origin, so export progress before changing ports or switching between file and server editions.

### Configuration and privacy

The command-line launcher reads only `AI_API_BASE_URL`, `AI_API_MODEL` and `AI_API_KEY`. Each process environment value takes priority over the working directory’s `.env`, then the game directory’s `.env`. Overriding the URL discards a key inherited from a different destination. Restart after changing these settings.

The bridge listens only on `127.0.0.1`. The browser submits system instructions and the design request to its own server. The model receives those two messages, the model ID and a non-streaming flag. Messages may include a design being revised. Keep secrets and personal information out of the prompt. Remote providers may store or bill for requests under their own policies.

The transport and server never write keys to logs, saves or configuration files. Existing `.env` files contain plain text. Exclude them when sharing the game. Other local processes can access the server, so stop it when finished.

### Troubleshooting

| Symptom | What to check |
| --- | --- |
| Local option missing or unavailable | Open the printed address and inspect `/api/author/status` on that origin. The `available` and `model` fields describe the configuration. A generation request tests the actual connection. |
| Connection failed | Verify the provider is running. A direct browser connection requires CORS and preflight support. If the service rejects file origins, use the local server. |
| Authorization or endpoint error | Check key permissions, the model ID and the final endpoint including any `/v1` prefix. Redirects are blocked. |
| Timeout or truncated output | Each request has a 180-second timeout and a 2 MiB response limit. Ask for fewer chapters, shorten the prompt or adjust the provider’s output limit. |
| Service busy or quota reached | The local server handles one design at a time. Wait for it to finish or check your provider’s rate limits and balance. |
