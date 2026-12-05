# 安装

[English](../installation.md) · [繁體中文](../zh-TW/installation.md) · **简体中文**

本指南带你从下载走到网关上线。配置（供应商密钥、路由、策略、客户端接入）见 [configuration.md](configuration.md)；服务注册、备份与升级见 [maintenance.md](maintenance.md)。

## 系统要求

| 平台 | 压缩包 | 备注 |
|---|---|---|
| Windows x64 | `aigate-<ver>-x86_64-pc-windows-msvc.zip` | Windows 10 / Server 2016 以上 |
| Windows x64（安装包） | `aigate-<ver>-x86_64-windows.msi` | MSI，支持 GPO/Intune 静默安装 |
| Linux x64 | `aigate-<ver>-x86_64-unknown-linux-musl.tar.gz` | musl 静态构建，无运行时依赖 |
| Linux ARM64 | `aigate-<ver>-aarch64-unknown-linux-musl.tar.gz` | musl 静态构建 |
| macOS Intel | `aigate-<ver>-x86_64-apple-darwin.tar.gz` | 二进制文件未签名 |
| macOS Apple Silicon | `aigate-<ver>-aarch64-apple-darwin.tar.gz` | 二进制文件未签名 |

每个包内含四个可执行文件（`aigate`、`aigate-scan`、`aigate-mark`、`aigate-watch`）、管理控制台资源（`web/dist/`）与构建来源证明文件，并列于该 Release 的 `SHA256SUMS.txt`。

无运行时前置要求：Linux 版为全静态链接；SQLite 数据库与 Web 控制台皆由可执行文件自行处理。

## 1. 下载与校验

从 [Releases](https://github.com/ascetic168/AIGATE/releases) 下载你所在平台的包，然后校验哈希值：

```powershell
# Windows（PowerShell）
Get-FileHash aigate-<ver>-x86_64-pc-windows-msvc.zip -Algorithm SHA256
# 与 Release 页面上的 SHA256SUMS.txt 比对
```

```bash
# Linux / macOS
sha256sum -c --ignore-missing SHA256SUMS.txt   # 在下载目录内执行
```

## 2. 安装

### 选项 A——压缩包（所有平台）

解压后得到一个自足的目录：

```
aigate-<ver>-<target>/
├── aigate            （Windows 上为 aigate.exe）
├── aigate-scan
├── aigate-mark
├── aigate-watch
├── web/dist/         管理控制台资源——由 `aigate` 提供服务
└── internal-commit.txt
```

请在这个目录内运行 `aigate`：管理控制台以**相对于工作目录**的 `web/dist` 提供服务。若把可执行文件放到别处（例如 `/usr/local/bin`），请在 `<工作目录>/web/dist` 保留一份 `web/dist`，或以工作目录设在包目录的方式启动进程。

### 选项 B——MSI 安装包（Windows）

直接双击 MSI，或静默部署：

```powershell
msiexec /i aigate-<ver>-x86_64-windows.msi /qn
```

MSI 会把 `aigate.exe`、`aigate-scan.exe`、`aigate-mark.exe`、`aigate-watch.exe` 与控制台资源安装到 `C:\Program Files\AIGATE\bin\web\dist`。安装为全机器范围并支持大版本升级；支持静默安装，适合以 GPO/Intune 大规模推送。MSI 不会注册 Windows 服务——见 [maintenance.md](maintenance.md#服务注册)。

### macOS

二进制文件未签名。首次启动请右键 →"打开"，或清除隔离属性：

```bash
xattr -d com.apple.quarantine aigate
```

## 3. 初始化

在包目录（或 `C:\Program Files\AIGATE\bin`）内：

```bash
# Linux / macOS
./aigate init
# Windows
.\aigate.exe init
```

`init` 会创建 `data/` 目录，内含：

- `data/aigate.db`——SQLite 数据库（用户、密钥、路由、策略、审计与机密事件日志）
- `data/master.key`——保管库主密钥（自动生成；**请立即备份**，见 [maintenance.md](maintenance.md#备份与恢复)）
- `admin` 账号，**一次性密码打印在终端**（只显示这一次）
- 默认路由：`ollama`（内部，机密 `allow`）、`openai` / `anthropic` / `azure`（外部，机密 `block`）

开发沙箱可加演示数据（一枚测试 API 密钥与一把假的供应商密钥，打印到 stdout——切勿用于生产环境）：

```bash
./aigate init --demo
```

## 4. 启动

```bash
./aigate serve
```

会启动两个平面：

| 平面 | 默认监听 | 用途 |
|---|---|---|
| 数据平面 | `0.0.0.0:8000` | 客户端连接的 LLM API 代理 |
| 管理平面 | `0.0.0.0:8080` | 管理控制台＋管理 API（用防火墙限制在管理网段） |

验证：

- 管理控制台：<http://localhost:8080>——以步骤 3 的一次性密码以 `admin` 登录
- 网关健康检查：<http://localhost:8000/health>

生产环境请将服务器置于终结 TLS 的反向代理（IIS / nginx / Caddy）之后，使用内部信任 CA 签发的证书——见 [configuration.md](configuration.md#tls-与网络)。

## 5. 监控平面（可选）

`aigate-watch` 是给消费者 AI 网站用的选择性 TLS 拦截代理（见 [introduction.md](introduction.md#监控平面)）。它是**可选**组件；部署时必须跑在**独立主机**上——绝不与网关或其他服务共用主机，因为它保管着拦截根 CA 的私钥。

最小上线流程：

1. 在监控主机**初始化**：`aigate-watch init`（数据库＋默认监控域名）与 `aigate-watch init-ca`（生成拦截根 CA——ECDSA P-384，有效期 10 年；私钥留在本机并收紧权限；命令会打印根证书路径与 SHA-256 指纹，供推送时核验）。
2. **签发代理凭据**——每人一组：`aigate-watch proxy-user <name> --name "显示名称"`（密码只显示一次）。以 `proxy-user-revoke` 撤销——立即生效；请纳入离职流程。
3. **启动服务**，须使用受 TLS 保护的监听器：`aigate-watch serve` 拒绝以明文模式启动，除非为代理监听器提供证书（`AIGATE_WATCH_TLS_CERT` / `AIGATE_WATCH_TLS_KEY`，由你的内部 CA 签发——绝不可用拦截 CA）。代理监听 `:3128`，供网关控制台使用的内部 API 在 `:3129`。
4. **接上控制台**：在网关主机设置 `AIGATE_WATCH_URL`（例如 `http://<watch-host>:3129`）与 `AIGATE_WATCH_TOKEN`（取自 `aigate-watch token`）——管理控制台即出现 **Watch** 板块，管理域名清单、机密规则、凭据、审计、告警与证据。
5. **推送到设备**：通过 GPO/Intune 的受信任根，把拦截根证书（`data/ca/root.crt.pem`，或从控制台下载）发布到受管理设备；并发布由 `aigate-watch pac --proxy watch.company.internal:3128` 生成的 PAC 文件，把监控域名导经代理。最后补上出站防火墙规则：只允许监控主机连到监控域名（并对这些域名拒绝 UDP/443，避免 QUIC 绕过代理）。

以下客户端行为**皆属设计**：在监控域名出现证书警告，代表该设备还没收到拦截根证书（把推送做完整，不要让用户跳过警告）；直连超时，代表防火墙正对绕过 PAC 的流量尽职尽责。固定证书（certificate pinning）的桌面/移动应用无法连上监控域名——请引导用户改用受管理的浏览器。环境变量见 [configuration.md](configuration.md#环境变量)，保留与每日检查见 [maintenance.md](maintenance.md#每日与每周检查)。

## 接下来

- [配置](configuration.md)——环境变量、供应商密钥、路由、接入第一个客户端
- [维护](maintenance.md)——注册为服务、备份、升级、日常运维
