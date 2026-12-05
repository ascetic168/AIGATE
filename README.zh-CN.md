# AIGATE

**English** · [繁體中文](README.zh-TW.md) · **简体中文**

![Release](https://img.shields.io/github/v/release/ascetic168/AIGATE)

**企业 AI 流量的安检关卡——每一笔请求都经过验证，每一份机密文件都植入隐形水印，每一次泄露都能追溯源头。**

## 为什么需要 AIGATE

你的团队每天都在和 LLM 供应商对话——通过聊天界面、编码智能体（coding agent）、内部程序。每一场对话都可能把机密文件带出公司，一次复制粘贴就够了。

AIGATE 是员工（及其 AI 智能体）与所有 LLM 供应商之间唯一且强制的网关，建立在两项承诺之上：

1. **机密内容出不了这道关卡。** 每一笔出站请求都会被检查；被标记为机密的内容无法送达外部供应商。把机密资料复制粘贴，就不可能通过 AIGATE 上传到外部云端——尝试在关卡就被拦下，并通知你的安全团队。
2. **机密文件带着看不见的证据。** 被标记的文件内含隐藏签名，把每一份副本关联到来源文档与其指定接收人。如果资料经由其他渠道泄露，该证据可以识别来源文档、追踪泄露渠道与相关人员，并支持你对资料的所有权主张。

## 你将获得

- 🔒 **文本、文档与图像的隐形水印**——水印内容在使用中无法察觉：文本读起来一模一样，Office 文档打开一模一样，图像看起来一模一样。然而一旦文档泄露——被贴进公开聊天机器人、被转发给竞争对手——水印就能识别文档，以及这份文档当初发给了谁。
- 🛡️ **在网关拦截泄露**——每一笔出站请求都会被检查。流向外部供应商的机密资料在离开之前就被拦下；安全团队会自动收到通知。
- 🔑 **密钥留在公司手里**——用户永远看不到供应商 API 密钥。AIGATE 集中保管并在服务器端注入密钥，把每一 token 的用量归属到具体的人。
- 🧭 **一套策略，覆盖所有路由**——内部 LLM 与外部供应商在同一端点之后共存：机密工作自由流向内部模型；对外路由按策略保持干净。
- 🖥️ **即插即用集成**——现有的 OpenAI 兼容 SDK、编码智能体、聊天前端只需改一个网址即可接入。不必改代码、不必申请新账号、没有客户端密钥。
- 👁️ **消费者 AI 网站纳入监控（watch plane）**——消费者 AI 聊天网站（ChatGPT、Claude、Gemini 网页版）从一刀切封锁变为受监控的窄通道：经过监控代理送出的请求用同样的机密标记检测，命中即阻断并留存证据、发出告警；未命中的请求只留下元数据；监控名单之外的流量一律盲转发——不解密、不存储。
- ⚙️ **单包部署**——一个可执行文件承载完整服务，Web 管理控制台资源随附于同一包内（可选的监控平面代理一并附上）。提供 Windows、Linux（x64 与 ARM64）、macOS（Intel 与 Apple Silicon）预编译二进制文件。

## 整体架构

```mermaid
graph LR
    UI[网页聊天] --> AUTH
    AG[编码智能体] --> AUTH
    APP[内部程序] --> AUTH
    subgraph SG["AIGATE 网关"]
        AUTH[验证身份] --> INSPECT[检查机密内容]
        INSPECT --> ROUTE[按策略路由]
    end
    ROUTE --> INT[内部 LLM<br/>机密工作照常流通]
    ROUTE --> EXT[外部供应商<br/>机密内容遭阻断]
    SG -. 审计记录与告警 .-> SEC[安全团队]
```

## 开始使用

1. **下载**——从 [Releases](https://github.com/ascetic168/AIGATE/releases) 获取你所在平台的二进制文件。
2. **初始化**——`aigate init` 创建数据库、管理员账号与默认路由策略。
3. **启动**——`aigate serve` 启动网关与管理控制台。
4. **接入**——把任何 OpenAI 兼容的客户端或智能体指向网关；从管理控制台签发密钥。

macOS 二进制文件未经签名：首次启动请右键 →"打开"。每个 Release 都附有 `SHA256SUMS.txt` 供校验下载。

完整指南见 [docs/](docs/zh-CN/introduction.md)：**[简介](docs/zh-CN/introduction.md)** · **[安装](docs/zh-CN/installation.md)** · **[配置](docs/zh-CN/configuration.md)** · **[维护](docs/zh-CN/maintenance.md)**。

## 平台支持

| 平台 | 压缩包 |
|---|---|
| Windows x64 | `aigate-<ver>-x86_64-pc-windows-msvc.zip` |
| Windows x64（安装包，支持 GPO/Intune） | `aigate-<ver>-x86_64-windows.msi` |
| Linux x64（静态链接） | `aigate-<ver>-x86_64-unknown-linux-musl.tar.gz` |
| Linux ARM64（静态链接） | `aigate-<ver>-aarch64-unknown-linux-musl.tar.gz` |
| macOS Intel | `aigate-<ver>-x86_64-apple-darwin.tar.gz` |
| macOS Apple Silicon | `aigate-<ver>-aarch64-apple-darwin.tar.gz` |

每个压缩包含网关可执行文件、两个 CLI 工具、可选的监控平面代理（`aigate-watch`）以及管理控制台资源（`web/dist`）。请在解压后的包目录内运行 `aigate serve`（MSI 版：工作目录为 bin 目录），控制台才会一并提供服务。

## 诚实的边界

机密标记覆盖泄露量最大的途径——把内容复制到其他应用与聊天机器人。监控平面覆盖受管理设备浏览器上的消费者 AI 网站；固定证书（certificate pinning）的桌面/移动应用，以及未受管理的设备（BYOD），在设计上就在其能力范围之外。它是纵深防御（defense in depth）策略中的一层，与文档静态加密、出站连接管控和安全策略并行。和所有控制手段一样，它有边界；AIGATE 不宣称绝对防护。

## 许可

AIGATE 为专有软件——保留一切权利，详见 [LICENSE](LICENSE)。本项目的源代码未公开；提供预编译二进制文件供评估与授权部署。许可洽谈请通过 GitHub 与维护者联系。
