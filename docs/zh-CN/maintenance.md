# 维护

[English](../maintenance.md) · [繁體中文](../zh-TW/maintenance.md) · **简体中文**

把 AIGATE 当成长期服务来运营：进程监督、备份、升级、密钥生命周期，以及让安全姿态经得起检验的每日／每周检查。

## 服务注册

网关是一个普通的前台进程（`aigate serve`）；请向所属平台的服务管理器注册。**把工作目录设在含有 `web/dist` 的目录**——管理控制台由该相对路径提供服务。

**Windows（NSSM）：**

```powershell
nssm install AIGATE "C:\Program Files\AIGATE\bin\aigate.exe" "serve"
nssm set AIGATE AppDirectory "C:\Program Files\AIGATE\bin"
nssm set AIGATE AppEnvironmentExtra AIGATE_NOTIFY_WEBHOOK_URL=https://... AIGATE_PUBLIC_BASE=https://aigate.company.internal
nssm start AIGATE
```

（Windows 任务计划程序也可以——把"起始于"设到 bin 目录。）

**Linux（systemd）`/etc/systemd/system/aigate.service`：**

```ini
[Unit]
Description=AIGATE LLM gateway
After=network.target

[Service]
WorkingDirectory=/opt/aigate
ExecStart=/opt/aigate/aigate serve
Restart=always
Environment=AIGATE_PUBLIC_BASE=https://aigate.company.internal
# 建议以 EnvironmentFile= 注入主密钥，而非 data/master.key
# EnvironmentFile=/etc/aigate/aigate.env

[Install]
WantedBy=multi-user.target
```

监控平面在其独立主机上以同样方式注册（`aigate-watch serve`，工作目录＝其数据目录）。绝不与网关或其他服务共用主机——它保管着拦截根 CA 的私钥。

## 备份与恢复

| 对象 | 频率 | 方法 |
|---|---|---|
| `data/aigate.db` | 每日 | SQLite backup API，或停机时的文件系统快照；内含用户、密钥、路由、审计与机密事件。自内部版本 0.1.5 起，数据库以 WAL 模式运行——服务运行中复制时，须将 `aigate.db`、`aigate.db-wal` **与** `aigate.db-shm` 三者一起复制（或改用 SQLite backup API／`VACUUM INTO`，可产生一致的单一文件） |
| `data/master.key` | 一次，及任何变更时 | **异地保存、收紧访问。** 丢失它代表保管库里每一把供应商密钥都无法恢复 |
| `aigate` 可执行文件 + `web/dist` | 每次发布 | 从 Releases 重新下载；无本地状态 |
| 监控主机：`data/watch.db`、`data/ca/` | 每日（DB）；CA 私钥绝不离开主机 | 监控数据库保存审计、证据与告警表；比照网关 DB 备份（建议 SQLite backup API）。拦截根 CA 的**私钥绝不可离开监控主机或进入普通备份**——丢失后唯一的恢复方式是重建 CA，并把新根证书重新发布到所有设备，这正是该主机访问必须收紧的原因 |

恢复演练：在一台干净机器上恢复 `data/`，设置 `AIGATE_MASTER_KEY`（或放回 `data/master.key`），运行 `aigate serve`、登录，确认某把供应商凭据仍可解析（第一次上游调用时会注入）。生产环境搭建完成后至少做一次——从未恢复过的备份只是希望，不是备份。

## 升级与回滚

1. 备份 `data/aigate.db` 与 `data/master.key`。
2. 下载新包；替换可执行文件与 `web/dist`（维持同一工作目录）。
3. 重启服务。数据库结构迁移在启动时自动执行，且只做加法（新表／新列，无破坏性变更）。
4. 回滚：停止服务、恢复旧可执行文件与 `web/dist`、重启。较新的结构不会弄坏旧版本。

## 密钥生命周期

| 密钥 | 存放位置 | 轮换 |
|---|---|---|
| 保管库主密钥 | `data/master.key` 或 `AIGATE_MASTER_KEY` | 分阶段推进：先用自动生成的文件；再改由服务管理器以环境变量注入；KMS/DPAPI 集成在规划中。轮换需重新加密供应商凭据——请与维护者一起规划。 |
| 供应商 API 密钥 | 保管库（静态以 AES-256-GCM 加密） | 在 **Credentials** 更换——立即生效，不必重启 |
| 水印验证密钥 | 控制台（数据库），`AIGATE_WM_MAC_KEYS` 环境变量后备 | 在 **Watermark Keys** 轮换：签发新密钥，旧密钥保留在清单中，直到未决文档重新标记后再退役。不必重启，立即生效 |
| API 密钥（`aig_`） | 数据库中哈希存放 | 创建时设到期日；从 **API Keys** 撤销。用户只看得到自己的密钥 |
| 监控代理凭据 | 监控主机上哈希存放 | 从控制台 Watch 板块或 `aigate-watch proxy-user` 签发（密码只显示一次）；从控制台或 `proxy-user-revoke` 停用——立即生效。列入离职检查清单 |
| 监控拦截根 CA | 私钥只在监控主机（`data/ca/root.key.pem`） | `init-ca` 拒绝覆写既有 CA。轮换＝新的 CA 目录、经 GPO/Intune 重新发布新根证书，再让旧的退役；叶证书有效期 24 小时，客户端会自行收敛 |

## 每日与每周检查

- **对账拦截与通知**：审计页（`Audit & Events`）的命中数应与 Teams 通知相符；去重窗口可解释小幅落差。
- **盯 `decode_failure`**：`audit_logs.scan_result = decode_failure` 的比例上升，通常代表上游文本在抵达网关前被转码（例如老旧的 Big5 环境）——修掉来源编码问题，否则扫描盲区会扩大。
- **盯通知健康度**：`notified = 0` 的机密事件持续累积，代表 webhook 已失效——更新 `AIGATE_NOTIFY_WEBHOOK_URL` 并重测。
- **磁盘**：数据库随每一笔审计的请求增长；按你的保留策略定期归档或修剪。
- **密钥到期卫生**：提前检视即将到期的 API 密钥，别让团队措手不及。

## 监控

- 数据平面的 `GET /health`——给负载均衡器／可用性监控的存活探测。
- 控制台 **Overview** 标签页——请求量、各用户／各路由的 token 用量、机密事件计数。
- 管理 API（`/api/stats`，以 JWT 验证）可由内部监控任务轮询，若你偏好指标采集。

## 故障排查

| 症状 | 可能原因／解法 |
|---|---|
| 管理控制台只有 API 回错误（日志出现 `web/dist not found`） | 进程的运行目录没有 `web/dist`——把服务工作目录设到包／bin 目录 |
| 新密钥却 `401 invalid_key` | 密钥建在错的环境／数据库，或密钥已停用——检查 **API Keys** |
| `502 upstream_unreachable` | 出站防火墙挡掉供应商域名，或该路由的供应商凭据缺失／过期 |
| 错误是 `403 confidential_blocked`，Teams 却没消息 | 通知 webhook 未配置（`AIGATE_NOTIFY_WEBHOOK_URL`）或已失效 |
| 一次性管理员密码遗失 | 密码在 `init` 时生成一次，且不以可恢复形式保存——请联系维护者获取管理员重置流程 |
| 事件记为 `unverified` | 任何地方都没有配置水印验证密钥（控制台清单为空、`AIGATE_WM_MAC_KEYS` 未设）——拦截不受影响；补上密钥即恢复真伪验证 |
| 日志出现 `AIGATE_WM_MAC_KEYS` 启动错误 | 清单中有值不是 64 个 hex 字符——设计上整份清单会被拒绝（fail-fast）；修正或移除该变量 |
| （受管理设备）消费者 AI 网站出现证书警告 | 设备还没通过 GPO/Intune 收到拦截根证书——把推送做完整；不要跳过警告 |
| （受管理设备）消费者 AI 网站超时 | 请求绕过 PAC 而被防火墙挡下——这个拦截正是安全网在运作；修好 PAC 下发 |
| 浏览器不断要求代理凭据（407） | 代理凭据缺失、已撤销或被清除——从控制台 Watch 板块重新签发 |
| 监控网站的语音／实时功能失败 | 本版本的监控代理拒绝 WebSocket 升级（无法扫描）——已知限制 |
| 对监控网站上传文件／图像被拒 | 对监控域名的上传默认封锁——请改用核可的内部通道 |

## 安全态势小结

机密标记拦截"复制粘贴"这条泄露路径，并提供事后归因。监控平面（部署时）把同样的姿态延伸到消费者 AI 网站：监控域名遭拦截并检查，内容只在命中时留存；其余一律不解密、盲转发。两者都是补强——而非取代——文档加密、出站防火墙与 BYOD 管控；那些层次仍是你的责任。对外说法是"拦截＋归因＋纵深防御"，永远不是"百分之百防护"。
