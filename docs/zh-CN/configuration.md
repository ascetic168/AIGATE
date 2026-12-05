# 配置

[English](../configuration.md) · [繁體中文](../zh-TW/configuration.md) · **简体中文**

AIGATE 没有要编辑的配置文件：静态设置来自环境变量（会自动加载工作目录下的 `.env` 文件），而所有会随时间变动的项目——供应商密钥、路由、策略、用户、API 密钥、水印密钥——都以数据形式通过管理控制台管理。

## 环境变量

在服务环境中，或工作目录的 `.env` 文件内设置。

| 变量 | 默认 | 说明 |
|---|---|---|
| `AIGATE_DB_URL` | `sqlite://data/aigate.db?mode=rwc` | 数据库连接。需外部 MariaDB/PostgreSQL 时，须以 sqlx feature 重新构建二进制文件。 |
| `AIGATE_DATA_BIND` | `0.0.0.0:8000` | 数据平面（LLM 代理）监听地址 |
| `AIGATE_ADMIN_BIND` | `0.0.0.0:8080` | 管理平面（控制台＋API）监听地址 |
| `AIGATE_MASTER_KEY` | 读取 `data/master.key` | 保管库主密钥（64 个 hex 字符）。计划任务／服务启动时以环境变量设置；见 [maintenance.md](maintenance.md#密钥生命周期)。 |
| `AIGATE_NOTIFY_WEBHOOK_URL` | — | 机密事件通知 webhook（Teams incoming webhook）。事件每 5 分钟去重。 |
| `AIGATE_PUBLIC_BASE` | `http://localhost:8000` | 客户端应使用的基地址；出现在控制台显示的 API 密钥接入说明中。生产环境设为 `https://aigate.company.internal`。 |
| `AIGATE_WM_MAC_KEYS` | — | 水印验证密钥，作为控制台 Watermark Keys 页面的环境变量后备；逗号分隔的 64-hex 值。两个来源的密钥会一起验证。 |
| `AIGATE_WATCH_URL` | — | 监控平面内部 API 基地址（例如 `http://watch-host:3129`）。与 `AIGATE_WATCH_TOKEN` 一起设置后，控制台才会出现 **Watch** 板块；未部署监控平面则两者皆留空。 |
| `AIGATE_WATCH_TOKEN` | — | 监控服务令牌（`agw_…`，由 `aigate-watch token` 只显示一次）。网关以此向监控内部 API 出示身份；在监控主机上撤销立即生效。 |
| `RUST_LOG` | `info` | 日志过滤器（tracing `EnvFilter`），例如 `debug` 或 `aigate=debug` |

监控主机自己的 `aigate-watch` 进程另有一组 `AIGATE_WATCH_*`（数据库、监听地址、监听器证书、拦截 CA 目录、水印验证密钥、告警 webhook、扫描大小上限）——见 [installation.md](installation.md#5-监控平面可选)。

## 首次配置

以 `aigate init` 打印的一次性密码，用 `admin` 登录管理控制台（`http://localhost:8080` 或生产环境网址），依次走过各个标签页。标签页可见性跟随登录者的角色。

### 1. Credentials——保存供应商 API 密钥

在 **Credentials** 加入真实的供应商密钥（OpenAI、Anthropic、Azure…）。密钥在写入数据库之前，先以保管库主密钥用 AES-256-GCM 加密；控制台只显示简短提示。用户永远看不到这些密钥——网关在服务器端把它们注入上游请求。

### 2. Routes——端点与策略

预置四条路由：

| 路由 | 类型 | 上游 | 机密策略 |
|---|---|---|---|
| `ollama` | 内部 | `http://localhost:11434` | `allow` |
| `openai` | 外部 | `https://api.openai.com` | `block` |
| `anthropic` | 外部 | `https://api.anthropic.com` | `block` |
| `azure` | 外部 | 占位符——**请改成你的资源地址** | `block` |

把基地址改成你的实际情况（Azure 尤其），并设置各路由的机密策略：

| 策略 | 水印命中时的行为 |
|---|---|
| `allow` | 放行（供内部 LLM 使用） |
| `strip` | 放行，但移除／中和被水印的内容 |
| `block` | 以 `403 confidential_blocked` 拒绝请求，产生安全事件 |
| `log_only` | 放行，但记录事件 |

对外路由维持 `block`；对内路由 `allow`。事件一律写入审计日志，并（若已配置）触发 Teams 通知。

### 3. Users——你的成员

创建用户账号（部门用户、安全人员）。角色决定控制台能力：`admin`（完整）、`security_admin`（保管库、策略、审计、机密事件覆写），以及普通用户（自助 API 密钥）。

### 4. API Keys——客户端凭据

为每位用户或服务账号签发 `aig_` 密钥：设置 `allowed_routes`（例如管理员 `["*"]`、特定团队 `["openai"]`）、到期日与客户端类型。控制台会依 `AIGATE_PUBLIC_BASE` 生成可直接粘贴的接入说明。

### 5. Watermark Keys——标记验证

在 **Watermark Keys** 页面签发水印验证密钥。密钥立即生效——不必重启。最新的密钥是 `aigate-mark` 用于新标记的那把；旧密钥保留在清单中，让先前标记的文档在轮换期间仍可验证。若要把 `aigate-mark` 交给标记团队，请当面交付密钥值（创建时只显示一次）。任何地方都没有设置密钥时，网关事件会记为 `unverified`——拦截不受影响，只是事件的证据力度较弱。

### 6. Watch——消费者 AI 网站监控

网关接上监控主机（`AIGATE_WATCH_URL` + `AIGATE_WATCH_TOKEN`）后即会显示。此板块显示拦截根 CA 指纹与监听器状态，并管理：

- **监控域名**——代理拦截的消费者 AI 网页域名清单（预置 ChatGPT、Claude、Gemini 网页版）。新增、停用（被停用的域名会拒绝连接，而不是悄悄变成未监控的通道）或移除域名，皆于 30 秒内生效；记得让出站防火墙与清单保持同步。
- **机密规则**——对送往监控域名的请求内容评估的关键字与 regex 规则。命中即阻断请求、留存证据并发出告警，与网关水印命中完全相同。
- **代理凭据**——每人一组（密码只显示一次）；停用立即生效，应列入离职检查清单。同一组凭据同时被多台机器使用时，监控主机会发出告警。
- **审计／证据／告警**——监控审计表只记录元数据（时间、凭据、来源 IP、域名、大小）；证据清单只放命中的案件，某一行背后的请求内容只在你打开时，才从监控主机取回。

权限跟随控制台角色：读取需 `watch:read`、变更需 `watch:manage`（管理员两者皆有）。

## 连接客户端

数据平面是透明的已验证代理：路由名称是路径的第一段，其后全部转发到该路由的上游。

```text
https://<gateway>/<route>/<upstream-path>
```

**OpenAI 兼容程序与 SDK**——只改一个网址：

```python
client = OpenAI(
    base_url="https://aigate.company.internal/openai/v1",
    api_key="aig_...",        # 由管理控制台签发，而非供应商
)
```

**编码智能体（Claude Code 等）**：

```powershell
setx ANTHROPIC_BASE_URL "https://aigate.company.internal/anthropic"
setx ANTHROPIC_AUTH_TOKEN "aig_..."
```

**给其他人的网页聊天**——把内部部署的 Open-WebUI 这类聊天前端，以服务账号密钥指向网关。终端用户永远碰不到 API 密钥；每一条消息仍然通过网关扫描。

### 验证整条链路

```bash
curl https://aigate.company.internal/openai/v1/chat/completions \
  -H "Authorization: Bearer aig_..." \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o","messages":[{"role":"user","content":"ping"}]}'
```

每一种失败都有独特而有意义的回应：

| 回应 | 意义 |
|---|---|
| `401 invalid_key` | 密钥缺失或无效 |
| `403 key_expired` / `key_disabled` | 密钥过期或已撤销 |
| `403 route_forbidden` | 密钥的 `allowed_routes` 不包含此路由 |
| `403 confidential_blocked` | 机密水印命中——请求遭阻断，已通知安全团队 |
| `413` | 请求主体超过路由的 `max_body_mb` 上限 |
| `502 upstream_unreachable` | 上游供应商无法连接（检查防火墙／供应商密钥） |

## TLS 与网络

- **TLS**：在 `127.0.0.1:8000`/`:8080` 前方的反向代理（IIS / nginx / Caddy）终结 TLS，使用你的内部 CA 签发的服务器证书，并通过 GPO 把 CA 根证书发布到域内机器。网关本身提供明文 HTTP。
- **管理平面 ACL**：用防火墙把 `:8080` 限制在管理网段。
- **出站连接允许清单**：把网关服务器的出站 HTTPS 限制在路由实际使用的 LLM 供应商域名——这条规则封死"客户端直连供应商"的绕行路径。固定网关服务器的出站 IP，允许清单才能收得紧。
