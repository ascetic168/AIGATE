# 維護

[English](../maintenance.md) · **繁體中文** · [简体中文](../zh-CN/maintenance.md)

把 AIGATE 當成長期服務來營運：程序監督、備份、升級、金鑰生命週期，以及讓安全姿態經得起檢驗的每日／每週檢查。

## 服務註冊

閘道是一個普通的前景程序（`aigate serve`）；請向所屬平台的服務管理器註冊。**把工作目錄設在含有 `web/dist` 的資料夾**——管理主控台由該相對路徑提供服務。

**Windows（NSSM）：**

```powershell
nssm install AIGATE "C:\Program Files\AIGATE\bin\aigate.exe" "serve"
nssm set AIGATE AppDirectory "C:\Program Files\AIGATE\bin"
nssm set AIGATE AppEnvironmentExtra AIGATE_NOTIFY_WEBHOOK_URL=https://... AIGATE_PUBLIC_BASE=https://aigate.company.internal
nssm start AIGATE
```

（Windows 工作排程器也可以——把「開始位置」設到 bin 資料夾。）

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
# 建議以 EnvironmentFile= 注入主金鑰，而非 data/master.key
# EnvironmentFile=/etc/aigate/aigate.env

[Install]
WantedBy=multi-user.target
```

監看平面在其獨立主機上以同樣方式註冊（`aigate-watch serve`，工作目錄＝其資料夾）。絕不與閘道或其他服務共用主機——它保管著攔截根 CA 的私鑰。

## 備份與還原

| 物件 | 頻率 | 方法 |
|---|---|---|
| `data/aigate.db` | 每日 | SQLite backup API，或停機時的檔案系統快照；內含使用者、金鑰、路由、稽核與機密事件。自內部版本 0.1.5 起，資料庫以 WAL 模式運行——服務運行中複製時，須將 `aigate.db`、`aigate.db-wal` **與** `aigate.db-shm` 三者一起複製（或改用 SQLite backup API／`VACUUM INTO`，可產生一致的單一檔案） |
| `data/master.key` | 一次，及任何變更時 | **異地保存、限縮存取。** 遺失它代表保存庫裡每一把供應商金鑰都無法回復 |
| `aigate` 執行檔 + `web/dist` | 每次發佈 | 自 Releases 重新下載；無本地狀態 |
| 監看主機：`data/watch.db`、`data/ca/` | 每日（DB）；CA 私鑰絕不離開主機 | 監看資料庫保存稽核、證據與警示表；比照閘道 DB 備份（建議 SQLite backup API）。攔截根 CA 的**私鑰絕不可離開監看主機或進入一般備份**——遺失後唯一的恢復方式是重建 CA，並把新根憑證重新發佈到所有裝置，這正是該主機存取必須限縮的原因 |

還原演練：在一台乾淨機器上還原 `data/`，設定 `AIGATE_MASTER_KEY`（或放回 `data/master.key`），執行 `aigate serve`、登入，確認某把供應商認證仍可解析（第一次上游呼叫時會注入）。正式環境建置完成後至少做一次——從未還原過的備份只是希望，不是備份。

## 升級與回復

1. 備份 `data/aigate.db` 與 `data/master.key`。
2. 下載新套件；替換執行檔與 `web/dist`（維持同一工作目錄）。
3. 重啟服務。資料庫結構遷移在啟動時自動執行，且只做加法（新資料表／欄位，無破壞性變更）。
4. 回復（rollback）：停止服務、還原舊執行檔與 `web/dist`、重啟。較新的結構不會弄壞舊版本。

## 金鑰生命週期

| 金鑰 | 存放位置 | 輪換 |
|---|---|---|
| 保存庫主金鑰 | `data/master.key` 或 `AIGATE_MASTER_KEY` | 分階段推進：先用自動產生的檔案；再改由服務管理器以環境變數注入；KMS/DPAPI 整合在規劃中。輪換需重新加密供應商認證——請與維護者一起規劃。 |
| 供應商 API 金鑰 | 保存庫（靜態以 AES-256-GCM 加密） | 在 **Credentials** 更換——立即生效，不必重啟 |
| 浮水印驗證金鑰 | 主控台（資料庫），`AIGATE_WM_MAC_KEYS` 環境變數備援 | 在 **Watermark Keys** 輪換：簽發新金鑰，舊金鑰保留在清單中，直到未決文件重新標記後再除役。不必重啟，立即生效 |
| API 金鑰（`aig_`） | 資料庫中雜湊存放 | 建立時設到期日；自 **API Keys** 撤銷。使用者只看得到自己的金鑰 |
| 監看代理認證 | 監看主機上雜湊存放 | 自主控台 Watch 專區或 `aigate-watch proxy-user` 簽發（密碼只顯示一次）；自主控台或 `proxy-user-revoke` 停用——立即生效。列入離職檢查清單 |
| 監看攔截根 CA | 私鑰只在監看主機（`data/ca/root.key.pem`） | `init-ca` 拒絕覆寫既有 CA。輪換＝新的 CA 目錄、經 GPO/Intune 重新發佈新根憑證，再讓舊的除役；葉憑證效期 24 小時，用戶端會自行收斂 |

## 每日與每週檢查

- **對帳攔截與通知**：稽核頁（`Audit & Events`）的命中數應與 Teams 通知相符；去重視窗可解釋小幅落差。
- **盯 `decode_failure`**：`audit_logs.scan_result = decode_failure` 的比例上升，通常代表上游文字在抵達閘道前被轉碼（例如老舊的 Big5 環境）——修掉來源編碼問題，否則掃描盲區會擴大。
- **盯通知健康度**：`notified = 0` 的機密事件持續累積，代表 webhook 已失效——更新 `AIGATE_NOTIFY_WEBHOOK_URL` 並重測。
- **磁碟**：資料庫隨每一筆稽核的請求增長；依你的保留政策定期封存或修剪。
- **金鑰到期衛生**：提前檢視將到期的 API 金鑰，別讓團隊措手不及。

## 監控

- 資料平面的 `GET /health`——給負載平衡器／可用性監控的存活探測。
- 主控台 **Overview** 頁籤——請求量、各使用者／各路由的 token 用量、機密事件計數。
- 管理 API（`/api/stats`，以 JWT 驗證）可由內部監控工作輪詢，若你偏好指標收集。

## 疑難排解

| 症狀 | 可能原因／解法 |
|---|---|
| 管理主控台只有 API 回錯誤（記錄出現 `web/dist not found`） | 程序的執行目錄沒有 `web/dist`——把服務工作目錄設到套件／bin 資料夾 |
| 新金鑰卻 `401 invalid_key` | 金鑰建在錯的環境／資料庫，或金鑰已停用——檢查 **API Keys** |
| `502 upstream_unreachable` | 對外防火牆擋掉供應商網域，或該路由的供應商認證缺失／過期 |
| 錯誤是 `403 confidential_blocked`，Teams 卻沒訊息 | 通知 webhook 未設定（`AIGATE_NOTIFY_WEBHOOK_URL`）或已失效 |
| 一次性管理員密碼遺失 | 密碼在 `init` 時產生一次，且不以可回復形式保存——請聯絡維護者取得管理員重置程序 |
| 事件記為 `unverified` | 任何地方都沒有設定浮水印驗證金鑰（主控台清單空、`AIGATE_WM_MAC_KEYS` 未設）——攔截不受影響；補上金鑰即恢復真偽驗證 |
| 記錄出現 `AIGATE_WM_MAC_KEYS` 啟動錯誤 | 清單中有值不是 64 個 hex 字元——設計上整份清單會被拒絕（fail-fast）；修正或移除該變數 |
| （受管理裝置）消費者 AI 網站出現憑證警告 | 裝置還沒透過 GPO/Intune 收到攔截根憑證——把發佈做完整；不要略過警告 |
| （受管理裝置）消費者 AI 網站逾時 | 請求繞過 PAC 而被防火牆擋下——這個阻擋正是安全網在運作；修好 PAC 下發 |
| 瀏覽器不斷要求代理認證（407） | 代理認證缺失、已撤銷或被清除——自主控台 Watch 專區重新簽發 |
| 監看網站的語音／即時功能失敗 | 本版本的監看代理拒絕 WebSocket 升級（無法掃描）——已知限制 |
| 對監看網站上傳檔案／影像被拒 | 對監看網域的上傳預設封鎖——請改用核可的內部通道 |

## 安全態勢摘要

機密標記攔截「複製貼上」這條外洩路徑，並提供事後歸因。監看平面（部署時）把同樣的姿態延伸到消費者 AI 網站：監看網域遭攔截並檢查，內容只在命中時留存；其餘一律不解密、盲轉送。兩者都是補強——而非取代——文件加密、對外防火牆與 BYOD 管控；那些層次仍是你的責任。對外說法是「攔截＋歸因＋縱深防禦」，永遠不是「百分之百防護」。
