# 安裝

[English](../installation.md) · **繁體中文** · [简体中文](../zh-CN/installation.md)

本指南帶你從下載走到閘道上線。設定（供應商金鑰、路由、原則、用戶端接入）見 [configuration.md](configuration.md)；服務註冊、備份與升級見 [maintenance.md](maintenance.md)。

## 系統需求

| 平台 | 套件 | 備註 |
|---|---|---|
| Windows x64 | `aigate-<ver>-x86_64-pc-windows-msvc.zip` | Windows 10 / Server 2016 以上 |
| Windows x64（安裝程式） | `aigate-<ver>-x86_64-windows.msi` | MSI，支援 GPO/Intune 靜默安裝 |
| Linux x64 | `aigate-<ver>-x86_64-unknown-linux-musl.tar.gz` | musl 靜態建置，無執行期相依 |
| Linux ARM64 | `aigate-<ver>-aarch64-unknown-linux-musl.tar.gz` | musl 靜態建置 |
| macOS Intel | `aigate-<ver>-x86_64-apple-darwin.tar.gz` | 二進位檔未簽署 |
| macOS Apple Silicon | `aigate-<ver>-aarch64-apple-darwin.tar.gz` | 二進位檔未簽署 |

每個套件內含四個執行檔（`aigate`、`aigate-scan`、`aigate-mark`、`aigate-watch`）、管理主控台資產（`web/dist/`）與建置來源證明檔，並列於該 Release 的 `SHA256SUMS.txt`。

無執行期前置需求：Linux 版為全靜態連結；SQLite 資料庫與網頁主控台皆由執行檔自行處理。

## 1. 下載與驗證

從 [Releases](https://github.com/ascetic168/AIGATE/releases) 下載你平台的套件，然後驗證校驗和：

```powershell
# Windows（PowerShell）
Get-FileHash aigate-<ver>-x86_64-pc-windows-msvc.zip -Algorithm SHA256
# 與 Release 頁面上的 SHA256SUMS.txt 比對
```

```bash
# Linux / macOS
sha256sum -c --ignore-missing SHA256SUMS.txt   # 在下載資料夾內執行
```

## 2. 安裝

### 選項 A——壓縮檔（所有平台）

解壓縮後得到一個自足的資料夾：

```
aigate-<ver>-<target>/
├── aigate            （Windows 上為 aigate.exe）
├── aigate-scan
├── aigate-mark
├── aigate-watch
├── web/dist/         管理主控台資產——由 `aigate` 提供服務
└── internal-commit.txt
```

請在這個資料夾內執行 `aigate`：管理主控台以**相對於工作目錄**的 `web/dist` 提供服務。若把執行檔放到別處（例如 `/usr/local/bin`），請在 `<工作目錄>/web/dist` 保留一份 `web/dist`，或以工作目錄設在套件資料夾的方式啟動程序。

### 選項 B——MSI 安裝程式（Windows）

直接點兩下 MSI，或靜默部署：

```powershell
msiexec /i aigate-<ver>-x86_64-windows.msi /qn
```

MSI 會把 `aigate.exe`、`aigate-scan.exe`、`aigate-mark.exe`、`aigate-watch.exe` 與主控台資產安裝到 `C:\Program Files\AIGATE\bin\web\dist`。安裝為全系統層級並支援重大升級；支援靜默安裝，適合以 GPO/Intune 大規模發佈。MSI 不會註冊 Windows 服務——見 [maintenance.md](maintenance.md#服務註冊)。

### macOS

二進位檔未簽署。首次啟動請右鍵 →「開啟」，或清除隔離屬性：

```bash
xattr -d com.apple.quarantine aigate
```

## 3. 初始化

在套件資料夾（或 `C:\Program Files\AIGATE\bin`）內：

```bash
# Linux / macOS
./aigate init
# Windows
.\aigate.exe init
```

`init` 會建立 `data/` 目錄，內含：

- `data/aigate.db`——SQLite 資料庫（使用者、金鑰、路由、原則、稽核與機密事件記錄）
- `data/master.key`——保存庫主金鑰（自動產生；**請立即備份**，見 [maintenance.md](maintenance.md#備份與還原)）
- `admin` 帳戶，**一次性密碼印在終端機**（只顯示這一次）
- 預設路由：`ollama`（內部，機密 `allow`）、`openai` / `anthropic` / `azure`（外部，機密 `block`）

開發沙盒可加示範資料（一枚測試 API 金鑰與一把假的供應商金鑰，印到 stdout——切勿用於正式環境）：

```bash
./aigate init --demo
```

## 4. 啟動

```bash
./aigate serve
```

會啟動兩個平面：

| 平面 | 預設監聽 | 用途 |
|---|---|---|
| 資料平面 | `0.0.0.0:8000` | 用戶端連接的 LLM API 代理 |
| 管理平面 | `0.0.0.0:8080` | 管理主控台＋管理 API（以防火牆限制在管理網段） |

驗證：

- 管理主控台：<http://localhost:8080>——以步驟 3 的一次性密碼以 `admin` 登入
- 閘道健康檢查：<http://localhost:8000/health>

正式環境請將伺服器置於終結 TLS 的反向代理（IIS / nginx / Caddy）之後，使用內部信任 CA 簽發的憑證——見 [configuration.md](configuration.md#tls-與網路)。

## 5. 監看平面（選用）

`aigate-watch` 是給消費者 AI 網站用的選擇性 TLS 攔截代理（見 [introduction.md](introduction.md#監看平面)）。它是**選用**元件；部署時必須跑在**獨立主機**上——絕不與閘道或其他服務共用主機，因為它保管著攔截根 CA 的私鑰。

最小上線流程：

1. 在監看主機**初始化**：`aigate-watch init`（資料庫＋預設監看網域）與 `aigate-watch init-ca`（產生攔截根 CA——ECDSA P-384，效期 10 年；私鑰留在本機並限縮權限；指令會印出根憑證路徑與 SHA-256 指紋，供發佈時驗證）。
2. **簽發代理認證**——每人一組：`aigate-watch proxy-user <name> --name "顯示名稱"`（密碼只顯示一次）。以 `proxy-user-revoke` 撤銷——立即生效；請納入離職流程。
3. **啟動服務**，須使用受 TLS 保護的監聽器：`aigate-watch serve` 拒絕以明文模式啟動，除非為代理監聽器提供憑證（`AIGATE_WATCH_TLS_CERT` / `AIGATE_WATCH_TLS_KEY`，由你的內部 CA 簽發——絕不可用攔截 CA）。代理監聽 `:3128`，供閘道主控台使用的內部 API 在 `:3129`。
4. **接上主控台**：在閘道主機設定 `AIGATE_WATCH_URL`（例如 `http://<watch-host>:3129`）與 `AIGATE_WATCH_TOKEN`（取自 `aigate-watch token`）——管理主控台即出現 **Watch** 專區，管理網域清單、機密規則、認證、稽核、警示與證據。
5. **發佈到裝置**：透過 GPO/Intune 的受信任根，把攔截根憑證（`data/ca/root.crt.pem`，或自主控台下載）發佈到受管理裝置；並發佈由 `aigate-watch pac --proxy watch.company.internal:3128` 產生的 PAC 檔，把監看網域導經代理。最後補上對外防火牆規則：只允許監看主機連到監看網域（並對這些網域拒絕 UDP/443，避免 QUIC 繞過代理）。

以下用戶端行為**皆屬設計**：在監看網域出現憑證警告，代表該裝置還沒收到攔截根憑證（把發佈做完整，不要略過警告）；直連逾時，代表防火牆正對繞過 PAC 的流量善盡職責。固定憑證（certificate pinning）的桌面/行動應用程式無法連上監看網域——請引導使用者改用受管理的瀏覽器。環境變數見 [configuration.md](configuration.md#環境變數)，保留與每日檢查見 [maintenance.md](maintenance.md#每日與每週檢查)。

## 後續閱讀

- [設定](configuration.md)——環境變數、供應商金鑰、路由、接入第一個用戶端
- [維護](maintenance.md)——註冊為服務、備份、升級、日常維運
