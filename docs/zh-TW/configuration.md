# 設定

[English](../configuration.md) · **繁體中文** · [简体中文](../zh-CN/configuration.md)

AIGATE 沒有要編輯的設定檔：靜態設定來自環境變數（會自動載入工作目錄下的 `.env` 檔），而所有會隨時間變動的項目——供應商金鑰、路由、原則、使用者、API 金鑰、浮水印金鑰——都以資料形式透過管理主控台管理。

## 環境變數

在服務環境中，或工作目錄的 `.env` 檔內設定。

| 變數 | 預設 | 說明 |
|---|---|---|
| `AIGATE_DB_URL` | `sqlite://data/aigate.db?mode=rwc` | 資料庫連線。需外部 MariaDB/PostgreSQL 時，須以 sqlx feature 重新建置二進位檔。 |
| `AIGATE_DATA_BIND` | `0.0.0.0:8000` | 資料平面（LLM 代理）監聽位址 |
| `AIGATE_ADMIN_BIND` | `0.0.0.0:8080` | 管理平面（主控台＋API）監聽位址 |
| `AIGATE_MASTER_KEY` | 讀取 `data/master.key` | 保存庫主金鑰（64 個 hex 字元）。排程／服務啟動時以環境變數設定；見 [maintenance.md](maintenance.md#金鑰生命週期)。 |
| `AIGATE_NOTIFY_WEBHOOK_URL` | — | 機密事件通知 webhook（Teams incoming webhook）。事件每 5 分鐘去重。 |
| `AIGATE_PUBLIC_BASE` | `http://localhost:8000` | 用戶端應使用的基底網址；出現在主控台顯示的 API 金鑰接入說明中。正式環境設為 `https://aigate.company.internal`。 |
| `AIGATE_WM_MAC_KEYS` | — | 浮水印驗證金鑰，作為主控台 Watermark Keys 頁面的環境變數備援；逗號分隔的 64-hex 值。兩個來源的金鑰會一起驗證。 |
| `AIGATE_WATCH_URL` | — | 監看平面內部 API 基底（例如 `http://watch-host:3129`）。與 `AIGATE_WATCH_TOKEN` 一起設定後，主控台才會出現 **Watch** 專區；未部署監看平面則兩者皆留空。 |
| `AIGATE_WATCH_TOKEN` | — | 監看服務權杖（`agw_…`，由 `aigate-watch token` 只顯示一次）。閘道以此向監看內部 API 出示身分；在監看主機上撤銷立即生效。 |
| `RUST_LOG` | `info` | 記錄過濾器（tracing `EnvFilter`），例如 `debug` 或 `aigate=debug` |

監看主機自己的 `aigate-watch` 程序另有一組 `AIGATE_WATCH_*`（資料庫、監聽位址、監聽器憑證、攔截 CA 目錄、浮水印驗證金鑰、警示 webhook、掃描大小上限）——見 [installation.md](installation.md#5-監看平面選用)。

## 首次設定

以 `aigate init` 印出的一次性密碼，用 `admin` 登入管理主控台（`http://localhost:8080` 或正式環境網址），依序走過各頁籤。頁籤可見性跟隨登入者的角色。

### 1. Credentials——保存供應商 API 金鑰

在 **Credentials** 加入真實的供應商金鑰（OpenAI、Anthropic、Azure…）。金鑰在寫入資料庫之前，先以保存庫主金鑰用 AES-256-GCM 加密；主控台只顯示簡短提示。使用者永遠看不到這些金鑰——閘道在伺服器端把它們注入上游請求。

### 2. Routes——端點與原則

預置四條路由：

| 路由 | 類型 | 上游 | 機密原則 |
|---|---|---|---|
| `ollama` | 內部 | `http://localhost:11434` | `allow` |
| `openai` | 外部 | `https://api.openai.com` | `block` |
| `anthropic` | 外部 | `https://api.anthropic.com` | `block` |
| `azure` | 外部 | 預留位置——**請改成你的資源網址** | `block` |

把基準網址改成你的實際情況（Azure 尤其），並設定各路由的機密原則：

| 原則 | 浮水印命中時的行為 |
|---|---|
| `allow` | 放行（供內部 LLM 使用） |
| `strip` | 放行，但移除／中和被浮水印的內容 |
| `block` | 以 `403 confidential_blocked` 拒絕請求，產生安全事件 |
| `log_only` | 放行，但記錄事件 |

對外路由維持 `block`；對內路由 `allow`。事件一律寫入稽核記錄，並（若已設定）觸發 Teams 通知。

### 3. Users——你的人員

建立使用者帳戶（部門使用者、資安人員）。角色決定主控台能力：`admin`（完整）、`security_admin`（保存庫、原則、稽核、機密事件覆寫），以及一般使用者（自助 API 金鑰）。

### 4. API Keys——用戶端認證

為每位使用者或服務帳戶簽發 `aig_` 金鑰：設定 `allowed_routes`（例如管理員 `["*"]`、特定團隊 `["openai"]`）、到期日與用戶端類型。主控台會依 `AIGATE_PUBLIC_BASE` 產生可直接貼上的接入說明。

### 5. Watermark Keys——標記驗證

在 **Watermark Keys** 頁面簽發浮水印驗證金鑰。金鑰立即生效——不必重啟。最新的金鑰是 `aigate-mark` 用於新標記的那把；舊金鑰保留在清單中，讓先前標記的文件在輪換期間仍可驗證。若要把 `aigate-mark` 交給標記團隊，請親手交付金鑰值（建立時只顯示一次）。任何地方都沒有設定金鑰時，閘道事件會記為 `unverified`——攔截不受影響，只是事件的證據力較弱。

### 6. Watch——消費者 AI 網站監看

閘道接上監看主機（`AIGATE_WATCH_URL` + `AIGATE_WATCH_TOKEN`）後即會顯示。此專區顯示攔截根 CA 指紋與監聽器狀態，並管理：

- **監看網域**——代理攔截的消費者 AI 網頁網域清單（預置 ChatGPT、Claude、Gemini 網頁版）。新增、停用（被停用的網域會拒絕連線，而不是默默變成未監看的通道）或移除網域，皆於 30 秒內生效；記得讓對外防火牆與清單保持同步。
- **機密規則**——對送往監看網域的請求內容評估的關鍵字與 regex 規則。命中即阻斷請求、留存證據並發出警示，與閘道浮水印命中完全相同。
- **代理認證**——每人一組（密碼只顯示一次）；停用立即生效，應列入離職檢查清單。同一組認證同時被多台機器使用時，監看主機會發出警示。
- **稽核／證據／警示**——監看稽核表只記錄中介資料（時間、認證、來源 IP、網域、大小）；證據清單只放命中的案件，某一列背後的請求內容只在你打開時，才從監看主機取回。

權限跟隨主控台角色：讀取需 `watch:read`、變更需 `watch:manage`（管理員兩者皆有）。

## 連接用戶端

資料平面是透明的已驗證代理：路由名稱是路徑的第一段，其後全部轉送到該路由的上游。

```text
https://<gateway>/<route>/<upstream-path>
```

**OpenAI 相容程式與 SDK**——只改一個網址：

```python
client = OpenAI(
    base_url="https://aigate.company.internal/openai/v1",
    api_key="aig_...",        # 由管理主控台簽發，而非供應商
)
```

**編程代理（Claude Code 等）**：

```powershell
setx ANTHROPIC_BASE_URL "https://aigate.company.internal/anthropic"
setx ANTHROPIC_AUTH_TOKEN "aig_..."
```

**給其他人的網頁聊天**——把內部架設的 Open-WebUI 這類聊天前端，以服務帳戶金鑰指向閘道。終端使用者永遠碰不到 API 金鑰；每一則訊息仍然通過閘道掃描。

### 驗證整條鏈路

```bash
curl https://aigate.company.internal/openai/v1/chat/completions \
  -H "Authorization: Bearer aig_..." \
  -H "Content-Type: application/json" \
  -d '{"model":"gpt-4o","messages":[{"role":"user","content":"ping"}]}'
```

每一種失敗都有獨特而有意義的回應：

| 回應 | 意義 |
|---|---|
| `401 invalid_key` | 金鑰缺失或無效 |
| `403 key_expired` / `key_disabled` | 金鑰過期或已撤銷 |
| `403 route_forbidden` | 金鑰的 `allowed_routes` 不包含此路由 |
| `403 confidential_blocked` | 機密浮水印命中——請求遭阻斷，已通知資安 |
| `413` | 請求主體超過路由的 `max_body_mb` 上限 |
| `502 upstream_unreachable` | 上游供應商無法連線（檢查防火牆／供應商金鑰） |

## TLS 與網路

- **TLS**：在 `127.0.0.1:8000`/`:8080` 前方的反向代理（IIS / nginx / Caddy）終結 TLS，使用你的內部 CA 簽發的伺服器憑證，並透過 GPO 把 CA 根憑證發佈到網域機器。閘道本身提供明文 HTTP。
- **管理平面 ACL**：用防火牆把 `:8080` 限制在管理網段。
- **對外連線允許清單**：把閘道伺服器的對外 HTTPS 限制在路由實際使用的 LLM 供應商網域——這條規則封閉「用戶端直連供應商」的繞道路徑。固定閘道伺服器的對外 IP，允許清單才能收得緊。
